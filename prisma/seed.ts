import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

type RawPlayer = {
  equipe: string | null;
  joueur: string;
  nbPhotos: number | null;
  insta: string | null;
  contacte: number;
  repondu: number;
  converti: number;
  pretes: number;
  prix: number | null;
  note: string | null;
};
type RawMatch = { sheet: string; players: RawPlayer[] };

function prettyMatchName(sheet: string): { name: string; team: string | null } {
  const cleaned = sheet
    .replace(/^match\s*/i, "")
    .trim();
  const map: Record<string, string> = {
    cheminots: "Cheminots",
    carabin: "Carabin",
    "trident u19": "Trident U19",
    "trident L2": "Trident L2",
    lf5e: "LF5E (multi-équipes)",
    "longeuil u19": "Longueuil U19",
    "longeuil L1": "Longueuil L1",
    inter: "Inter",
    cstitans: "CS Titans",
    "stJe L3": "St-Jean L3",
    festival: "Festival",
    blv: "Belvédère",
    revomtl: "Revo MTL",
    Tridentu19v2: "Trident U19 (v2)",
    TridentL2v2: "Trident L2 (v2)",
    Chevalier: "Chevalier",
    mirabel: "Mirabel",
    ndg: "NDG",
    revou17: "Revo U17",
    revostje: "Revo St-Jean",
    loro: "L'Oratoire",
  };
  const name = map[cleaned] ?? cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return { name, team: null };
}

function jerseyOf(joueur: string): string | null {
  const parts = joueur.trim().split(/\s+/);
  const last = parts[parts.length - 1];
  return /^\d+$/.test(last) ? last : null;
}

function playerStatus(p: RawPlayer): string {
  if (p.converti && p.pretes) return "Delivered";
  if (p.converti) return "Paid";
  if (p.repondu) return "Interested";
  if (p.contacte) return "Contacted";
  if (!p.insta) return "IG Not Found";
  return "Lead";
}

function matchStatus(players: RawPlayer[]): string {
  // Never auto-"Completed": closing the sale is an explicit user action.
  // Keep matches in active selling so relances/potential stay meaningful.
  const conv = players.filter((p) => p.converti).length;
  const contacted = players.filter((p) => p.contacte).length;
  if (conv > 0 || contacted > 3) return "Sales Active";
  return "Previews Ready";
}

const COMPETITIONS = ["Ligue 1 QC", "AAA", "U19 Élite", "Coupe", "Amical"];

