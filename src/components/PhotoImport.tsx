"use client";

import { useState, useRef, useTransition, useEffect, useCallback, useMemo } from "react";
import { Field, Btn } from "./Modal";
import { savePlayerPhotos } from "@/lib/actions";
import { X, Upload, Check, ImageOff, ClipboardPaste, ListOrdered } from "lucide-react";

type Target = { id: string; name: string; team?: string | null; jersey?: string | null };
type Box = { x: number; y: number; w: number; h: number };
type Cell = { idx: number; box: Box; dataUrl: string; labelUrl: string; assigned: string | "" };

// ---- luminance + projections for grid + label detection ----
function lumGrid(img: HTMLImageElement, maxW = 1000) {
  const scale = Math.min(1, maxW / img.width);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const j = i * 4; lum[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]; }
  return { lum, w, h, scale };
}

function variances(lum: Float32Array, w: number, h: number, axis: "col" | "row") {
  const len = axis === "col" ? w : h;
  const span = axis === "col" ? h : w;
  const v = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let s = 0, sq = 0;
    for (let k = 0; k < span; k++) { const l = axis === "col" ? lum[k * w + i] : lum[i * w + k]; s += l; sq += l * l; }
    const m = s / span; v[i] = sq / span - m * m;
  }
  return v;
}

function bands(v: Float32Array, frac: number, dim: number): [number, number][] {
  const sorted = Array.from(v).sort((a, b) => a - b);
  const scale = sorted[Math.floor(sorted.length * 0.9)] || sorted[sorted.length - 1] || 1;
  const t = scale * frac;
  const gutter = Array.from(v, (x) => x < t);
  const gutterMin = Math.max(1, Math.round(dim * 0.0015));
  let i = 0;
  while (i < gutter.length) {
    if (gutter[i]) { let j = i; while (j < gutter.length && gutter[j]) j++; if (j - i < gutterMin) for (let k = i; k < j; k++) gutter[k] = false; i = j; } else i++;
  }
  const out: [number, number][] = [];
  const cellMin = Math.max(8, Math.round(dim * 0.03));
  i = 0;
  while (i < gutter.length) {
    if (!gutter[i]) { let j = i; while (j < gutter.length && !gutter[j]) j++; if (j - i >= cellMin) out.push([i, j]); i = j; } else i++;
  }
  return out;
}

function isMostlyBlank(ctx: CanvasRenderingContext2D, sz: number): boolean {
  const { data } = ctx.getImageData(0, 0, sz, sz);
  let sum = 0, sumSq = 0, n = 0;
  for (let i = 0; i < data.length; i += 28) { const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; sum += lum; sumSq += lum * lum; n++; }
  const mean = sum / n;
  return sumSq / n - mean * mean < 80;
}

function estimateLabelFrac(img: HTMLImageElement, colIv: [number, number][], rowIv: [number, number][], scale: number): number {
  const fracs: number[] = [];
  for (const [ry0, ry1] of rowIv.slice(0, 3)) for (const [rx0, rx1] of colIv.slice(0, 6)) {
    const bx = rx0 / scale, by = ry0 / scale, bw = (rx1 - rx0) / scale, bh = (ry1 - ry0) / scale;
    const AW = 60, AH = Math.max(24, Math.round(60 * bh / bw));
    const c = document.createElement("canvas"); c.width = AW; c.height = AH;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, bx, by, bw, bh, 0, 0, AW, AH);
    const d = ctx.getImageData(0, 0, AW, AH).data;
    const rowMean = new Float32Array(AH);
    for (let y = 0; y < AH; y++) { let s = 0; for (let x = 4; x < AW - 4; x++) { const j = (y * AW + x) * 4; s += 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]; } rowMean[y] = s / (AW - 8); }
    let overall = 0; for (const m of rowMean) overall += m; overall /= AH;
    const th = overall * 0.6;
    let count = 0;
    for (let y = AH - 1; y >= Math.floor(AH * 0.7); y--) { if (rowMean[y] < th) count++; else break; }
    fracs.push(Math.min(0.3, count / AH));
  }
  fracs.sort((a, b) => a - b);
  const med = fracs.length ? fracs[Math.floor(fracs.length / 2)] : 0;
  return med > 0.03 ? med : 0.14;
}

function compressImage(src: string, maxW = 1500, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, maxW / im.width);
      const w = Math.round(im.width * scale), h = Math.round(im.height * scale);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(im, 0, 0, w, h);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    im.onerror = () => resolve(src);
    im.src = src;
  });
}

