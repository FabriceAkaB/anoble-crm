export type RosterPlayer = { team: string | null; name: string; jersey: string | null; nbPhotos: number | null };

function titleCase(s: string): string {
  return s.toLowerCase().split(/\s+/).map((w) =>
    w.split("-").map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p)).join("-")
  ).join(" ");
}

// Parse a pasted Spordle-style roster (names + numbers, in various layouts).
// Handles: single-letter section headers, "NAME" then "12" on next line,
// "NAME 12" / "12 NAME" / "NAME #12" on one line.
export function parseSpordleRoster(text: string, team?: string | null): RosterPlayer[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: RosterPlayer[] = [];
  let pending: string | null = null;
  const push = (jersey: string | null) => {
    if (pending && /[A-Za-zÀ-ÿ]{2,}/.test(pending)) out.push({ team: team || null, name: titleCase(pending), jersey, nbPhotos: null });
    pending = null;
  };
  for (const raw of lines) {
    const line = raw.replace(/[,;|\t]+/g, " ").replace(/\s+/g, " ").trim();
    if (/^[A-Za-zÀ-ÿ]$/.test(line)) continue;               // single-letter header (A, B, …)
    if (/^#?\d{1,3}$/.test(line)) { if (pending) push(line.replace(/\D/g, "")); continue; } // lone number → jersey of pending
    const numMatch = line.match(/#?\s*(\d{1,3})(?!\d)/);     // number embedded in a name line
    const nameOnly = line.replace(/#?\s*\d{1,3}/g, " ").replace(/\s+/g, " ").trim();
    if (!/[A-Za-zÀ-ÿ]{2,}/.test(nameOnly)) continue;
    if (pending) push(null);                                 // previous name had no number
    if (numMatch) { pending = nameOnly; push(numMatch[1]); } // name + number same line
    else pending = nameOnly;
  }
  if (pending) push(null);
  return out;
}

// Parse a roster CSV like:  Equipe;joueur;Nb photos  (with an optional "MATCH ..." total row)
export function parseRoster(text: string): { players: RosterPlayer[]; totalPhotos: number | null } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { players: [], totalPhotos: null };

  // detect delimiter (; or , or tab)
  const counts = { ";": 0, ",": 0, "\t": 0 };
  for (const ch of lines[0]) if (ch in counts) counts[ch as keyof typeof counts]++;
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) || ";";

  const header = lines[0].split(delim).map((s) => s.trim().toLowerCase());
  let iEq = header.findIndex((h) => h.includes("quipe") || h.includes("equipe") || h.includes("team"));
  let iName = header.findIndex((h) => h.includes("joueur") || h.includes("nom") || h.includes("name") || h.includes("player"));
  let iPhotos = header.findIndex((h) => h.includes("photo"));
  const hasHeader = iEq >= 0 || iName >= 0 || iPhotos >= 0;
  if (iEq < 0) iEq = 0;
  if (iName < 0) iName = 1;
  if (iPhotos < 0) iPhotos = 2;

  const players: RosterPlayer[] = [];
  let totalPhotos: number | null = null;
  for (let i = hasHeader ? 1 : 0; i < lines.length; i++) {
    const cols = lines[i].split(delim);
    const team = (cols[iEq] || "").trim();
    const name = (cols[iName] || "").trim();
    const photos = parseInt(((cols[iPhotos] || "").trim()).replace(/[^\d-]/g, ""), 10);
    if (!name) continue;
    // skip the "MATCH ... / total" summary row
    if (/^match/i.test(name) || /^match/i.test(team)) { if (!isNaN(photos)) totalPhotos = photos; continue; }
    const m = name.match(/(\d+)\s*$/);
    players.push({ team: team || null, name, jersey: m ? m[1] : null, nbPhotos: isNaN(photos) ? null : photos });
  }
  if (totalPhotos == null && players.length) totalPhotos = players.reduce((s, p) => s + (p.nbPhotos || 0), 0);
  return { players, totalPhotos };
}
