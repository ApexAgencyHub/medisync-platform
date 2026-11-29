import type { ReactNode } from "react";
import { AppHeader, type AppRouteKey } from "./AppHeader";
import { ClinicalOsRail } from "./ClinicalOsRail";

interface WorkspaceShellProps {
  activeRoute: AppRouteKey;
  statusPill?: string;
  children: ReactNode;
  maxWidthClass?: string;
  hideRail?: boolean;
}

/**
 * Minimalist Swiss-Medical Ceramic Workspace Shell.
 */
export function WorkspaceShell({
  activeRoute,
  statusPill,
  children,
  maxWidthClass = "max-w-7xl",
  hideRail = false,
}: WorkspaceShellProps) {
  return (
    <div className="min-h-dvh bg-[#FAFBFD] text-[#0B192C]">
      <AppHeader
        activeRoute={activeRoute}
        {...(statusPill ? { statusPill } : {})}
      />
      <div className="flex min-h-[calc(100dvh-3.5rem)]">
        {!hideRail ? <ClinicalOsRail activeRoute={activeRoute} /> : null}
        <main className="min-w-0 flex-1">
          <div
            className={`mx-auto ${maxWidthClass} px-3 py-3 sm:px-5 sm:py-4 xl:px-7 xl:py-5`}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
