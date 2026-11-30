"use client";

import { useEffect, useState } from "react";
import type {
  FacilityKind,
  PharmacyProductCategory,
  VehicleType,
} from "@medisync/contracts";
import { ZoomIn } from "lucide-react";
import { useLocale } from "@/shared/i18n/locale-store";
import { useImageLightbox } from "./ImageLightboxProvider";

const AVATAR_LABELS = {
  en: {
    viewPhotoAria: (name: string) => `View photo of ${name}`,
    zoomHintTitle: "Click to inspect & zoom",
    inspectProductAria: (name: string) => `Inspect ${name} photo`,
    productZoomTitle: "Click to zoom product image",
    zoomPill: "Zoom",
  },
  fr: {
    viewPhotoAria: (name: string) => `Voir la photo de ${name}`,
    zoomHintTitle: "Cliquer pour agrandir",
    inspectProductAria: (name: string) => `Agrandir la photo : ${name}`,
    productZoomTitle: "Cliquer pour zoomer le produit",
    zoomPill: "Zoom",
  },
  ar: {
    viewPhotoAria: (name: string) => `عرض صورة ${name}`,
    zoomHintTitle: "اضغط للتكبير والمعاينة",
    inspectProductAria: (name: string) => `تكبير صورة ${name}`,
    productZoomTitle: "اضغط لتكبير صورة المنتج",
    zoomPill: "تكبير",
  },
} as const;

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: "h-9 w-9 text-[11px]",
  sm: "h-12 w-12 text-xs",
  md: "h-14 w-14 text-sm",
  lg: "h-16 w-16 text-base",
  xl: "h-20 w-20 text-lg",
};

const PRODUCT_CATEGORY_IMAGES: Record<PharmacyProductCategory, string> = {
  OTC_MEDICATION: "/media/products/otc-medication.webp",
  PRESCRIPTION_RX: "/media/products/rx-prescription.webp",
  MEDICAL_DEVICE: "/media/products/medical-device.webp",
  WELLNESS_SUPPLEMENT: "/media/products/wellness-supplement.webp",
  PEDIATRIC_CARE: "/media/products/pediatric-care.webp",
  COLD_CHAIN: "/media/products/cold-chain.webp",
};

const FEMALE_DOCTOR_NAMES = [
  "salma",
  "camille",
  "maya",
  "amina",
  "nadia",
  "claire",
  "sophie",
  "fatima",
  "leila",
  "sarah",
  "marie",
  "elena",
  "rachida",
  "mariam",
  "mbarka",
  "khadija",
  "zakia",
  "latifa",
  "hanae",
  "sanaa",
  "zineb",
  "meriem",
  "meryem",
  "houda",
  "imane",
  "ilham",
  "nawal",
  "siham",
  "asmaa",
  "kawtar",
  "kaoutar",
  "nabila",
  "salwa",
  "lamiae",
  "lamia",
  "farah",
  "hind",
  "loubna",
  "samira",
  "ghita",
  "soukaina",
  "bouchra",
  "ikram",
  "rajae",
  "souad",
  "nisrine",
  "dounia",
  "chaimae",
  "kaltoum",
];

const FEMALE_DOCTOR_AVATARS = [
  "/media/avatars/doctor-female.webp",
  "/media/avatars/doctor-female-2.webp",
  "/media/avatars/doctor-female-3.webp",
] as const;

const MALE_DOCTOR_AVATARS = [
  "/media/avatars/doctor-male.webp",
  "/media/avatars/doctor-male-2.webp",
  "/media/avatars/doctor-male-3.webp",
] as const;

function pickAvatarVariant(seed: string, list: readonly string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const idx = hash % list.length;
  return list[idx] ?? list[0]!;
}

function isLikelyFemaleFirstName(fullName: string): boolean {
  const cleaned = fullName
    .trim()
    .toLowerCase()
    .replace(/^(dr|dre|pr|prof|mme|mlle|ms|mrs)\.?\s+/i, "");
  const firstToken = cleaned.split(/[\s-]+/)[0] ?? "";
  return FEMALE_DOCTOR_NAMES.includes(firstToken);
}

