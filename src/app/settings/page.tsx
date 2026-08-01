import { PageHeader } from "@/components/ui";
import { SettingsForm } from "@/components/SettingsForm";
import { getDeliveryDelayDays } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const delay = await getDeliveryDelayDays();
  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Réglages de ton système Anoble" />
      <div className="p-6">
        <SettingsForm initialDelay={delay} />
      </div>
    </div>
  );
}
