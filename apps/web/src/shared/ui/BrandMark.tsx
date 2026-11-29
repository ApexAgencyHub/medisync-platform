"use client";

import Image from "next/image";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white p-1 shadow-[0_2px_8px_rgba(11,25,44,0.06)]">
        <Image
          src="/brand/logo-mark.png"
          alt="MediSync Global emblem"
          width={24}
          height={24}
          priority
          className="h-5 w-5 shrink-0 object-contain"
        />
      </span>
      {!compact ? (
        <span className="whitespace-nowrap font-editorial text-sm font-bold tracking-[-0.025em] text-[#0B192C] sm:text-[15px]">
          MediSync
        </span>
      ) : null}
    </div>
  );
}