function extractInitials(name: string): string {
  const parts = name
    .trim()
    .replace(/^(dr|dre|pr|prof)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/** Picks a curated local medical portrait when no custom photo was uploaded yet. */
export function resolveDefaultAvatar(
  name: string,
  role?: string,
  specialty?: string,
): string {
  const lowerName = name.toLowerCase();
  const lowerSpecialty = (specialty ?? "").toLowerCase();
  const normalizedRole = (role ?? "").toUpperCase();

  if (
    normalizedRole === "NURSE" ||
    lowerSpecialty.includes("nursing") ||
    lowerSpecialty.includes("infirmier") ||
    lowerName.includes("infirmier")
  ) {
    return "/media/avatars/nurse-infirmier.webp";
  }

  if (normalizedRole === "DOCTOR" || lowerName.startsWith("dr.")) {
    const looksFemale = isLikelyFemaleFirstName(name);
    return pickAvatarVariant(
      lowerName,
      looksFemale ? FEMALE_DOCTOR_AVATARS : MALE_DOCTOR_AVATARS,
    );
  }

  if (normalizedRole === "PHARMACIST") {
    return "/media/avatars/pharmacist.webp";
  }
  if (normalizedRole === "LAB_TECH") {
    return "/media/avatars/lab-tech.webp";
  }
  if (normalizedRole === "DRIVER") {
    return "/media/avatars/driver-ems.webp";
  }
  if (normalizedRole === "HOSPITAL_ADMIN" || normalizedRole === "OPS_ADMIN") {
    return "/media/avatars/doctor-male.webp";
  }

  return "/media/avatars/patient.webp";
}

export function resolveFacilityPicture(kind: FacilityKind | string): string {
  const normalized = kind.toUpperCase();
  if (normalized === "HOSPITAL") {
    return "/media/facilities/hospital-hub.webp";
  }
  if (normalized === "PHARMACY") {
    return "/media/facilities/pharmacy-interior.webp";
  }
  return "/media/facilities/clinic-interior.webp";
}

export function resolveVehiclePicture(vehicleType: VehicleType | string): string {
  return vehicleType.toUpperCase() === "MEDICAL_SHUTTLE"
    ? "/media/vehicles/medical-transport-car.webp"
    : "/media/vehicles/ambulance-van.webp";
}

export function resolveProductPicture(
  category: PharmacyProductCategory,
  imageUrl?: string | null,
  productName?: string | null,
): string {
  if (imageUrl && imageUrl.length > 0) {
    return imageUrl;
  }
  if (
    category === "MEDICAL_DEVICE" &&
    productName &&
    /oxim|spo2|oxym/i.test(productName)
  ) {
    return "/media/products/pulse-oximeter.webp";
  }
  return PRODUCT_CATEGORY_IMAGES[category];
}

interface EntityAvatarProps {
  name: string;
  role?: string;
  specialty?: string;
  subtitle?: string;
  avatarUrl?: string | null;
  size?: AvatarSize;
  zoomable?: boolean;
  className?: string;
}

/** Displays a custom S3 avatar or studio portrait with optional click-to-zoom modal inspection. */
export function EntityAvatar({
  name,
  role,
  specialty,
  subtitle,
  avatarUrl,
  size = "md",
  zoomable = false,
  className = "",
}: EntityAvatarProps) {
  const { openImage } = useImageLightbox();
  const { locale } = useLocale();
  const avLabels = AVATAR_LABELS[locale] ?? AVATAR_LABELS.en;
  const defaultSrc = resolveDefaultAvatar(name, role, specialty);
  const normalizedRole = (role ?? "").toUpperCase();
  const useMonogramForPatient =
    (!avatarUrl || avatarUrl.length === 0) &&
    (normalizedRole === "" ||
      normalizedRole === "PATIENT" ||
      normalizedRole === "CAREGIVER") &&
    !name.toLowerCase().startsWith("dr.") &&
    !isLikelyFemaleFirstName(name);
  const preferredSrc = useMonogramForPatient
    ? null
    : avatarUrl && avatarUrl.length > 0
      ? avatarUrl
      : defaultSrc;
  const [activeSrc, setActiveSrc] = useState<string | null>(preferredSrc);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(preferredSrc);
    setFallbackFailed(false);
  }, [preferredSrc]);

  const sizeClass = SIZE_CLASSES[size];

  if (fallbackFailed || !activeSrc) {
    return (
      <div
        aria-label={name}
        className={`flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold tracking-tight text-[#0B192C] ring-1 ring-slate-900/[0.08] ${sizeClass} ${className}`}
      >
        {extractInitials(name)}
      </div>
    );
  }

  const imgEl = (
    <img
      src={activeSrc}
      alt={name}
      onError={() => {
        if (defaultSrc && activeSrc !== defaultSrc) {
          setActiveSrc(defaultSrc);
        } else {
          setFallbackFailed(true);
        }
      }}
      className={`h-full w-full rounded-full object-cover object-top ${
        zoomable ? "transition-transform duration-150 group-hover:scale-105" : ""
      }`}
    />
  );

  if (!zoomable) {
    return (
      <div
        className={`shrink-0 overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-900/[0.08] ${sizeClass} ${className}`}
      >
        {imgEl}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() =>
        openImage({
          src: activeSrc,
          alt: name,
          title: name,
          ...(subtitle ? { subtitle } : {}),
        })
      }
      aria-label={avLabels.viewPhotoAria(name)}
      title={avLabels.zoomHintTitle}
      className={`group relative shrink-0 cursor-zoom-in overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-900/[0.08] transition hover:ring-2 hover:ring-emerald-600/40 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${sizeClass} ${className}`}
    >
      {imgEl}
    </button>
  );
}

