import { listCountryPacks } from "@medisync/country-packs";
import {
  ConsumerHomeRedirect,
  HomeCareLaunchpad,
} from "@/features/platform-overview";
import { resolvePublicApiUrl } from "@/shared/config/deployment";
import { AppHeader } from "@/shared/ui/AppHeader";

export default function HomePage() {
  const packs = [...listCountryPacks()];
  const apiBaseUrl = resolvePublicApiUrl();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFBFD] text-[#0B192C]">
      <AppHeader activeRoute="/" />

      <main className="flex flex-1 flex-col">
        <ConsumerHomeRedirect />
        <HomeCareLaunchpad packs={packs} apiBaseUrl={apiBaseUrl} />
      </main>
    </div>
  );
}
