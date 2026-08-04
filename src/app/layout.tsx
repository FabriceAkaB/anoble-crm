import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { getSidebarStats } from "@/lib/queries";
import { isBareLayout } from "@/lib/auth";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Anoble CRM",
  description: "CRM opérationnel pour la photographie sportive Anoble",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Anoble", statusBarStyle: "default" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#6c63f4",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = (await headers()).get("x-anoble-pathname") ?? "";
  const bare = isBareLayout(pathname);
  const stats = bare ? null : await getSidebarStats();
  return (
    <html lang="fr" className={inter.variable}>
      <body className="font-sans antialiased">
        {bare ? (
          children
        ) : (
          <div className="flex min-h-screen w-full flex-col md:h-screen md:flex-row md:overflow-hidden">
            <Sidebar relancesCount={stats!.relancesCount} monthRevenue={stats!.monthRevenue} goal={stats!.monthlyGoal} todayRevenue={stats!.todayRevenue} dailyGoal={stats!.dailyGoal} />
            <main className="flex-1 overflow-y-auto">{children}</main>
          </div>
        )}
      </body>
    </html>
  );
}
