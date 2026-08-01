import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

export const dynamic = "force-dynamic";

// Dossier où post_export.sh écrit les statuts des pipelines d'export/upload.
const STATUS_DIR = "/tmp/anoble_pipeline";

export async function GET() {
  let files: string[] = [];
  try {
    files = await fs.readdir(STATUS_DIR);
  } catch {
    // Dossier absent = aucun pipeline lancé
    return NextResponse.json({ pipelines: [] });
  }

  const pipelines: Record<string, unknown>[] = [];

  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const full = path.join(STATUS_DIR, f);
    try {
      const raw = await fs.readFile(full, "utf8");
      const data = JSON.parse(raw) as Record<string, unknown>;
      const stat = await fs.stat(full);
      pipelines.push({ ...data, file: f, mtime: stat.mtimeMs });
    } catch {
      // Fichier en cours d'écriture ou corrompu → on l'ignore
    }
  }

  // Tri : plus récent d'abord (par started_at, fallback mtime)
  const toTs = (p: Record<string, unknown>): number => {
    const s = typeof p.started_at === "string" ? p.started_at : "";
    const parsed = Date.parse(s.replace(" ", "T"));
    if (!Number.isNaN(parsed)) return parsed;
    return typeof p.mtime === "number" ? p.mtime : 0;
  };
  pipelines.sort((a, b) => toTs(b) - toTs(a));

  return NextResponse.json({ pipelines });
}
