"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useLocale } from "@/shared/i18n/locale-store";

export type ServiceClipId = "consult" | "pharmacy" | "ambulance" | "nursing";

export interface ServiceClipSource {
  id: ServiceClipId;
  src: string;
}

export const DEFAULT_SERVICE_CLIPS: readonly ServiceClipSource[] = [
  { id: "consult", src: "/media/videos/service-consultation.mp4" },
  { id: "pharmacy", src: "/media/videos/service-pharmacy.mp4" },
  { id: "ambulance", src: "/media/videos/service-ambulance.mp4" },
  { id: "nursing", src: "/media/videos/service-nursing.mp4" },
];

interface ServiceChapterCopy {
  title: string;
  body: string;
  cta: string;
  href: string;
}

interface LandingCopy {
  headline: string;
  subtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  playLabel: string;
  pauseLabel: string;
  muteLabel: string;
  unmuteLabel: string;
  reelAriaLabel: string;
  services: Record<ServiceClipId, ServiceChapterCopy>;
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
      "Specialist booking, connected pharmacy pickup, live ambulance dispatch, and home nursing in one quiet system.",
    ctaPrimary: "Book Care",
    ctaSecondary: "MediSync Pro",
    playLabel: "Play video",
    pauseLabel: "Pause video",
    muteLabel: "Mute audio",
    unmuteLabel: "Unmute audio",
    reelAriaLabel: "Interactive platform service showcase",
    services: {
      consult: {
        title: "Specialist Care",
        body: "Book verified Moroccan cardiologists and physicians in clinic or on video.",
        cta: "Book a doctor",
        href: "/booking",
      },
      pharmacy: {
        title: "Connected Pharmacy",
        body: "Send digital prescriptions directly to nearby pharmacies for ready pickup.",
        cta: "Open Pharmacy",
        href: "/pharmacy",
      },
      ambulance: {
        title: "Ambulance Dispatch",
        body: "Request urgent medical transport tracked live to the nearest hospital bay.",
        cta: "Open Live Dispatch",
        href: "/map?layer=DRIVER",
      },
      nursing: {
        title: "Home Nursing",
        body: "Schedule licensed nurses for home vitals, recovery monitoring, and follow-up care.",
        cta: "Request Home Nurse",
        href: "/booking?provider=nurse&mode=HOME_VISIT",
      },
    },
    proTitle: "Built for clinical teams.",
    proSubtitle:
      "Separate portals for consultations, nursing rounds, dispensing, lab diagnostics, and hospital oversight.",
    proCta: "Open MediSync Pro",
    proLinks: [
      { label: "Doctor Desk", href: "/clinical" },
      { label: "Nurse Rounds", href: "/nurse" },
      { label: "Pharmacy Inventory", href: "/pro" },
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
      "Rendez-vous spécialistes, pharmacie connectée, régulation SMUR et soins infirmiers à domicile dans un seul système.",
    ctaPrimary: "Prendre rendez-vous",
    ctaSecondary: "MediSync Pro",
    playLabel: "Lire la vidéo",
    pauseLabel: "Mettre en pause",
    muteLabel: "Couper le son",
    unmuteLabel: "Activer le son",
    reelAriaLabel: "Présentation interactive des services de la plateforme",
    services: {
      consult: {
        title: "Spécialistes vérifiés",
        body: "Prenez rendez-vous avec nos médecins au cabinet ou en téléconsultation.",
        cta: "Consulter un médecin",
        href: "/booking",
      },
      pharmacy: {
        title: "Pharmacie connectée",
        body: "Transférez vos ordonnances numériques vers les officines prêtes au retrait.",
        cta: "Ouvrir la pharmacie",
        href: "/pharmacy",
      },
      ambulance: {
        title: "Régulation ambulancière",
        body: "Déclenchez une prise en charge urgente suivie en direct jusqu'aux urgences.",
        cta: "Régulation en direct",
        href: "/map?layer=DRIVER",
      },
      nursing: {
        title: "Soins à domicile",
        body: "Planifiez une infirmière diplômée pour le suivi des constantes à la maison.",
        cta: "Soins à domicile",
        href: "/booking?provider=nurse&mode=HOME_VISIT",
      },
    },
    proTitle: "Conçu pour les équipes médicales.",
    proSubtitle:
      "Des espaces dédiés aux consultations, soins infirmiers, délivrance, biologie et pilotage hospitalier.",
    proCta: "Accéder à MediSync Pro",
    proLinks: [
      { label: "Espace Médecin", href: "/clinical" },
      { label: "Tournées Infirmiers", href: "/nurse" },
      { label: "Gestion Officine", href: "/pro" },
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
      "حجز الأطباء، الصيدلية المتصلة، توجيه سيارات الإسعاف، والتمريض المنزلي في منظومة واحدة هادئة.",
    ctaPrimary: "احجز موعداً",
    ctaSecondary: "بوابة المهنيين",
    playLabel: "تشغيل الفيديو",
    pauseLabel: "إيقاف مؤقت",
    muteLabel: "كتم الصوت",
    unmuteLabel: "تشغيل الصوت",
    reelAriaLabel: "عرض تفاعلي لخدمات المنصة",
    services: {
      consult: {
        title: "استشارة طبية",
        body: "احجز مع أطباء قلب وأخصائيين معتمدين بالعيادة أو عبر الاستشارة المرئية.",
        cta: "احجز طبيباً",
        href: "/booking",
      },
      pharmacy: {
        title: "الصيدلية المتصلة",
        body: "أرسل الوصفات الرقمية مباشرة إلى أقرب صيدلية جاهزة للتسليم.",
        cta: "فتح الصيدلية",
        href: "/pharmacy",
      },
      ambulance: {
        title: "توجيه الإسعاف",
        body: "اطلب نقلًا طبياً عاجلاً مع تتبع مباشر حتى بوابة المستشفى.",
        cta: "التوجيه الفوري",
        href: "/map?layer=DRIVER",
      },
      nursing: {
        title: "تمريض منزلي",
        body: "رتّب زيارات ممرضين معتمدين لمتابعة الضغط والرعاية داخل المنزل.",
        cta: "طلب تمريض منزلي",
        href: "/booking?provider=nurse&mode=HOME_VISIT",
      },
    },
    proTitle: "مصمم للفرق الطبية.",
    proSubtitle:
      "بوابات منفصلة للاستشارات والتمريض والصيدلية والمختبر وإدارة المستشفيات.",
    proCta: "دخول بوابة المهنيين",
    proLinks: [
      { label: "مكتب الطبيب", href: "/clinical" },
      { label: "جولات التمريض", href: "/nurse" },
      { label: "مخزون الصيدلية", href: "/pro" },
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

export interface MediSyncLandingPageProps {
  serviceClips?: readonly ServiceClipSource[];
}

/** Interactive 4-service video showcase landing page in Ceramic minimalism with EN/FR/AR RTL parity. */
export function MediSyncLandingPage({
  serviceClips = DEFAULT_SERVICE_CLIPS,
}: MediSyncLandingPageProps) {
  const { locale, isRtl } = useLocale();
  const copy = LANDING_COPY[locale];
  const clips = serviceClips.length > 0 ? serviceClips : DEFAULT_SERVICE_CLIPS;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [clipProgress, setClipProgress] = useState(0);

  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const prevIndexRef = useRef(0);

  const safeIndex = activeIndex < clips.length ? activeIndex : 0;
  const activeClip = clips[safeIndex] ?? DEFAULT_SERVICE_CLIPS[0]!;
  const activeService = copy.services[activeClip.id];

  function selectClip(index: number) {
    if (index < 0 || index >= clips.length) return;
    setActiveIndex(index);
    setClipProgress(0);
    setIsPlaying(true);
  }

  function handleChapterKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const forward = isRtl
      ? event.key === "ArrowLeft"
      : event.key === "ArrowRight";
    const nextIndex = forward
      ? (index + 1) % clips.length
      : (index - 1 + clips.length) % clips.length;
    selectClip(nextIndex);
  }

  useEffect(() => {
    if (clips.length === 0) return;

    const activeVideo = videoRefs.current[safeIndex];
    if (activeVideo) {
      if (prevIndexRef.current !== safeIndex) {
        activeVideo.currentTime = 0;
      }
      if (isPlaying) {
        void activeVideo.play().catch(() => {});
      } else {
        activeVideo.pause();
      }
    }
    prevIndexRef.current = safeIndex;

    const pauseTimer = window.setTimeout(() => {
      videoRefs.current.forEach((video, index) => {
        if (video && index !== safeIndex) {
          video.pause();
        }
      });
    }, 750);

    return () => {
      window.clearTimeout(pauseTimer);
    };
  }, [safeIndex, isPlaying, clips.length]);

  useEffect(() => {
    videoRefs.current.forEach((video) => {
      if (video) {
        video.muted = muted;
      }
    });
  }, [muted, clips.length]);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="relative flex-1 overflow-x-clip bg-[#FAFBFD] text-[#0B192C]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_top,rgba(0,102,204,0.07),transparent_65%)]"
      />

      {/* Editorial Hero & Interactive 4-Service Cinema Showcase */}
      <section className="relative mx-auto max-w-6xl px-5 pt-10 pb-16 sm:px-8 sm:pt-16 sm:pb-24">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="font-editorial text-4xl font-semibold leading-[1.03] tracking-[-0.04em] text-[#0B192C] sm:text-6xl lg:text-[68px]">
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

        {/* Interactive Widescreen Service Cinema */}
        <div
          aria-label={copy.reelAriaLabel}
          className="mt-10 overflow-hidden rounded-[28px] bg-[#07111F] text-white ring-1 ring-slate-900/10 shadow-[0_36px_96px_-28px_rgba(11,25,44,0.34)] sm:mt-12 sm:rounded-[34px]"
        >
          <div className="relative aspect-video w-full bg-[#07111F]">
            {clips.map((clip, index) => {
              const isActive = index === safeIndex;
              return (
                <video
                  key={clip.id}
                  ref={(el) => {
                    videoRefs.current[index] = el;
                  }}
                  src={clip.src}
                  autoPlay={index === 0}
                  muted={muted}
                  loop={clips.length === 1}
                  playsInline
                  preload={isActive ? "auto" : "metadata"}
                  onClick={() => {
                    if (isActive) {
                      setIsPlaying((prev) => !prev);
                    }
                  }}
                  onTimeUpdate={(event) => {
                    if (index !== safeIndex) return;
                    const el = event.currentTarget;
                    if (el.duration > 0) {
                      setClipProgress(
                        Math.min(100, (el.currentTime / el.duration) * 100),
                      );
                    }
                  }}
                  onEnded={() => {
                    if (index === safeIndex && isPlaying && clips.length > 1) {
                      setClipProgress(0);
                      setActiveIndex((prev) => (prev + 1) % clips.length);
                    }
                  }}
                  className={`absolute inset-0 h-full w-full cursor-pointer object-cover transition-opacity duration-700 ease-out ${
                    isActive
                      ? "z-10 opacity-100"
                      : "pointer-events-none z-0 opacity-0"
                  }`}
                />
              );
            })}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-black/60 via-black/20 to-transparent"
            />

            <Link
              href={activeService.href}
              className="absolute bottom-4 start-4 z-30 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/92 px-5 text-xs font-semibold text-[#0B192C] shadow-lg backdrop-blur-md transition hover:bg-white sm:bottom-6 sm:start-6 sm:text-sm"
            >
              <span>{activeService.cta}</span>
              <ArrowUpRight
                className="h-4 w-4 rtl:-scale-x-100"
                aria-hidden="true"
              />
            </Link>

            <div className="absolute bottom-4 end-4 z-30 flex items-center gap-2 sm:bottom-6 sm:end-6">
              <button
                type="button"
                aria-label={isPlaying ? copy.pauseLabel : copy.playLabel}
                onClick={() => setIsPlaying((prev) => !prev)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                aria-label={muted ? copy.unmuteLabel : copy.muteLabel}
                onClick={() => setMuted((prev) => !prev)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Synchronized 4-Service Interactive Chapter Strip */}
        <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {clips.map((clip, index) => {
            const isActive = index === safeIndex;
            const service = copy.services[clip.id];
            return (
              <div key={clip.id} className="flex flex-col justify-between">
                <div>
                  <div
                    aria-hidden="true"
                    className="mb-3 h-[2px] w-full overflow-hidden rounded-full bg-slate-200/90"
                  >
                    <div
                      className="h-full bg-[#0B192C] transition-[width] duration-150 ease-linear"
                      style={{ width: isActive ? `${clipProgress}%` : "0%" }}
                    />
                  </div>

                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => selectClip(index)}
                    onKeyDown={(event) => handleChapterKeyDown(event, index)}
                    className={`w-full text-start transition-opacity focus:outline-none ${
                      isActive ? "opacity-100" : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    <h2 className="text-sm font-semibold tracking-tight text-[#0B192C]">
                      {service.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      {service.body}
                    </p>
                  </button>
                </div>

                <Link
                  href={service.href}
                  className={`mt-3 inline-flex w-fit items-center gap-1 text-xs font-semibold transition-colors ${
                    isActive
                      ? "text-[#0066CC] hover:text-[#0B192C]"
                      : "text-slate-400 hover:text-[#0066CC]"
                  }`}
                >
                  <span>{service.cta}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 rtl:-scale-x-100"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            );
          })}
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
