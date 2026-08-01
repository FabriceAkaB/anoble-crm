import { prisma } from "@/lib/db";

export const DEFAULT_DELIVERY_DELAY = 2; // jours (après-demain)

export async function getDeliveryDelayDays(): Promise<number> {
  const s = await prisma.setting.findUnique({ where: { key: "deliveryDelayDays" } });
  const n = s ? parseInt(s.value, 10) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_DELIVERY_DELAY;
}

export const DEFAULT_MONTHLY_GOAL = 12000; // $ / mois

export async function getMonthlyGoal(): Promise<number> {
  const s = await prisma.setting.findUnique({ where: { key: "monthlyGoal" } });
  const n = s ? parseFloat(s.value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MONTHLY_GOAL;
}

export const DEFAULT_DAILY_GOAL = 400; // $ / jour

export async function getDailyGoal(): Promise<number> {
  const s = await prisma.setting.findUnique({ where: { key: "dailyGoal" } });
  const n = s ? parseFloat(s.value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_GOAL;
}
