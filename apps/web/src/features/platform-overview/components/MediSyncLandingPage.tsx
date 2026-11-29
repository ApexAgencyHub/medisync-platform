"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Volume2, VolumeX } from "lucide-react";
import { useLocale } from "@/shared/i18n/locale-store";

type StageMode = "consult" | "dispense" | "dispatch";

interface LandingCopy {
  headline: string;
  subtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  modes: Record<StageMode, string>;
  consultDoctor: string;
  consultRole: string;
  consultAction: string;
  dispenseTitle: string;
  dispenseDetail: string;
  dispenseAction: string;
  dispatchRoute: string;
  dispatchAction: string;
  pillars: ReadonlyArray<{
    title: string;
    body: string;
    cta: string;
    href: string;
  }>;
  proTitle: string;
  proSubtitle: string;
  proCta: string;
  proLinks: ReadonlyArray<{ label: string; href: string }>;
  footerLinks: ReadonlyArray<{ label: string; href: string }>;
}

const LANDING_COPY: Record<"en" | "fr" | "ar", LandingCopy> = {
  en: {
    headline: "Healthcare, in motion.",
    subtitle:
      "Appointments, pharmacy fulfillment, and emergency response in one quiet system.",
    ctaPrimary: "Book Care",
    ctaSecondary: "MediSync Pro",
    modes: {
      consult: "Consult",
      dispense: "Dispense",
      dispatch: "Dispatch",
    },
    consultDoctor: "Dr. Salma Benali",
    consultRole: "Cardiology · Casablanca",
    consultAction: "Reserve",
    dispenseTitle: "Amoxicillin 500 mg",
    dispenseDetail: "Pharmacie Maarif · Ready for pickup",
    dispenseAction: "Open Pharmacy",
    dispatchRoute: "Casablanca Central → CHU Ibn Rochd",
    dispatchAction: "Open Dispatch",
    pillars: [
      {
        title: "Clinical Booking",
        body: "Direct scheduling with verified specialists, video consultations, and home nurses.",
        cta: "Schedule",
        href: "/booking",
      },
      {
        title: "Connected Pharmacy",
        body: "Digital prescriptions routed immediately to nearby dispensing pharmacies.",
        cta: "Browse",
        href: "/pharmacy",
      },
      {
        title: "Urgent Dispatch",
        body: "Live medical transport coordination across thirty-five Moroccan cities.",
        cta: "Network",
        href: "/map",
      },
    ],
    proTitle: "Built for clinical teams.",
    proSubtitle:
      "Separate portals for consultations, nursing rounds, dispensing, lab diagnostics, and hospital oversight.",
    proCta: "Open MediSync Pro",
    proLinks: [
      { label: "Doctor Desk", href: "/clinical" },
      { label: "Nurse Rounds", href: "/nurse" },
      { label: "Pharmacy Inventory", href: "/pharmacy" },
      { label: "Lab Workbench", href: "/lab" },
      { label: "Hospital Reception", href: "/hospital" },
      { label: "Operations Oversight", href: "/admin" },
    ],
    footerLinks: [
      { label: "Patient Portal", href: "/portal" },
      { label: "Care Directory", href: "/profiles" },
      { label: "Emergency 141", href: "/map?layer=DRIVER" },
    ],
  },
  fr: {
    headline: "La santé, en mouvement.",
    subtitle:
      "Rendez-vous, pharmacie connectée et réponse d'urgence dans un système unifié.",
    ctaPrimary: "Prendre rendez-vous",
    ctaSecondary: "MediSync Pro",
    modes: {
      consult: "Consulter",
      dispense: "Pharmacie",
      dispatch: "Urgences",
    },
    consultDoctor: "Dr. Salma Benali",
    consultRole: "Cardiologie · Casablanca",
    consultAction: "Réserver",
    dispenseTitle: "Amoxicilline 500 mg",
    dispenseDetail: "Pharmacie Maarif · Prête au retrait",
    dispenseAction: "Ouvrir Pharmacie",
    dispatchRoute: "Casablanca Centre → CHU Ibn Rochd",
    dispatchAction: "Voir le réseau",
    pillars: [
      {
        title: "Prise de rendez-vous",
        body: "Accès direct aux spécialistes vérifiés, téléconsultations et infirmiers à domicile.",
        cta: "Planifier",
        href: "/booking",
      },
      {
        title: "Pharmacie connectée",
        body: "Ordonnances numériques transmises instantanément aux officines ouvertes.",
        cta: "Explorer",
        href: "/pharmacy",
      },
      {
        title: "Régulation médicale",
        body: "Coordination des transports sanitaires en direct dans plus de trente-cinq villes.",
        cta: "Réseau",
        href: "/map",
      },
    ],
    proTitle: "Conçu pour les équipes médicales.",
    proSubtitle:
      "Des espaces dédiés aux consultations, soins infirmiers, délivrance, biologie et pilotage hospitalier.",
    proCta: "Accéder à MediSync Pro",
    proLinks: [
      { label: "Espace Médecin", href: "/clinical" },
      { label: "Tournées Infirmiers", href: "/nurse" },
      { label: "Gestion Officine", href: "/pharmacy" },
      { label: "Laboratoire", href: "/lab" },
      { label: "Accueil Hôpital", href: "/hospital" },
      { label: "Supervision", href: "/admin" },
    ],
    footerLinks: [
      { label: "Portail Patient", href: "/portal" },
      { label: "Annuaire Soins", href: "/profiles" },
      { label: "Urgence 141", href: "/map?layer=DRIVER" },
    ],
  },
  ar: {
    headline: "الرعاية الصحية، بحركة مستمرة.",
    subtitle:
      "المواعيد الطبية، الصيدلية المتصلة، والإسعاف الفوري في منظومة واحدة هادئة.",
    ctaPrimary: "احجز موعداً",
    ctaSecondary: "بوابة المهنيين",
    modes: {
      consult: "استشارة",
      dispense: "الصيدلية",
      dispatch: "التوجيه",
    },
    consultDoctor: "د. سلمى بنعلي",
    consultRole: "أمراض القلب · الدار البيضاء",
    consultAction: "تأكيد الموعد",
    dispenseTitle: "Amoxicillin 500 mg",
    dispenseDetail: "صيدلية المعاريف · جاهز للاستلام",
    dispenseAction: "فتح الصيدلية",
    dispatchRoute: "وسط الدار البيضاء ← مستشفى ابن رشد",
    dispatchAction: "خريطة التوجيه",
    pillars: [
      {
        title: "حجز المواعيد",
        body: "حجز مباشر مع الأطباء المعتمدين والاستشارات المرئية والتمريض المنزلي.",
        cta: "احجز الآن",
        href: "/booking",
      },
      {
        title: "الصيدلية الرقمية",
        body: "إرسال الوصفات الطبية مباشرة إلى أقرب الصيدليات المتاحة.",
        cta: "تصفح",
        href: "/pharmacy",
      },
      {
        title: "الإسعاف الفوري",
        body: "توجيه النقل الطبي المباشر عبر أكثر من خمس وثلاثين مدينة مغربية.",
        cta: "الشبكة",
        href: "/map",
      },
    ],
    proTitle: "مصمم للفرق الطبية.",
    proSubtitle:
      "بوابات منفصلة للاستشارات والتمريض والصيدلية والمختبر وإدارة المستشفيات.",
    proCta: "دخول بوابة المهنيين",
    proLinks: [
      { label: "مكتب الطبيب", href: "/clinical" },
      { label: "جولات التمريض", href: "/nurse" },
      { label: "مخزون الصيدلية", href: "/pharmacy" },
      { label: "مختبر التحاليل", href: "/lab" },
      { label: "استقبال المستشفى", href: "/hospital" },
      { label: "الإشراف العام", href: "/admin" },
    ],
    footerLinks: [
      { label: "بوابة المريض", href: "/portal" },
      { label: "دليل الأطباء", href: "/profiles" },
      { label: "طوارئ 141", href: "/map?layer=DRIVER" },
    ],
  },
};