function natSort(a: Target, b: Target) {
  const ta = (a.team || "").toLowerCase(), tb = (b.team || "").toLowerCase();
  if (ta !== tb) return ta < tb ? -1 : 1;
  const na = parseInt(a.jersey || a.name.match(/(\d+)\s*$/)?.[1] || "9999", 10);
  const nb = parseInt(b.jersey || b.name.match(/(\d+)\s*$/)?.[1] || "9999", 10);
  if (na !== nb) return na - nb;
  return a.name.localeCompare(b.name);
}

export function PhotoImport({ players, matchId, onClose }: { players: Target[]; matchId: string; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgSrc, setImgSrc] = useState<string>("");
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [sensitivity, setSensitivity] = useState(40);
  const [cols, setCols] = useState(10);
  const [rows, setRows] = useState(3);
  const [labelPct, setLabelPct] = useState(14);
  const [squarePct, setSquarePct] = useState(100);
  const [cells, setCells] = useState<Cell[]>([]);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const autoLabelDone = useRef(false);
  const inputs = useRef<Record<number, HTMLInputElement | null>>({});

  const sortedPlayers = useMemo(() => [...players].sort(natSort), [players]);

  const loadBlob = useCallback((blob: Blob) => {
    const reader = new FileReader();
    reader.onload = () => { const src = reader.result as string; setImgSrc(src); const im = new Image(); im.onload = () => { autoLabelDone.current = false; setImg(im); setCells([]); }; im.src = src; };
    reader.readAsDataURL(blob);
  }, []);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (f) loadBlob(f); }

  async function pasteFromClipboard() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const type = it.types.find((t) => t.startsWith("image/")); if (type) { loadBlob(await it.getType(type)); return; } }
      alert("Aucune image dans le presse-papier. Fais une capture d'écran puis réessaie.");
    } catch { alert("Le navigateur bloque le presse-papier. Colle directement avec Cmd+V dans cette fenêtre."); }
  }

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items; if (!items) return;
      for (const it of items) { if (it.type.startsWith("image/")) { const b = it.getAsFile(); if (b) { loadBlob(b); e.preventDefault(); } return; } }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadBlob]);

  useEffect(() => {
    if (!img) return;
    let colIv: [number, number][]; let rowIv: [number, number][];
    if (mode === "auto") {
      const g = lumGrid(img);
      const frac = 0.04 + (sensitivity / 95) * 0.28;
      const cAll = bands(variances(g.lum, g.w, g.h, "col"), frac, g.w);
      const rAll = bands(variances(g.lum, g.w, g.h, "row"), frac, g.h);
      if (!autoLabelDone.current && cAll.length && rAll.length) { autoLabelDone.current = true; setLabelPct(Math.round(estimateLabelFrac(img, cAll, rAll, g.scale) * 100)); }
      colIv = cAll.map(([a, b]) => [a / g.scale, b / g.scale]);
      rowIv = rAll.map(([a, b]) => [a / g.scale, b / g.scale]);
    } else {
      const cw = img.width / cols, ch = img.height / rows;
      colIv = Array.from({ length: cols }, (_, c) => [c * cw, (c + 1) * cw] as [number, number]);
      rowIv = Array.from({ length: rows }, (_, r) => [r * ch, (r + 1) * ch] as [number, number]);
    }

    const out: Cell[] = [];
    const SZ = 176;
    for (const [ry0, ry1] of rowIv) {
      for (const [rx0, rx1] of colIv) {
        const bw = rx1 - rx0, bh = ry1 - ry0;
        const photoH = bh * (1 - labelPct / 100);
        const side = Math.min(bw, photoH) * (squarePct / 100);
        const cx = rx0 + (bw - side) / 2, cy = ry0 + (photoH - side) / 2;
        const canvas = document.createElement("canvas"); canvas.width = SZ; canvas.height = SZ;
        const ctx = canvas.getContext("2d")!; ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, cx, cy, side, side, 0, 0, SZ, SZ);
        if (isMostlyBlank(ctx, SZ)) continue;
        // crop the label strip (printed name) to show as a caption
        let labelUrl = "";
        const labelH = bh * (labelPct / 100);
        if (labelH > 4) {
          const lc = document.createElement("canvas"); lc.width = 220; lc.height = Math.max(24, Math.round(220 * labelH / bw));
          const lctx = lc.getContext("2d")!; lctx.imageSmoothingQuality = "high";
          lctx.drawImage(img, rx0, ry1 - labelH, bw, labelH, 0, 0, lc.width, lc.height);
          labelUrl = lc.toDataURL("image/jpeg", 0.85);
        }
        out.push({ idx: out.length, box: { x: rx0, y: ry0, w: bw, h: bh }, dataUrl: canvas.toDataURL("image/jpeg", 0.78), labelUrl, assigned: "" });
      }
    }
    setCells(out);
  }, [img, mode, sensitivity, cols, rows, labelPct, squarePct]);

  function assignCell(idx: number, pid: string) {
    setCells((cs) => cs.map((c) => (c.idx === idx ? { ...c, assigned: pid } : c)));
    if (pid) {
      // advance focus to next unassigned cell
      const order = cells.map((c) => c.idx);
      const pos = order.indexOf(idx);
      const next = cells.slice(pos + 1).find((c) => !c.assigned);
      if (next) setTimeout(() => inputs.current[next.idx]?.focus(), 30);
    }
  }

  function assignInOrder() {
    setCells((cs) => {
      const remaining = sortedPlayers.filter((p) => !cs.some((c) => c.assigned === p.id));
      let k = 0;
      return cs.map((c) => (c.assigned ? c : { ...c, assigned: remaining[k++]?.id ?? "" }));
    });
  }

  function apply() {
    const items = cells.filter((c) => c.assigned).map((c) => ({ id: c.assigned, photo: c.dataUrl }));
    if (items.length === 0) return;
    start(async () => {
      const sheet = imgSrc ? await compressImage(imgSrc, 1500, 0.7) : undefined;
      await savePlayerPhotos(items, { matchId, contactSheet: sheet });
      onClose();
    });
  }

  const assignedCount = cells.filter((c) => c.assigned).length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl rounded-2xl bg-white pop-shadow fade-up">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
          <h3 className="text-[15px] font-semibold text-slate-900">Importer les photos (planche-contact)</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto px-5 py-4">
          {!img ? (
            <div className="space-y-3">
              <button onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 py-12 text-slate-400 transition hover:border-brand-300 hover:bg-brand-50/30">
                <Upload size={26} /><span className="text-sm font-medium text-slate-600">Choisir un fichier</span>
                <span className="text-xs">l'export de ton outil de culling (PNG / JPG)</span>
              </button>
              <div className="flex items-center gap-3 text-xs text-slate-400"><div className="h-px flex-1 bg-slate-200" />ou<div className="h-px flex-1 bg-slate-200" /></div>
              <button onClick={pasteFromClipboard} className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50">
                <ClipboardPaste size={16} /> Coller une image du presse-papier <span className="text-xs text-slate-400">(ou Cmd+V)</span>
              </button>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-2">
                <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs font-medium">
                  <button onClick={() => setMode("auto")} className={`rounded-md px-3 py-1.5 transition ${mode === "auto" ? "bg-slate-900 text-white" : "text-slate-500"}`}>Découpe auto</button>
                  <button onClick={() => setMode("manual")} className={`rounded-md px-3 py-1.5 transition ${mode === "manual" ? "bg-slate-900 text-white" : "text-slate-500"}`}>Manuel</button>
                </div>
                <span className="ml-auto text-xs text-slate-400">{cells.length} têtes · {assignedCount} assignées</span>
              </div>

              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {mode === "auto" ? (
                  <Field label={`Sensibilité de détection : ${sensitivity}`}><input type="range" min={5} max={95} value={sensitivity} onChange={(e) => setSensitivity(+e.target.value)} className="w-full accent-[var(--color-brand-600)]" /></Field>
                ) : (
                  <>
                    <Field label={`Colonnes : ${cols}`}><input type="range" min={1} max={20} value={cols} onChange={(e) => setCols(+e.target.value)} className="w-full accent-[var(--color-brand-600)]" /></Field>
                    <Field label={`Rangées : ${rows}`}><input type="range" min={1} max={12} value={rows} onChange={(e) => setRows(+e.target.value)} className="w-full accent-[var(--color-brand-600)]" /></Field>
                  </>
                )}
                <Field label={`Recadrer l'étiquette : ${labelPct}%`}><input type="range" min={0} max={40} value={labelPct} onChange={(e) => setLabelPct(+e.target.value)} className="w-full accent-[var(--color-brand-600)]" /></Field>
                <Field label={`Zoom du visage : ${squarePct}%`}><input type="range" min={55} max={100} value={squarePct} onChange={(e) => setSquarePct(+e.target.value)} className="w-full accent-[var(--color-brand-600)]" /></Field>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Btn variant="ghost" onClick={assignInOrder} disabled={cells.length === 0}><ListOrdered size={15} /> Remplir dans l'ordre</Btn>
                <Btn variant="ghost" onClick={() => setCells((cs) => cs.map((c) => ({ ...c, assigned: "" })))} disabled={assignedCount === 0}>Tout effacer</Btn>
                <Btn variant="ghost" onClick={() => { setImg(null); setCells([]); }}>Changer d'image</Btn>
                <span className="text-xs text-slate-400">Lis l'étiquette sous chaque tête, tape le nom/numéro → Entrée (le focus avance tout seul).</span>
              </div>

              {cells.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400"><ImageOff size={16} /> {mode === "auto" ? "Ajuste la sensibilité de détection" : "Ajuste colonnes / rangées"}</div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {cells.map((c) => (
                    <div key={c.idx} className={`rounded-xl border p-1.5 ${c.assigned ? "border-brand-300 bg-brand-50/40" : "border-slate-200"}`}>
                      <div className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={c.dataUrl} alt="" className="aspect-square w-full rounded-lg object-cover" />
                        <span className="absolute left-1 top-1 rounded bg-black/55 px-1 text-[9px] font-medium text-white">{c.idx + 1}</span>
                      </div>
                      {c.labelUrl && (
                        // printed label from the sheet (helps identify the player) — eslint-disable-next-line @next/next/no-img-element
                        <img src={c.labelUrl} alt="" className="mt-1 h-5 w-full rounded bg-slate-900 object-contain" />
                      )}
                      <PlayerCombobox
                        players={sortedPlayers}
                        value={c.assigned}
                        onAssign={(pid) => assignCell(c.idx, pid)}
                        inputRef={(el) => { inputs.current[c.idx] = el; }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] px-5 py-3.5">
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn onClick={apply} disabled={pending || assignedCount === 0}><Check size={15} /> Appliquer {assignedCount > 0 ? `(${assignedCount})` : ""}</Btn>
        </div>
      </div>
    </div>
  );
}

function PlayerCombobox({
  players, value, onAssign, inputRef,
}: {
  players: Target[]; value: string; onAssign: (pid: string) => void; inputRef: (el: HTMLInputElement | null) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const assigned = value ? players.find((p) => p.id === value) : null;

  const sugg = useMemo(() => {
    const ql = q.toLowerCase().replace(/\s+/g, "");
    if (!ql) return players.slice(0, 8);
    return players
      .map((p) => {
        const n = p.name.toLowerCase().replace(/\s+/g, "");
        let score = 99;
        if (n === ql) score = 0;
        else if ((p.jersey || "") === q.trim()) score = 1;
        else if (n.startsWith(ql)) score = 2;
        else if (n.includes(ql)) score = 3;
        return { p, score };
      })
      .filter((x) => x.score < 99)
      .sort((a, b) => a.score - b.score)
      .slice(0, 8)
      .map((x) => x.p);
  }, [q, players]);

  useEffect(() => {
    function onDoc(e: MouseEvent) { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function pick(pid: string) { onAssign(pid); setQ(""); setOpen(false); }

  if (assigned) {
    return (
      <button onClick={() => { onAssign(""); }} title="Cliquer pour réassigner"
        className="mt-1 flex w-full items-center justify-between gap-1 rounded-md bg-brand-600 px-2 py-1 text-left text-[11px] font-medium text-white hover:bg-brand-700">
        <span className="truncate">{assigned.name}</span><X size={12} />
      </button>
    );
  }

  return (
    <div className="relative mt-1" ref={boxRef}>
      <input
        ref={inputRef}
        value={q}
        placeholder="nom / #…"
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); if (sugg[hi]) pick(sugg[hi].id); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(sugg.length - 1, h + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
      />
      {open && sugg.length > 0 && (
        <div className="absolute left-0 right-0 z-20 mt-1 max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 pop-shadow">
          {sugg.map((p, i) => (
            <button key={p.id} onMouseDown={(e) => { e.preventDefault(); pick(p.id); }} onMouseEnter={() => setHi(i)}
              className={`block w-full truncate px-2 py-1 text-left text-[11px] ${i === hi ? "bg-brand-50 text-brand-700" : "text-slate-600"}`}>
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
