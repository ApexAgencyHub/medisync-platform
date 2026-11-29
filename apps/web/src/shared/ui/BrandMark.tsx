"use client";

import Image from "next/image";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Image
        src="/brand/logo-mark.png"
        alt="MediSync Global emblem"
        width={24}
        height={24}
        priority
        className="h-6 w-6 shrink-0 object-contain"
      />
      {!compact ? (
        <span className="whitespace-nowrap font-editorial text-[15px] font-semibold tracking-[-0.025em] text-[#0B192C]">
          MediSync
        </span>
      ) : null}
    </div>
  );
}