const DEMO_SLOTS = ["09:30", "10:15", "11:00", "14:30"] as const;

export interface MediSyncLandingPageProps {
  heroVideoSrc?: string;
  heroVideoPlaylist?: readonly string[];
}

/** Minimalist SaaS landing page with an optional hero cinema video stage and interactive product preview. */
export function MediSyncLandingPage({
  heroVideoSrc,
  heroVideoPlaylist,
}: MediSyncLandingPageProps) {
  const { locale, isRtl } = useLocale();
  const copy = LANDING_COPY[locale];
  const [stageMode, setStageMode] = useState<StageMode>("consult");
  const [selectedSlot, setSelectedSlot] = useState<string>("10:15");
  const [muted, setMuted] = useState(true);
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const prevClipIndexRef = useRef(0);

  const videoSources =
    heroVideoPlaylist && heroVideoPlaylist.length > 0
      ? heroVideoPlaylist
      : heroVideoSrc
        ? [heroVideoSrc]
        : [];

  useEffect(() => {
    if (videoSources.length === 0) return;

    const activeVideo = videoRefs.current[activeClipIndex];
    if (activeVideo) {
      if (prevClipIndexRef.current !== activeClipIndex) {
        activeVideo.currentTime = 0;
      }
      void activeVideo.play().catch(() => {});
    }
    prevClipIndexRef.current = activeClipIndex;

    const pauseTimer = window.setTimeout(() => {
      videoRefs.current.forEach((video, index) => {
        if (video && index !== activeClipIndex) {
          video.pause();
        }
      });
    }, 750);

    return () => {
      window.clearTimeout(pauseTimer);
    };
  }, [activeClipIndex, videoSources.length]);

  useEffect(() => {
    if (videoSources.length === 0) return;

    videoRefs.current.forEach((video) => {
      if (video) {
        video.muted = muted;
      }
    });
  }, [muted, videoSources.length]);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="relative flex-1 overflow-x-clip bg-[#FAFBFD] text-[#0B192C]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_top,rgba(0,102,204,0.07),transparent_65%)]"
      />

      {/* Editorial Hero */}
      <section className="relative mx-auto max-w-6xl px-5 pt-14 pb-16 sm:px-8 sm:pt-24 sm:pb-24">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="font-editorial text-4xl font-semibold leading-[1.03] tracking-[-0.04em] text-[#0B192C] sm:text-6xl lg:text-[70px]">
            {copy.headline}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
            {copy.subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/booking"
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#0B192C] px-7 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99]"
            >
              {copy.ctaPrimary}
            </Link>
            <Link
              href="/pro"
              className="inline-flex h-12 items-center justify-center rounded-full border border-slate-300/90 bg-white px-7 text-sm font-semibold text-[#0B192C] transition hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99]"
            >
              {copy.ctaSecondary}
            </Link>
          </div>
        </div>

        {/* Widescreen Cinema / Interactive Stage */}
        <div className="mt-14 overflow-hidden rounded-[28px] bg-[#07111F] text-white ring-1 ring-slate-900/10 shadow-[0_36px_96px_-28px_rgba(11,25,44,0.34)] sm:mt-16 sm:rounded-[34px]">
          {videoSources.length > 0 ? (
            <div className="relative aspect-video w-full bg-[#07111F]">
              {videoSources.map((src, index) => {
                const isActive = index === activeClipIndex;
                return (
                  <video
                    key={src}
                    ref={(el) => {
                      videoRefs.current[index] = el;
                    }}
                    src={src}
                    autoPlay={index === 0}
                    muted={muted}
                    loop={videoSources.length === 1}
                    playsInline
                    preload={isActive ? "auto" : "metadata"}
                    onEnded={() => {
                      if (index === activeClipIndex && videoSources.length > 1) {
                        setActiveClipIndex((prev) => (prev + 1) % videoSources.length);
                      }
                    }}
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
                      isActive ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"
                    }`}
                  />
                );
              })}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-black/35 to-transparent"
              />

              {videoSources.length > 1 ? (
                <div className="absolute bottom-5 start-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rtl:translate-x-1/2">
                  {videoSources.map((src, index) => {
                    const isActive = index === activeClipIndex;
                    return (
                      <button
                        key={src}
                        type="button"
                        aria-label={`Scene ${index + 1}`}
                        aria-pressed={isActive}
                        onClick={() => setActiveClipIndex(index)}
                        className="py-2"
                      >
                        <span
                          className={`block h-1 w-8 rounded-full transition-all ${
                            isActive
                              ? "bg-white"
                              : "bg-white/35 hover:bg-white/65"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <button
                type="button"
                aria-label={muted ? "Unmute video" : "Mute video"}
                onClick={() => setMuted((prev) => !prev)}
                className="absolute bottom-5 end-5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          ) : (
            <div className="relative flex min-h-[380px] flex-col justify-between p-6 sm:min-h-[460px] sm:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(0,102,204,0.22),transparent_48%),radial-gradient(circle_at_82%_78%,rgba(15,157,136,0.16),transparent_45%)]"
              />

              {/* Clean Minimal Mode Switcher — Zero Icons, Zero Badges */}
              <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-center gap-6">
                  {(["consult", "dispense", "dispatch"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setStageMode(mode)}
                      className={`text-sm font-medium transition-colors ${
                        stageMode === mode
                          ? "text-white"
                          : "text-white/45 hover:text-white/80"
                      }`}
                    >
                      {copy.modes[mode]}
                    </button>
                  ))}
                </div>
                <span dir="ltr" className="font-mono-tabular text-xs text-white/40">
                  MA · 35+
                </span>
              </div>

              {/* Dynamic Interactive Preview Canvas */}
              <div className="relative z-10 my-auto py-8">
                {stageMode === "consult" ? (
                  <div className="mx-auto flex max-w-2xl flex-col gap-7 rounded-2xl bg-white/[0.05] p-6 ring-1 ring-white/10 backdrop-blur-md sm:p-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-4">
                      <div>
                        <p className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                          {copy.consultDoctor}
                        </p>
                        <p className="mt-1 text-sm text-white/60">
                          {copy.consultRole}
                        </p>
                      </div>
                      <span dir="ltr" className="font-mono-tabular text-sm font-medium text-emerald-300">
                        350 MAD
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {DEMO_SLOTS.map((slot) => {
                        const active = selectedSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            dir="ltr"
                            className={`h-11 rounded-xl font-mono-tabular text-sm font-medium transition ${
                              active
                                ? "bg-white text-[#0B192C]"
                                : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12]"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-end">
                      <Link
                        href="/booking"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-sky-300"
                      >
                        <span>{copy.consultAction}</span>
                        <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ) : stageMode === "dispense" ? (
                  <div className="mx-auto flex max-w-2xl flex-col items-start justify-between gap-6 rounded-2xl bg-white/[0.05] p-6 ring-1 ring-white/10 backdrop-blur-md sm:flex-row sm:items-center sm:p-8">
                    <div className="space-y-2">
                      <p dir="ltr" className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                        {copy.dispenseTitle}
                      </p>
                      <p className="text-sm text-white/60">
                        {copy.dispenseDetail}
                      </p>
                      <Link
                        href="/pharmacy"
                        className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-white hover:text-emerald-300"
                      >
                        <span>{copy.dispenseAction}</span>
                        <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                      </Link>
                    </div>

                    <svg
                      viewBox="0 0 88 88"
                      className="h-24 w-24 shrink-0 rounded-2xl bg-white p-2.5 text-[#0B192C]"
                      aria-hidden="true"
                    >
                      <rect x="6" y="6" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="13" y="13" width="10" height="10" rx="1.5" fill="currentColor" />
                      <rect x="58" y="6" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="65" y="13" width="10" height="10" rx="1.5" fill="currentColor" />
                      <rect x="6" y="58" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                      <rect x="13" y="65" width="10" height="10" rx="1.5" fill="currentColor" />
                      <rect x="40" y="10" width="8" height="8" rx="1.5" fill="currentColor" />
                      <rect x="40" y="26" width="8" height="8" rx="1.5" fill="currentColor" />
                      <rect x="38" y="42" width="12" height="12" rx="2" fill="#0066CC" />
                      <rect x="12" y="40" width="8" height="8" rx="1.5" fill="currentColor" />
                      <rect x="60" y="42" width="8" height="8" rx="1.5" fill="currentColor" />
                      <rect x="56" y="60" width="10" height="10" rx="2" fill="currentColor" />
                      <rect x="72" y="60" width="10" height="10" rx="2" fill="currentColor" />
                      <rect x="64" y="74" width="18" height="8" rx="2" fill="currentColor" />
                    </svg>
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-2xl flex-col gap-6 rounded-2xl bg-white/[0.05] p-6 ring-1 ring-white/10 backdrop-blur-md sm:p-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-4">
                      <p className="text-lg font-medium text-white sm:text-xl">
                        {copy.dispatchRoute}
                      </p>
                      <span dir="ltr" className="font-mono-tabular text-sm font-medium text-emerald-300">
                        1.8 km · 4 min
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 560 96"
                      className="h-24 w-full"
                      aria-hidden="true"
                    >
                      <path
                        d="M 28 68 Q 280 8 532 42"
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="2"
                        strokeDasharray="5 6"
                      />
                      <path
                        d="M 28 68 Q 200 24 345 34"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="28" cy="68" r="6" fill="#34D399" />
                      <circle cx="345" cy="34" r="6" fill="#FFFFFF" />
                      <circle cx="532" cy="42" r="7" fill="#0066CC" />
                    </svg>

                    <div className="flex items-center justify-end">
                      <Link
                        href="/map?layer=DRIVER"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-sky-300"
                      >
                        <span>{copy.dispatchAction}</span>
                        <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/40">
                <span dir="ltr" className="font-mono-tabular">
                  152 · CNDP 09-08
                </span>
                <span dir="ltr" className="font-mono-tabular">
                  EN · FR · AR
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Clean Editorial Three-Column Pillars — Pure Typography & Hairlines */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="grid gap-10 border-t border-slate-200/80 pt-12 md:grid-cols-3 md:gap-12">
          {copy.pillars.map((pillar) => (
            <div key={pillar.href} className="flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-[#0B192C]">
                  {pillar.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                  {pillar.body}
                </p>
              </div>
              <Link
                href={pillar.href}
                className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-[#0066CC] hover:text-[#0052A3]"
              >
                <span>{pillar.cta}</span>
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Strictly Separated Obsidian MediSync Pro Section */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-24">
        <div className="grid gap-10 rounded-[32px] bg-[#0B192C] p-8 text-white sm:p-14 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <h2 className="font-editorial text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
              {copy.proTitle}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              {copy.proSubtitle}
            </p>
            <div className="mt-7">
              <Link
                href="/pro"
                className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#0B192C] transition hover:bg-slate-100"
              >
                {copy.proCta}
              </Link>
            </div>
          </div>

          <div className="divide-y divide-white/10 lg:col-span-6">
            {copy.proLinks.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-center justify-between py-3.5 text-sm font-medium text-slate-200 transition hover:text-white"
              >
                <span>{item.label}</span>
                <ArrowUpRight
                  className="h-4 w-4 text-slate-400 transition group-hover:text-white rtl:-scale-x-100"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 px-5 py-8 text-xs text-slate-500 sm:px-8">
        <span className="font-semibold text-[#0B192C]">MediSync</span>
        <div className="flex flex-wrap items-center gap-6">
          {copy.footerLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="transition hover:text-[#0B192C]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
