"use client";

import type { LocaleCode } from "@medisync/contracts";
import { useLocale } from "./locale-store";

const LOCALES: readonly {
  code: LocaleCode;
  shortLabel: string;
  label: string;
  directionHint: string;
}[] = [
  { code: "en", shortLabel: "EN", label: "English", directionHint: "Left to right" },
  { code: "fr", shortLabel: "FR", label: "Français", directionHint: "Gauche à droite" },
  { code: "ar", shortLabel: "AR", label: "العربية", directionHint: "من اليمين إلى اليسار" },
];

export function LocaleTogglePill({
  ariaLabel = "Interface language selector",
  compact = false,
}: {
  variant?: "light" | "dark";
  ariaLabel?: string;
  compact?: boolean;
}) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={
        compact
          ? "inline-flex items-center gap-2"
          : "grid grid-cols-3 gap-1 rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]"
      }
    >
      {LOCALES.map((item) => {
        const active = item.code === locale;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLocale(item.code)}
            aria-label={item.label}
            aria-pressed={active}
            title={item.directionHint}
            className={
              compact
                ? active
                  ? "text-xs font-semibold tracking-wide text-[#0B192C] transition-colors"
                  : "text-xs font-medium tracking-wide text-slate-400 transition-colors hover:text-[#0B192C]"
                : active
                  ? "flex min-h-[34px] items-center justify-center rounded-full bg-[#0B192C] px-2.5 py-1 text-xs font-semibold text-white shadow-2xs transition-all active:scale-[0.98]"
                  : "flex min-h-[34px] items-center justify-center rounded-full px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-[#0B192C]"
            }
          >
            <span className="truncate">
              {compact ? item.shortLabel : item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
