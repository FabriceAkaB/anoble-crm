"use client";

import { useState, useTransition } from "react";
import { setContactSheet } from "@/lib/actions";
import { Copy, Download, Trash2, Check, ImageIcon } from "lucide-react";

export function ContactSheetCard({ matchId, src }: { matchId: string; src: string }) {
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  async function copy() {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      // Clipboard image support is best with PNG → convert via canvas
      const png: Blob = await new Promise((resolve) => {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement("canvas");
          c.width = im.naturalWidth; c.height = im.naturalHeight;
          c.getContext("2d")!.drawImage(im, 0, 0);
          c.toBlob((b) => resolve(b || blob), "image/png");
        };
        im.src = src;
      });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setCopied(true); setTimeout(() => setCopied(false), 1800);
    } catch {
      alert("Copie bloquée par le navigateur. Utilise « Télécharger » à la place.");
    }
  }

  function download() {
    const a = document.createElement("a");
    a.href = src; a.download = "planche-contact-anoble.png"; a.click();
  }

  return (
    <div className="card soft-shadow overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-700"><ImageIcon size={14} className="text-slate-400" /> Planche-contact</h3>
        <div className="flex items-center gap-1.5">
          <button onClick={copy} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
            {copied ? <><Check size={13} className="text-emerald-600" /> Copié</> : <><Copy size={13} /> Copier l'image</>}
          </button>
          <button onClick={download} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" title="Télécharger"><Download size={14} /></button>
          <button onClick={() => { if (confirm("Retirer la planche-contact ? (les photos des joueurs restent)")) start(() => setContactSheet(matchId, null)); }}
            disabled={pending} className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50" title="Retirer"><Trash2 size={14} /></button>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Planche-contact" className="max-h-72 w-full bg-slate-50 object-contain" />
    </div>
  );
}
