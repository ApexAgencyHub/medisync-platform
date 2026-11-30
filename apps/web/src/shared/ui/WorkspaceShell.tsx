import type { ReactNode } from "react";
import { AppHeader, type AppRouteKey } from "./AppHeader";

interface WorkspaceShellProps {
  activeRoute: AppRouteKey;
  statusPill?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Minimalist Swiss-Medical Ceramic Workspace Shell (top header navigation, full-width content).
 */
export function WorkspaceShell({
  activeRoute,
  statusPill,
  children,
  maxWidthClass = "max-w-7xl",
}: WorkspaceShellProps) {
  return (
    <div className="min-h-dvh bg-[#FAFBFD] text-[#0B192C]">
      <AppHeader
        activeRoute={activeRoute}
        {...(statusPill ? { statusPill } : {})}
      />
      <main className="min-h-[calc(100dvh-3.5rem)] w-full min-w-0">
        <div
          className={`mx-auto ${maxWidthClass} px-3 py-3 sm:px-5 sm:py-4 xl:px-7 xl:py-5`}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
