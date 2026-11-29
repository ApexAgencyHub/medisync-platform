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
          ? "inline-flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-[#FAFBFD] p-0.5"
          : "grid grid-cols-3 gap-1 rounded-xl border border-slate-200/90 bg-[#FAFBFD] p-1"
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
                  ? "inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-[#0B192C] px-2 text-[11px] font-bold text-white shadow-2xs transition-colors"
                  : "inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-slate-500 transition-colors hover:bg-white hover:text-[#0B192C]"
                : active
                  ? "flex min-h-[32px] items-center justify-center rounded-lg bg-[#0066CC] px-2.5 py-1 text-xs font-semibold text-white shadow-xs transition-all active:scale-[0.98]"
                  : "flex min-h-[32px] items-center justify-center rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-[#0B192C]"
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