interface ProductThumbnailProps {
  name: string;
  category: PharmacyProductCategory;
  subtitle?: string;
  imageUrl?: string | null;
  zoomable?: boolean;
  fit?: "contain" | "cover";
  className?: string;
}

/** Displays a full-frame studio product image with click-to-zoom modal inspection. */
export function ProductThumbnail({
  name,
  category,
  subtitle,
  imageUrl,
  zoomable = false,
  fit = "contain",
  className = "h-36 w-full",
}: ProductThumbnailProps) {
  const { openImage } = useImageLightbox();
  const { locale } = useLocale();
  const avLabels = AVATAR_LABELS[locale] ?? AVATAR_LABELS.en;
  const defaultSrc = resolveProductPicture(category, null, name);
  const preferredSrc = resolveProductPicture(category, imageUrl, name);
  const [activeSrc, setActiveSrc] = useState(preferredSrc);

  useEffect(() => {
    setActiveSrc(preferredSrc);
  }, [preferredSrc]);

  const isCompactThumb =
    className.includes("h-10") ||
    className.includes("h-12") ||
    className.includes("h-14") ||
    className.includes("h-16");

  const imgFitClass =
    fit === "cover"
      ? "object-cover object-center"
      : "object-contain p-1.5";

  const imgEl = (
    <img
      src={activeSrc}
      alt={name}
      loading="lazy"
      onError={() => {
        if (activeSrc !== defaultSrc) {
          setActiveSrc(defaultSrc);
        }
      }}
      className={`h-full w-full rounded-xl bg-slate-50/90 ${imgFitClass} ${
        zoomable ? "transition-transform duration-150 group-hover:scale-[1.03]" : ""
      }`}
    />
  );

  if (!zoomable) {
    return (
      <div
        className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${className}`}
      >
        {imgEl}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() =>
        openImage({
          src: activeSrc,
          alt: name,
          title: name,
          ...(subtitle ? { subtitle } : {}),
        })
      }
      aria-label={avLabels.inspectProductAria(name)}
      title={avLabels.productZoomTitle}
      className={`group relative block cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-start transition hover:border-teal-700/60 focus:outline-none focus:ring-2 focus:ring-teal-700 ${className}`}
    >
      {imgEl}
      {!isCompactThumb ? (
        <span className="pointer-events-none absolute end-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-slate-800 shadow-xs transition group-hover:border-teal-700 group-hover:text-teal-900">
          <ZoomIn className="h-3 w-3 text-teal-800" aria-hidden="true" />
          <span>{avLabels.zoomPill}</span>
        </span>
      ) : null}
    </button>
  );
}
