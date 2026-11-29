"use client";

import { ZoomIn } from "lucide-react";
import { useLocale } from "@/shared/i18n/locale-store";
import {
  useImageLightbox,
  type LightboxSpecItem,
} from "./ImageLightboxProvider";

interface EntityMediaPairProps {
  primarySrc: string;
  primaryAlt: string;
  primaryLabel?: string;
  secondarySrc: string;
  secondaryAlt: string;
  secondaryLabel: string;
  title: string;
  subtitle?: string;
  badge?: string;
  specs?: readonly LightboxSpecItem[];
  actionHref?: string;
  actionLabel?: string;
  variant?: "compact" | "showcase";
}

/**
 * Paired visual showcase: renders either a compact inline avatar+badge pair or a
 * large full-card showcase header pairing the primary portrait with its workplace or vehicle.
 */
export function EntityMediaPair({
  primarySrc,
  primaryAlt,
  primaryLabel = "Portrait",
  secondarySrc,
  secondaryAlt,
  secondaryLabel,
  title,
  subtitle,
  badge,
  specs,
  actionHref,
  actionLabel,
  variant = "compact",
}: EntityMediaPairProps) {
  const { locale } = useLocale();
  const { openImage } = useImageLightbox();
  const inspectLabel =
    locale === "ar" ? "معاينة" : locale === "fr" ? "Agrandir" : "Inspect";

  function inspectSide(initialView: "primary" | "secondary") {
    openImage({
      src: primarySrc,
      alt: primaryAlt,
      primaryLabel,
      secondarySrc,
      secondaryAlt,
      secondaryLabel,
      initialView,
      title,
      ...(subtitle ? { subtitle } : {}),
      ...(badge ? { badge } : {}),
      ...(specs ? { specs } : {}),
      ...(actionHref ? { actionHref } : {}),
      ...(actionLabel ? { actionLabel } : {}),
    });
  }

  if (variant === "showcase") {
    const primaryIsWideMedia =
      primarySrc.includes("/vehicles/") ||
      primarySrc.includes("/facilities/") ||
      primarySrc.includes("/scenes/");

    return (
      <button
        type="button"
        onClick={() => inspectSide("primary")}
        aria-label={`${inspectLabel} ${title} ${primaryLabel} ${secondaryLabel}`}
        title={`${inspectLabel} ${primaryLabel} & ${secondaryLabel}`}
        className="group relative flex w-full shrink-0 cursor-zoom-in items-center gap-3 overflow-hidden rounded-2xl bg-slate-50/85 p-2.5 text-start ring-1 ring-slate-900/[0.06] transition hover:bg-slate-100/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/25"
      >
        <span
          className={`relative shrink-0 overflow-hidden rounded-xl bg-white shadow-2xs ring-1 ring-slate-900/[0.05] ${
            primaryIsWideMedia ? "h-20 w-28 aspect-[4/3]" : "h-20 w-20 aspect-square"
          }`}
        >
          <img
            src={primarySrc}
            alt={primaryAlt}
            className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </span>

        <span className="relative h-20 w-28 aspect-[4/3] shrink-0 overflow-hidden rounded-xl bg-white shadow-2xs ring-1 ring-slate-900/[0.05]">
          <img
            src={secondarySrc}
            alt={secondaryAlt}
            className="h-full w-full object-cover object-center transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </span>

        <span className="min-w-0 flex-1 space-y-1 pe-1">
          <span className="block truncate text-xs font-semibold text-[#0B192C]">
            {primaryLabel}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {secondaryLabel}
          </span>
          <span className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-[#0066CC] group-hover:underline">
            <ZoomIn className="h-3 w-3" aria-hidden="true" />
            <span>{inspectLabel}</span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => inspectSide("primary")}
      aria-label={`${inspectLabel} ${title} ${primaryLabel} ${secondaryLabel}`}
      title={`${inspectLabel} ${primaryLabel} & ${secondaryLabel}`}
      className="group relative inline-flex shrink-0 cursor-zoom-in items-end rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]/25"
    >
      <span className="aspect-square h-14 w-14 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-900/[0.07] transition group-hover:ring-2 group-hover:ring-[#0B192C]/20 sm:h-16 sm:w-16">
        <img
          src={primarySrc}
          alt={primaryAlt}
          className="h-full w-full object-cover object-top transition-transform duration-150 group-hover:scale-105"
        />
      </span>
      <span className="-ms-3 -mb-1 aspect-[4/3] h-9 w-12 overflow-hidden rounded-xl bg-white shadow-sm ring-2 ring-white transition group-hover:ring-slate-200">
        <img
          src={secondarySrc}
          alt={secondaryAlt}
          className="h-full w-full object-cover object-center"
        />
      </span>
    </button>
  );
}