async function main() {
  console.log("Resetting database…");
  await prisma.contentPost.deleteMany();
  await prisma.task.deleteMany();
  await prisma.order.deleteMany();
  await prisma.player.deleteMany();
  await prisma.match.deleteMany();
  await prisma.photographer.deleteMany();

  const fabrice = await prisma.photographer.create({
    data: { name: "Fabrice (moi)", insta: "anoble.media", active: true, notes: "Fondateur — shoots principaux." },
  });

  const raw = JSON.parse(
    readFileSync(join(process.cwd(), "prisma", "_excel_export.json"), "utf-8")
  ) as { matches: RawMatch[] };

  // Spread matches over the ~13 weeks ending today (2026-06-13)
  const today = new Date("2026-06-13T12:00:00");
  const total = raw.matches.length;

  let mi = 0;
  for (const rm of raw.matches) {
    const { name } = prettyMatchName(rm.sheet);
    const teamGuess = rm.players.find((p) => p.equipe)?.equipe ?? null;
    const daysAgo = Math.round(((total - mi) / total) * 88) + 2; // 2..90 days ago
    const date = new Date(today.getTime() - daysAgo * 86400000);
    const totalPhotos = rm.players.reduce((s, p) => s + (p.nbPhotos ?? 0), 0) || null;
    const status = matchStatus(rm.players);

    const match = await prisma.match.create({
      data: {
        name,
        team: teamGuess,
        opponent: null,
        competition: COMPETITIONS[mi % COMPETITIONS.length],
        location: "Montréal / Rive-Sud",
        date,
        status,
        totalPhotos,
        photographerId: fabrice.id,
        clusteringDone: status !== "Previews Ready",
        firstCullDone: status !== "Previews Ready",
        finalPackDone: ["Sales Active", "Delivery", "Completed"].includes(status),
        cullDeadline: new Date(date.getTime() + 3 * 86400000),
        driveLink: `https://drive.google.com/anoble/${rm.sheet.replace(/\s+/g, "-")}`,
        notes: null,
      },
    });

    for (const rp of rm.players) {
      const insta = rp.insta?.replace(/^@/, "") || null;
      const pstatus = playerStatus(rp);
      const player = await prisma.player.create({
        data: {
          name: rp.joueur,
          team: rp.equipe,
          jersey: jerseyOf(rp.joueur),
          nbPhotos: rp.nbPhotos,
          insta,
          igStatus: insta ? "Found" : "NotFound",
          status: pstatus,
          isInfluencer: (rp.nbPhotos ?? 0) > 180,
          lastContact: rp.contacte ? new Date(date.getTime() + 1 * 86400000) : null,
          notes: rp.note,
          matchId: match.id,
        },
      });

      if (rp.converti) {
        // Give paid players some parent contact info so profiles look complete
        const fnames = ["Marie", "Sophie", "Julie", "Nathalie", "Caroline", "Isabelle", "Martin", "Éric", "Stéphane", "Patrick"];
        const lname = rp.joueur.split(/\s+/)[0];
        const fn = fnames[(player.name.charCodeAt(0) + (rp.nbPhotos ?? 0)) % fnames.length];
        await prisma.player.update({
          where: { id: player.id },
          data: {
            parentName: `${fn} ${lname.charAt(0).toUpperCase()}${lname.slice(1)}`,
            parentPhone: `(514) 555-${String(1000 + ((rp.nbPhotos ?? 0) % 9000)).padStart(4, "0")}`,
            parentEmail: `${fn.toLowerCase()}.${lname.toLowerCase()}@email.com`,
          },
        });

        const price = rp.prix ?? 45;
        await prisma.order.create({
          data: {
            package: "Standard",
            price,
            paid: true,
            paidAt: new Date(date.getTime() + 2 * 86400000),
            paymentMethod: "e-transfer",
            status: rp.pretes ? "Delivered" : "Exporting",
            deliveryStatus: rp.pretes ? "Delivered" : "InProgress",
            deadline: new Date(date.getTime() + 5 * 86400000),
            finalLink: rp.pretes ? `${match.driveLink}/${player.jersey ?? "p"}` : null,
            playerId: player.id,
            matchId: match.id,
          },
        });
      }
    }
    mi++;
  }

  // Upcoming scheduled matches (for "Prochains matchs")
  const upcoming = [
    { name: "Mirabel vs Boisbriand", team: "Mirabel", opponent: "Boisbriand", comp: "U16 AAA", days: 0 },
    { name: "Laval vs Ste-Julie", team: "Laval", opponent: "Ste-Julie", comp: "U16 AAA", days: 1 },
    { name: "Terrebonne vs Repentigny", team: "Terrebonne", opponent: "Repentigny", comp: "U17 AAA", days: 2 },
    { name: "Blainville vs Ste-Thérèse", team: "Blainville", opponent: "Ste-Thérèse", comp: "U16 AAA", days: 3 },
  ];
  for (const u of upcoming) {
    const date = new Date(today.getTime() + u.days * 86400000);
    date.setHours(19, 0, 0, 0);
    await prisma.match.create({
      data: {
        name: u.name, team: u.team, opponent: u.opponent, competition: u.comp,
        location: "Complexe Sportif", date, status: "Scheduled",
        photographerId: fabrice.id, cullDeadline: new Date(date.getTime() + 3 * 86400000),
      },
    });
  }

  // A few content calendar entries around recent active matches
  const recentMatches = await prisma.match.findMany({
    where: { status: { in: ["Sales Active", "Previews Ready"] } },
    orderBy: { date: "desc" },
    take: 6,
  });
  const types = ["teaser", "story", "reel", "post"];
  let pi = 0;
  for (const m of recentMatches) {
    const base = m.date ?? today;
    await prisma.contentPost.create({
      data: {
        title: `Teaser — ${m.name}`,
        type: "teaser",
        date: new Date(base.getTime() + 1 * 86400000),
        status: "Posted",
        matchId: m.id,
      },
    });
    await prisma.contentPost.create({
      data: {
        title: `Story previews — ${m.name}`,
        type: types[pi % types.length],
        date: new Date(today.getTime() + ((pi % 7) - 1) * 86400000),
        status: pi % 2 === 0 ? "Planned" : "Ready",
        matchId: m.id,
      },
    });
    pi++;
  }

  // A couple of manual tasks to show the model works
  const someMatch = recentMatches[0];
  if (someMatch) {
    await prisma.task.create({
      data: { title: `Valider le culling final — ${someMatch.name}`, type: "culling", priority: "high", matchId: someMatch.id, dueDate: today },
    });
    await prisma.task.create({
      data: { title: "Préparer reel best-of de la semaine", type: "post", priority: "medium", dueDate: new Date(today.getTime() + 86400000) },
    });
  }

  const counts = {
    photographers: await prisma.photographer.count(),
    matches: await prisma.match.count(),
    players: await prisma.player.count(),
    orders: await prisma.order.count(),
    posts: await prisma.contentPost.count(),
    tasks: await prisma.task.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
