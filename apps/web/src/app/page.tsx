import {
  ConsumerHomeRedirect,
  MediSyncLandingPage,
} from "@/features/platform-overview";
import { AppHeader } from "@/shared/ui/AppHeader";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFBFD] text-[#0B192C]">
      <AppHeader activeRoute="/" />

      <main className="flex flex-1 flex-col">
        <ConsumerHomeRedirect />
        <MediSyncLandingPage />
      </main>
    </div>
  );
}
