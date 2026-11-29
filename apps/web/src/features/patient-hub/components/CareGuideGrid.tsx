"use client";

import Link from "next/link";
import { ArrowRight, Video } from "lucide-react";
import type { PatientUiCopy } from "../patient-copy";

interface CareGuideGridProps {
  copy: PatientUiCopy;
}

/** Visual photo bento showing the 4 core care pathways cleanly without badge or prose clutter. */
export function CareGuideGrid({ copy }: CareGuideGridProps) {
  return (
    <section
      id="patient-guide"
      aria-label={copy.guideTitle}
      className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      {copy.guideCards.map((card) => {
        const isHeaderDuplicatedAction =
          card.id === "doctor-visit" || card.isEmergency;
        const targetHref =
          isHeaderDuplicatedAction && card.secondaryHref
            ? card.secondaryHref
            : card.href;
        const targetLabel =
          isHeaderDuplicatedAction && card.secondaryLabel
            ? card.secondaryLabel
            : card.ctaLabel;
        return (
          <Link
            key={card.id}
            href={targetHref}
            className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-3xl border border-slate-200/80 bg-[#0B192C] shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(11,25,44,0.28)] active:scale-[0.99]"
          >
            <img
              src={card.imageSrc}
              alt={card.imageAlt}
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            />
            <div
              className={`pointer-events-none absolute inset-0 ${
                card.isEmergency
                  ? "bg-gradient-to-t from-rose-950/90 via-rose-950/25 to-transparent"
                  : "bg-gradient-to-t from-[#0B192C]/90 via-[#0B192C]/25 to-transparent"
              }`}
            />
            <div className="relative z-10 flex items-end justify-between gap-2 p-4">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-white sm:text-base">
                  {card.title}
                </h2>
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-white/85">
                  {isHeaderDuplicatedAction && card.secondaryLabel ? (
                    <Video className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span className="truncate">{targetLabel}</span>
                </span>
              </div>
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                  card.isEmergency
                    ? "bg-rose-600 text-white group-hover:bg-rose-500"
                    : "bg-white/95 text-[#0B192C] group-hover:bg-white"
                }`}
              >
                <ArrowRight
                  className="h-3.5 w-3.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
