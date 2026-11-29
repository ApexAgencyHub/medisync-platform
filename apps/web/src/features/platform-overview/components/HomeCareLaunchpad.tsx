"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CountryPack,
  DirectoryDoctorSummary,
  DirectoryDriverSummary,
  FacilityKind,
  LiveDriverMarker,
  ViewportFacilityItem,
} from "@medisync/contracts";
import {
  Ambulance,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Compass,
  FlaskConical,
  Hospital,
  MapPin,
  Navigation,
  Pill,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import {
  DynamicViewportVectorMap as ViewportVectorMap,
  getCityPresetById,
  getPresetForCountry,
  getViewportCenter,
  locationMatchToViewportBox,
  panViewport,
  queryViewportFacilities,
  toViewportBox,
  zoomViewport,
  type LiveDoctorPin,
  type ViewportBox,
} from "@/features/maps-dispatch";
import {
  checkBackendOnline,
  fetchDirectoryDoctors,
  fetchDirectoryDrivers,
} from "@/shared/api/directory-client";
import {
  ACTIVE_COUNTRY_CODE,
  resolveActivePack,
} from "@/shared/config/deployment";
import {
  searchMoroccanLocations,
  type MoroccanLocationMatch,
} from "@/shared/config/morocco-standards";
import {
  formatDriverStatus,
  formatFacilityKind,
  formatOpenStatus,
  formatRoleLabel,
} from "@/shared/i18n/human-labels";
import { useLocale } from "@/shared/i18n/locale-store";
import { formatSpecialtyLabel } from "@/shared/i18n/specialties";
import {
  resolveDefaultAvatar,
  resolveFacilityPicture,
  resolveVehiclePicture,
} from "@/shared/ui/EntityAvatar";
import { MoroccanPlacePicker } from "@/shared/ui/MoroccanPlacePicker";

interface HomeCareLaunchpadProps {
  packs: readonly CountryPack[];
  apiBaseUrl?: string;
}

type HomeMapLayer = "ALL" | FacilityKind | "DOCTOR" | "DRIVER";

type SelectedPreviewEntity =
  | { kind: "FACILITY"; facility: ViewportFacilityItem }
  | { kind: "DOCTOR"; doctor: DirectoryDoctorSummary; lat: number; lng: number }
  | {
      kind: "DRIVER";
      driverId: string;
      fullName: string;
      vehicleLabel: string;
      vehicleType: "AMBULANCE" | "MEDICAL_SHUTTLE";
      serviceZone: string;
      status: LiveDriverMarker["status"];
      lat: number;
      lng: number;
    };

const FALLBACK_CASABLANCA_FACILITIES: readonly ViewportFacilityItem[] = [
  {
    id: "05ec546f-2ded-4f98-a812-5cc6b5694049",
    name: "CHU Ibn Rochd Emergency Hub",
    kind: "HOSPITAL",
    countryCode: "MA",
    licenseNumber: "MA-HOSP-CAS-001",
    verificationStatus: "VERIFIED",
    lat: 33.5835,
    lng: -7.6212,
    address: "1 Rue des Hôpitaux, Casablanca",
    ownerUserId: "00000000-0000-0000-0000-000000000001",
    createdAtIso: "2026-01-01T00:00:00.000Z",
    openStatus: "OPEN",
    is24_7: true,
    acceptsEmergency: true,
    specialties: ["Emergency", "Trauma", "Cardiology"],
    phone: "+212 522 48 20 20",
    distanceMeters: 640,
  },
  {
    id: "d023c641-b740-4725-8af3-535bd87df176",
    name: "Clinique Anfa Cardiology & Care",
    kind: "CLINIC",
    countryCode: "MA",
    licenseNumber: "MA-CLIN-CAS-002",
    verificationStatus: "VERIFIED",
    lat: 33.5912,
    lng: -7.641,
    address: "240 Boulevard d'Anfa, Casablanca",
    ownerUserId: "00000000-0000-0000-0000-000000000002",
    createdAtIso: "2026-01-01T00:00:00.000Z",
    openStatus: "OPEN",
    is24_7: false,
    acceptsEmergency: true,
    specialties: ["Cardiology", "Internal Medicine", "Telehealth"],
    phone: "+212 522 36 80 10",
    distanceMeters: 920,
  },
  {
    id: "c3219022-b90c-49cd-b1b6-f0df1d43c888",
    name: "Pharmacie Maarif 24/7",
    kind: "PHARMACY",
    countryCode: "MA",
    licenseNumber: "MA-PHARM-CAS-003",
    verificationStatus: "VERIFIED",
    lat: 33.5818,
    lng: -7.6348,
    address: "45 Boulevard Bir Anzarane, Casablanca",
    ownerUserId: "00000000-0000-0000-0000-000000000003",
    createdAtIso: "2026-01-01T00:00:00.000Z",
    openStatus: "OPEN",
    is24_7: true,
    acceptsEmergency: false,
    specialties: ["24/7 Duty Pharmacy", "QR Rx Fulfillment"],
    phone: "+212 522 98 44 12",
    distanceMeters: 780,
  },
  {
    id: "1368f0ab-e7b0-4e21-8a20-726ec2d42822",
    name: "Labo BioCasablanca Imagerie",
    kind: "DIAGNOSTIC_LAB",
    countryCode: "MA",
    licenseNumber: "MA-LAB-CAS-004",
    verificationStatus: "VERIFIED",
    lat: 33.575,
    lng: -7.612,
    address: "18 Boulevard Abdelmoumen, Casablanca",
    ownerUserId: "00000000-0000-0000-0000-000000000004",
    createdAtIso: "2026-01-01T00:00:00.000Z",
    openStatus: "OPEN",
    is24_7: false,
    acceptsEmergency: false,
    specialties: ["Blood Panel", "MRI & Radiology"],
    phone: "+212 522 25 60 90",
    distanceMeters: 1120,
  },
];

const FALLBACK_CASABLANCA_DOCTORS: readonly DirectoryDoctorSummary[] = [
  {
    id: "70a3d70c-4385-4fac-b60c-226c86d64ee5",
    fullName: "Dr. Salma Benali",
    email: "doctor@medisync.ma",
    role: "DOCTOR",
    countryCode: "MA",
    specialty: "Cardiology",
    facilityId: "d023c641-b740-4725-8af3-535bd87df176",
    facilityName: "Clinique Anfa Cardiology & Care",
    consultationFeeMinor: 40000,
    languagesSpoken: ["ar", "fr", "en"],
    acceptedInsurances: ["AMO", "CNOPS", "CNSS"],
    telehealthEnabled: true,
    homeVisitEnabled: false,
    credentialVerified: true,
    avatarUrl: null,
  },
  {
    id: "b247b180-c18f-45d8-be7a-1d313c45cc99",
    fullName: "Rachid Amrani",
    email: "nurse@medisync.ma",
    role: "NURSE",
    countryCode: "MA",
    specialty: "Home Nursing & Infirmiers",
    facilityId: "05ec546f-2ded-4f98-a812-5cc6b5694049",
    facilityName: "CHU Ibn Rochd Emergency Hub",
    consultationFeeMinor: 25000,
    languagesSpoken: ["ar", "fr"],
    acceptedInsurances: ["AMO", "CNSS"],
    telehealthEnabled: false,
    homeVisitEnabled: true,
    credentialVerified: true,
    avatarUrl: null,
  },
];

const FALLBACK_CASABLANCA_DRIVERS: readonly DirectoryDriverSummary[] = [
  {
    id: "c3e34ae3-e04d-4426-96d8-5ced269aa208",
    fullName: "Hassan Chraibi",
    email: "driver@medisync.ma",
    countryCode: "MA",
    facilityId: "05ec546f-2ded-4f98-a812-5cc6b5694049",
    facilityName: "CHU Ibn Rochd Emergency Hub",
    vehicleType: "AMBULANCE",
    vehicleLabel: "EMS Ambulance 141 · ICU Kit",
    serviceZone: "Casablanca Emergency District",
    liveStatus: "AVAILABLE",
    avatarUrl: null,
  },
  {
    id: "ea425368-2412-493d-a0c3-d438e90142e2",
    fullName: "Karim Tazi",
    email: "shuttle@medisync.ma",
    countryCode: "MA",
    facilityId: "d023c641-b740-4725-8af3-535bd87df176",
    facilityName: "Clinique Anfa Cardiology & Care",
    vehicleType: "MEDICAL_SHUTTLE",
    vehicleLabel: "Medical Transport Shuttle",
    serviceZone: "Anfa & Maarif Patient Transfers",
    liveStatus: "AVAILABLE",
    avatarUrl: null,
  },
];

const HERO_COPY = {
  en: {
    searchPlaceholder: "City, doctor, clinic, pharmacy...",
    layers: [
      { id: "ALL" as const, label: "All Care" },
      { id: "HOSPITAL" as const, label: "Hospitals" },
      { id: "CLINIC" as const, label: "Clinics" },
      { id: "PHARMACY" as const, label: "Pharmacy" },
      { id: "DIAGNOSTIC_LAB" as const, label: "Labs" },
      { id: "DOCTOR" as const, label: "Doctors" },
      { id: "DRIVER" as const, label: "Ambulance" },
    ],
    cityAria: "Select Moroccan city or neighborhood",
    layerBarAria: "Care map layer filters",
    openFullMap: "Map",
    bookVisit: "Book",
    openPharmacy: "Pharmacy",
    viewLab: "Lab",
    fastBookHere: "Dispatch",
    closePreviewAria: "Close preview",
    placeBadge: "Place",
    tiles: [
      {
        href: "/map",
        title: "Care Map",
        image: "/media/scenes/saas-hero-campus.jpg",
        iconArt: "/media/icons/icon-ambulance.webp",
      },
      {
        href: "/booking",
        title: "Booking",
        image: "/media/scenes/telehealth-video.webp",
        iconArt: "/media/icons/icon-consultation.webp",
      },
      {
        href: "/pharmacy",
        title: "Pharmacy",
        image: "/media/facilities/pharmacy-interior.webp",
        iconArt: "/media/icons/icon-pharmacy.webp",
      },
      {
        href: "/patient",
        title: "My Care",
        image: "/media/scenes/ehr-digital-records.webp",
        iconArt: "/media/icons/icon-ehr.webp",
      },
    ],
    proTitle: "MediSync Pro",
    proCta: "Workspace",
  },
  fr: {
    searchPlaceholder: "Ville, médecin, clinique, pharmacie...",
    layers: [
      { id: "ALL" as const, label: "Tout" },
      { id: "HOSPITAL" as const, label: "Hôpitaux" },
      { id: "CLINIC" as const, label: "Cliniques" },
      { id: "PHARMACY" as const, label: "Pharmacies" },
      { id: "DIAGNOSTIC_LAB" as const, label: "Laboratoires" },
      { id: "DOCTOR" as const, label: "Médecins" },
      { id: "DRIVER" as const, label: "Ambulance" },
    ],
    cityAria: "Choisir une ville ou un quartier",
    layerBarAria: "Filtres de la carte",
    openFullMap: "Carte",
    bookVisit: "Réserver",
    openPharmacy: "Pharmacie",
    viewLab: "Labo",
    fastBookHere: "Urgence",
    closePreviewAria: "Fermer l'aperçu",
    placeBadge: "Lieu",
    tiles: [
      {
        href: "/map",
        title: "Carte Soins",
        image: "/media/scenes/saas-hero-campus.jpg",
        iconArt: "/media/icons/icon-ambulance.webp",
      },
      {
        href: "/booking",
        title: "Rendez-vous",
        image: "/media/scenes/telehealth-video.webp",
        iconArt: "/media/icons/icon-consultation.webp",
      },
      {
        href: "/pharmacy",
        title: "Pharmacie",
        image: "/media/facilities/pharmacy-interior.webp",
        iconArt: "/media/icons/icon-pharmacy.webp",
      },
      {
        href: "/patient",
        title: "Mon Suivi",
        image: "/media/scenes/ehr-digital-records.webp",
        iconArt: "/media/icons/icon-ehr.webp",
      },
    ],
    proTitle: "MediSync Pro",
    proCta: "Espace Pro",
  },
  ar: {
    searchPlaceholder: "مدينة، طبيب، عيادة، صيدلية...",
    layers: [
      { id: "ALL" as const, label: "الكل" },
      { id: "HOSPITAL" as const, label: "مستشفيات" },
      { id: "CLINIC" as const, label: "عيادات" },
      { id: "PHARMACY" as const, label: "صيدليات" },
      { id: "DIAGNOSTIC_LAB" as const, label: "مختبرات" },
      { id: "DOCTOR" as const, label: "أطباء" },
      { id: "DRIVER" as const, label: "إسعاف" },
    ],
    cityAria: "اختيار المدينة أو الحي",
    layerBarAria: "تصفية الخريطة",
    openFullMap: "الخريطة",
    bookVisit: "حجز",
    openPharmacy: "الصيدلية",
    viewLab: "المختبر",
    fastBookHere: "إسعاف",
    closePreviewAria: "إغلاق المعاينة",
    placeBadge: "موقع",
    tiles: [
      {
        href: "/map",
        title: "خريطة الرعاية",
        image: "/media/scenes/saas-hero-campus.jpg",
        iconArt: "/media/icons/icon-ambulance.webp",
      },
      {
        href: "/booking",
        title: "المواعيد",
        image: "/media/scenes/telehealth-video.webp",
        iconArt: "/media/icons/icon-consultation.webp",
      },
      {
        href: "/pharmacy",
        title: "الصيدلية",
        image: "/media/facilities/pharmacy-interior.webp",
        iconArt: "/media/icons/icon-pharmacy.webp",
      },
      {
        href: "/patient",
        title: "صحتي",
        image: "/media/scenes/ehr-digital-records.webp",
        iconArt: "/media/icons/icon-ehr.webp",
      },
    ],
    proTitle: "MediSync Pro",
    proCta: "بوابة المهنيين",
  },
} as const;

const LAYER_ICONS: Record<HomeMapLayer, typeof Compass> = {
  ALL: Compass,
  HOSPITAL: Hospital,
  CLINIC: Building2,
  PHARMACY: Pill,
  DIAGNOSTIC_LAB: FlaskConical,
  DOCTOR: Stethoscope,
  DRIVER: Ambulance,
};

const PRO_AVATARS = [
  "/media/avatars/doctor-female-2.webp",
  "/media/avatars/doctor-male-2.webp",
  "/media/avatars/doctor-female-3.webp",
  "/media/avatars/pharmacist.webp",
  "/media/avatars/driver-ems.webp",
] as const;

const MOBILE_CASABLANCA_VIEWPORT: ViewportBox = {
  districtLabel: "Casablanca Central Metro",
  minLng: -7.65,
  minLat: 33.571,
  maxLng: -7.606,
  maxLat: 33.595,
};

export function HomeCareLaunchpad({
  packs,
  apiBaseUrl,
}: HomeCareLaunchpadProps) {
  const router = useRouter();
  const { locale, isRtl } = useLocale();
  const copy = HERO_COPY[locale] ?? HERO_COPY.en;
  const activePack = resolveActivePack(packs);
  const countryCode = activePack?.code ?? ACTIVE_COUNTRY_CODE;
  const resolvedApiBase =
    apiBaseUrl ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:4000";

  const [viewport, setViewport] = useState<ViewportBox>(() =>
    getPresetForCountry(countryCode),
  );
  const [selectedCityId, setSelectedCityId] = useState("casablanca");
  const [selectedPlaceLabel, setSelectedPlaceLabel] = useState<string>("");
  const [activeLayer, setActiveLayer] = useState<HomeMapLayer>("ALL");
  const [apiOnline, setApiOnline] = useState(false);

  const [facilities, setFacilities] = useState<readonly ViewportFacilityItem[]>(
    FALLBACK_CASABLANCA_FACILITIES,
  );
  const [doctors, setDoctors] = useState<readonly DirectoryDoctorSummary[]>(
    FALLBACK_CASABLANCA_DOCTORS,
  );
  const [directoryDrivers, setDirectoryDrivers] = useState<
    readonly DirectoryDriverSummary[]
  >(FALLBACK_CASABLANCA_DRIVERS);

  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(
    null,
  );
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && countryCode === "MA") {
      const mq = window.matchMedia("(max-width: 1023px)");
      const syncInitialBox = () => {
        setViewport(
          mq.matches ? MOBILE_CASABLANCA_VIEWPORT : getPresetForCountry("MA"),
        );
      };
      if (mq.matches) {
        setViewport(MOBILE_CASABLANCA_VIEWPORT);
      }
      mq.addEventListener("change", syncInitialBox);
      return () => {
        mq.removeEventListener("change", syncInitialBox);
      };
    }
    return undefined;
  }, [countryCode]);

  useEffect(() => {
    let cancelled = false;
    void checkBackendOnline().then((online) => {
      if (!cancelled) setApiOnline(online);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!apiOnline) return;
    let cancelled = false;

    void Promise.all([
      fetchDirectoryDoctors(resolvedApiBase, { countryCode, limit: 80 }),
      fetchDirectoryDrivers(resolvedApiBase, { countryCode, limit: 60 }),
    ]).then(([docsRes, drvRes]) => {
      if (cancelled) return;
      if (docsRes.ok && docsRes.doctors.length > 0) {
        setDoctors(docsRes.doctors);
      }
      if (drvRes.ok && drvRes.drivers.length > 0) {
        setDirectoryDrivers(drvRes.drivers);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [apiOnline, countryCode, resolvedApiBase]);

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const viewportQueryKey = `${viewport.minLat.toFixed(3)},${viewport.minLng.toFixed(3)},${viewport.maxLat.toFixed(3)},${viewport.maxLng.toFixed(3)}`;

  useEffect(() => {
    if (!apiOnline) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void queryViewportFacilities(
        resolvedApiBase,
        countryCode,
        viewportRef.current,
        {},
      ).then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setFacilities(res.data.facilities);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apiOnline, countryCode, resolvedApiBase, viewportQueryKey]);

  useEffect(() => {
    function handleOutside(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target && !searchBoxRef.current?.contains(target)) {
        setSearchDropdownOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutside, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutside, true);
    };
  }, []);

  const doctorPins = useMemo<LiveDoctorPin[]>(() => {
    const facMap = new Map(facilities.map((f) => [f.id, f]));
    const center = getViewportCenter(viewport);
    return doctors.map((doc, idx) => {
      const matched = doc.facilityId ? facMap.get(doc.facilityId) : undefined;
      const spreadLat = ((idx % 3) - 1) * 0.0028 + 0.0022;
      const spreadLng = (Math.floor(idx / 3) - 0.5) * 0.0036;
      return {
        id: doc.id,
        name: doc.fullName,
        specialty: doc.specialty,
        facilityId: doc.facilityId ?? "",
        facilityName: doc.facilityName ?? countryCode,
        lat: matched ? matched.lat + spreadLat : center.lat + spreadLat,
        lng: matched ? matched.lng + spreadLng : center.lng + spreadLng,
      };
    });
  }, [doctors, facilities, countryCode, viewport]);

  const liveDrivers = useMemo<LiveDriverMarker[]>(() => {
    const facMap = new Map(facilities.map((f) => [f.id, f]));
    const center = getViewportCenter(viewport);
    return directoryDrivers.map((drv, idx) => {
      const matched = drv.facilityId ? facMap.get(drv.facilityId) : undefined;
      const offsetLat = idx % 2 === 0 ? -0.0038 : 0.0044;
      const offsetLng = idx % 2 === 0 ? 0.0056 : -0.0048;
      return {
        driverId: drv.id,
        countryCode: drv.countryCode,
        lat: Number(((matched?.lat ?? center.lat) + offsetLat).toFixed(5)),
        lng: Number(((matched?.lng ?? center.lng) + offsetLng).toFixed(5)),
        headingDeg: idx % 2 === 0 ? 45 : 210,
        status: drv.liveStatus ?? "AVAILABLE",
        distanceKm: idx === 0 ? 1.2 : 1.9,
        recordedAtIso: "2026-01-01T00:00:00.000Z",
      };
    });
  }, [directoryDrivers, facilities, viewport]);

  const driverLabels = useMemo<Record<string, string>>(() => {
    const labels: Record<string, string> = {};
    for (const drv of directoryDrivers) {
      labels[drv.id] = drv.fullName;
    }
    return labels;
  }, [directoryDrivers]);

  const mapFacilities = useMemo(() => {
    if (activeLayer === "ALL") return facilities;
    if (activeLayer === "DOCTOR" || activeLayer === "DRIVER") return [];
    return facilities.filter((f) => f.kind === activeLayer);
  }, [activeLayer, facilities]);

  const mapDrivers = useMemo(() => {
    if (activeLayer === "DRIVER") return liveDrivers;
    return [];
  }, [activeLayer, liveDrivers]);

  const mapDoctorPins = useMemo(() => {
    if (activeLayer === "DOCTOR") return doctorPins;
    return [];
  }, [activeLayer, doctorPins]);

  const selectedEntity = useMemo<SelectedPreviewEntity | null>(() => {
    if (selectedFacilityId) {
      const fac = facilities.find((f) => f.id === selectedFacilityId);
      if (fac) return { kind: "FACILITY", facility: fac };
    }
    if (selectedDoctorId) {
      const doc = doctors.find((d) => d.id === selectedDoctorId);
      const pin = doctorPins.find((p) => p.id === selectedDoctorId);
      if (doc && pin) {
        return { kind: "DOCTOR", doctor: doc, lat: pin.lat, lng: pin.lng };
      }
    }
    if (selectedDriverId) {
      const drv = directoryDrivers.find((d) => d.id === selectedDriverId);
      const marker = liveDrivers.find((m) => m.driverId === selectedDriverId);
      if (drv && marker) {
        return {
          kind: "DRIVER",
          driverId: drv.id,
          fullName: drv.fullName,
          vehicleLabel: drv.vehicleLabel,
          vehicleType: drv.vehicleType,
          serviceZone: drv.serviceZone,
          status: marker.status,
          lat: marker.lat,
          lng: marker.lng,
        };
      }
    }
    return null;
  }, [
    selectedFacilityId,
    selectedDoctorId,
    selectedDriverId,
    facilities,
    doctors,
    doctorPins,
    directoryDrivers,
    liveDrivers,
  ]);

  const previewRoute = useMemo(() => {
    if (!selectedEntity) return { origin: null, destination: null };
    const anchor = getViewportCenter(viewport);
    if (selectedEntity.kind === "FACILITY") {
      return {
        origin: anchor,
        destination: {
          lat: selectedEntity.facility.lat,
          lng: selectedEntity.facility.lng,
          label: selectedEntity.facility.name,
          legKind: "dropoff" as const,
        },
      };
    }
    if (selectedEntity.kind === "DOCTOR") {
      return {
        origin: anchor,
        destination: {
          lat: selectedEntity.lat,
          lng: selectedEntity.lng,
          label: selectedEntity.doctor.fullName,
          legKind: "dropoff" as const,
        },
      };
    }
    return {
      origin: { lat: selectedEntity.lat, lng: selectedEntity.lng },
      destination: {
        lat: anchor.lat,
        lng: anchor.lng,
        label: selectedEntity.fullName,
        legKind: "pickup" as const,
      },
    };
  }, [selectedEntity, viewport]);

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const quickSuggestions = useMemo(() => {
    if (!normalizedSearch) return [];
    const results: Array<
      | {
          key: string;
          type: "LOCATION";
          match: MoroccanLocationMatch;
          title: string;
          subtitle: string;
          layer: HomeMapLayer;
          lat: number;
          lng: number;
        }
      | {
          key: string;
          type: "FACILITY";
          id: string;
          title: string;
          subtitle: string;
          layer: HomeMapLayer;
          lat: number;
          lng: number;
        }
      | {
          key: string;
          type: "DOCTOR";
          id: string;
          title: string;
          subtitle: string;
          layer: HomeMapLayer;
          lat: number;
          lng: number;
        }
    > = [];

    for (const loc of searchMoroccanLocations(searchTerm, 4)) {
      results.push({
        key: `loc-${loc.kind}-${loc.id}`,
        type: "LOCATION",
        match: loc,
        title: loc.labels[locale],
        subtitle:
          loc.kind === "PLACE" ? loc.cityLabels[locale] : loc.region,
        layer: "ALL",
        lat: loc.lat,
        lng: loc.lng,
      });
    }

    for (const fac of facilities) {
      const hay =
        `${fac.name} ${fac.address} ${fac.kind} ${formatFacilityKind(fac.kind, locale)}`.toLowerCase();
      if (hay.includes(normalizedSearch)) {
        results.push({
          key: `f-${fac.id}`,
          type: "FACILITY",
          id: fac.id,
          title: fac.name,
          subtitle: fac.address,
          layer: fac.kind,
          lat: fac.lat,
          lng: fac.lng,
        });
      }
    }

    for (const doc of doctors) {
      const pin = doctorPins.find((p) => p.id === doc.id);
      const hay =
        `${doc.fullName} ${doc.specialty} ${formatSpecialtyLabel(doc.specialty, locale)} ${doc.facilityName ?? ""}`.toLowerCase();
      if (hay.includes(normalizedSearch) && pin) {
        results.push({
          key: `d-${doc.id}`,
          type: "DOCTOR",
          id: doc.id,
          title: doc.fullName,
          subtitle: formatSpecialtyLabel(doc.specialty, locale),
          layer: "DOCTOR",
          lat: pin.lat,
          lng: pin.lng,
        });
      }
    }

    return results.slice(0, 7);
  }, [normalizedSearch, searchTerm, facilities, doctors, doctorPins, locale]);

  function withCountry(href: string) {
    const sep = href.includes("?") ? "&" : "?";
    return `${href}${sep}country=${encodeURIComponent(countryCode)}`;
  }

  function handleLocationJump(match: MoroccanLocationMatch | null) {
    if (!match) return;
    setSelectedCityId(match.cityId);
    setSelectedPlaceLabel(
      match.kind === "PLACE" ? match.labels[locale] : "",
    );
    setViewport(locationMatchToViewportBox(match));
    clearSelection();
  }

  function clearSelection() {
    setSelectedFacilityId(null);
    setSelectedDoctorId(null);
    setSelectedDriverId(null);
  }

  function focusPinOnHomeMap(lat: number, lng: number) {
    setViewport((prev) => {
      const halfLng = Math.min(0.048, (prev.maxLng - prev.minLng) / 2);
      const halfLat = Math.min(0.024, (prev.maxLat - prev.minLat) / 2);
      return {
        districtLabel: prev.districtLabel,
        minLng: Number((lng - halfLng).toFixed(4)),
        maxLng: Number((lng + halfLng).toFixed(4)),
        minLat: Number((lat - halfLat).toFixed(4)),
        maxLat: Number((lat + halfLat).toFixed(4)),
      };
    });
  }

  function handleQuickLaunch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = searchTerm.trim();
    if (quickSuggestions.length > 0) {
      const top = quickSuggestions[0]!;
      if (top.type === "LOCATION") {
        handleLocationJump(top.match);
        setSearchDropdownOpen(false);
        return;
      }
      setActiveLayer(top.layer);
      if (top.type === "FACILITY") {
        setSelectedDoctorId(null);
        setSelectedDriverId(null);
        setSelectedFacilityId(top.id);
      } else {
        setSelectedFacilityId(null);
        setSelectedDriverId(null);
        setSelectedDoctorId(top.id);
      }
      focusPinOnHomeMap(top.lat, top.lng);
      setSearchDropdownOpen(false);
      return;
    }

    const specialty = cleaned ? `&specialty=${encodeURIComponent(cleaned)}` : "";
    router.push(`/booking?country=${encodeURIComponent(countryCode)}${specialty}`);
  }

  const commandDockContent = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div ref={searchBoxRef} className="relative min-w-0 flex-1 basis-[240px]">
        <form
          onSubmit={handleQuickLaunch}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 focus-within:border-[#0066CC] focus-within:ring-2 focus-within:ring-[#0066CC]/15"
        >
          <Search className="h-4 w-4 shrink-0 text-[#0066CC]" aria-hidden="true" />
          <label htmlFor="home-map-search" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <input
            id="home-map-search"
            type="text"
            value={searchTerm}
            onFocus={() => setSearchDropdownOpen(true)}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setSearchDropdownOpen(true);
            }}
            placeholder={copy.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#0B192C] placeholder:text-slate-400 focus:outline-none sm:text-[13px]"
          />
          {searchTerm ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchTerm("");
                setSearchDropdownOpen(false);
              }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </form>

        {searchDropdownOpen && quickSuggestions.length > 0 ? (
          <div
            role="listbox"
            aria-label="Live map matches"
            className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-[240px] overflow-y-auto rounded-2xl border border-slate-200 bg-white/98 p-1.5 shadow-[0_18px_40px_rgba(11,25,44,0.16)] backdrop-blur-xl"
          >
            {quickSuggestions.map((item) => {
              const Icon =
                item.type === "LOCATION" ? MapPin : LAYER_ICONS[item.layer];
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    if (item.type === "LOCATION") {
                      handleLocationJump(item.match);
                      setSearchDropdownOpen(false);
                      return;
                    }
                    setActiveLayer(item.layer);
                    if (item.type === "FACILITY") {
                      setSelectedDoctorId(null);
                      setSelectedDriverId(null);
                      setSelectedFacilityId(item.id);
                    } else {
                      setSelectedFacilityId(null);
                      setSelectedDriverId(null);
                      setSelectedDoctorId(item.id);
                    }
                    focusPinOnHomeMap(item.lat, item.lng);
                    setSearchDropdownOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-slate-50"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0066CC]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#0B192C]">
                      {item.title}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {item.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <MoroccanPlacePicker
          value={selectedCityId}
          displayLabel={selectedPlaceLabel || undefined}
          allowAll={false}
          includePlaces
          variant="pill"
          align="end"
          ariaLabel={copy.cityAria}
          onSelect={handleLocationJump}
        />

        {/* Icon-Only Map Layer Filters (zero text pills) */}
        <div
          role="group"
          aria-label={copy.layerBarAria}
          className="flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white p-0.5"
        >
          {copy.layers.map((layer) => {
            const Icon = LAYER_ICONS[layer.id];
            const active = activeLayer === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                title={layer.label}
                aria-label={layer.label}
                aria-pressed={active}
                onClick={() => {
                  setActiveLayer(layer.id);
                  clearSelection();
                }}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors active:scale-95 ${
                  active
                    ? "bg-[#0066CC] text-white shadow-xs"
                    : "text-slate-500 hover:bg-slate-100 hover:text-[#0066CC]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {/* Compact Emergency 141 Trigger */}
        <Link
          href={withCountry("/map?fastBook=1")}
          aria-label="Emergency 141"
          title="Emergency 141"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#B91C1C] active:scale-95"
        >
          <Ambulance className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span dir="ltr">141</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-3 sm:px-5 sm:py-4 xl:px-6"
    >
      {/* Zone 1: Live Interactive Care Map Canvas */}
      <section
        data-home-map-hero="true"
        className="relative overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-[0_24px_60px_-22px_rgba(11,25,44,0.14)]"
      >
        {/* Mobile stacked command dock */}
        <div className="border-b border-slate-100 bg-white/95 p-2.5 lg:hidden">
          {commandDockContent}
        </div>

        {/* Interactive Map Stage */}
        <div className="relative h-[400px] w-full sm:h-[460px] lg:h-[calc(100dvh-19rem)] lg:min-h-[440px] lg:max-h-[580px]">
          {/* Desktop floating frosted-glass command dock */}
          <div className="pointer-events-auto hidden lg:block lg:absolute lg:top-3.5 lg:inset-x-3.5 z-30 rounded-2xl ms-glass-dock p-2">
            {commandDockContent}
          </div>

          <div className="absolute inset-0">
            <ViewportVectorMap
              countryCode={countryCode}
              viewport={viewport}
              activeLayer={activeLayer}
              facilities={mapFacilities}
              allFacilities={facilities}
              drivers={mapDrivers}
              driverLabels={driverLabels}
              doctorPins={mapDoctorPins}
              selectedFacilityId={selectedFacilityId}
              selectedDoctorId={selectedDoctorId}
              selectedDriverId={selectedDriverId}
              previewOrigin={previewRoute.origin}
              previewDestination={previewRoute.destination}
              postgisQueryMs={null}
              redisQueryMs={null}
              busy={false}
              edgeToEdge
              disableWheelZoom
              hudTopPaddingPx={76}
              onSelectFacility={(id) => {
                setSelectedDoctorId(null);
                setSelectedDriverId(null);
                setSelectedFacilityId(id);
                const fac = facilities.find((f) => f.id === id);
                if (fac) focusPinOnHomeMap(fac.lat, fac.lng);
              }}
              onSelectDoctor={(id) => {
                setSelectedFacilityId(null);
                setSelectedDriverId(null);
                setSelectedDoctorId(id);
                const pin = doctorPins.find((p) => p.id === id);
                if (pin) focusPinOnHomeMap(pin.lat, pin.lng);
              }}
              onSelectDriver={(id) => {
                setSelectedFacilityId(null);
                setSelectedDoctorId(null);
                setSelectedDriverId(id);
                const drv = liveDrivers.find((d) => d.driverId === id);
                if (drv) focusPinOnHomeMap(drv.lat, drv.lng);
              }}
              onZoom={(factor) => setViewport((box) => zoomViewport(box, factor))}
              onPan={(dLat, dLng) =>
                setViewport((box) => panViewport(box, dLat, dLng))
              }
              onReset={() => {
                if (
                  typeof window !== "undefined" &&
                  window.innerWidth < 1024 &&
                  selectedCityId === "casablanca"
                ) {
                  setViewport(MOBILE_CASABLANCA_VIEWPORT);
                } else {
                  const preset = getCityPresetById(selectedCityId);
                  setViewport(
                    preset ? toViewportBox(preset) : getPresetForCountry(countryCode),
                  );
                }
                clearSelection();
              }}
              onViewportChange={setViewport}
            />
          </div>

          {/* Interactive Photo Pin Preview Card */}
          {selectedEntity ? (
            <div
              data-home-pin-preview="true"
              role="region"
              aria-label="Selected care location preview"
              className={`pointer-events-auto absolute z-30 w-[min(332px,calc(100%-1.5rem))] rounded-2xl border border-slate-200 bg-white/96 p-3.5 shadow-[0_22px_48px_-12px_rgba(11,25,44,0.22)] backdrop-blur-xl ${
                isRtl
                  ? "bottom-3 start-3 sm:bottom-5 sm:start-16"
                  : "bottom-3 end-3 sm:bottom-5 sm:end-16"
              }`}
            >
              {selectedEntity.kind === "FACILITY" ? (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveFacilityPicture(selectedEntity.facility.kind)}
                      alt={selectedEntity.facility.name}
                      className="h-14 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          title={formatOpenStatus(selectedEntity.facility.openStatus, locale)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700"
                        >
                          <span className="h-2 w-2 rounded-full bg-[#0F9D88]" aria-hidden="true" />
                          <span>{formatFacilityKind(selectedEntity.facility.kind, locale)}</span>
                        </span>
                        <button
                          type="button"
                          aria-label={copy.closePreviewAria}
                          onClick={clearSelection}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-bold text-[#0B192C]">
                        {selectedEntity.facility.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {selectedEntity.facility.address}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={withCountry(
                        selectedEntity.facility.kind === "PHARMACY"
                          ? "/pharmacy"
                          : selectedEntity.facility.kind === "DIAGNOSTIC_LAB"
                            ? "/profiles?category=DIAGNOSTIC_LAB"
                            : "/booking",
                      )}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#0066CC] px-3 text-xs font-semibold text-white hover:bg-[#0052A3]"
                    >
                      <span>
                        {selectedEntity.facility.kind === "PHARMACY"
                          ? copy.openPharmacy
                          : selectedEntity.facility.kind === "DIAGNOSTIC_LAB"
                            ? copy.viewLab
                            : copy.bookVisit}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 rtl:scale-x-[-1]" aria-hidden="true" />
                    </Link>
                    <Link
                      href={withCountry(
                        `/map?facilityId=${encodeURIComponent(selectedEntity.facility.id)}&layer=${encodeURIComponent(selectedEntity.facility.kind)}`,
                      )}
                      aria-label={copy.openFullMap}
                      title={copy.openFullMap}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B192C] hover:border-[#0066CC] hover:text-[#0066CC]"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.openFullMap}</span>
                    </Link>
                  </div>
                </div>
              ) : selectedEntity.kind === "DOCTOR" ? (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveDefaultAvatar(selectedEntity.doctor.role)}
                      alt={selectedEntity.doctor.fullName}
                      className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0066CC]">
                          <span className="h-2 w-2 rounded-full bg-[#0066CC]" aria-hidden="true" />
                          <span>
                            {formatSpecialtyLabel(selectedEntity.doctor.specialty, locale)}
                          </span>
                        </span>
                        <button
                          type="button"
                          aria-label={copy.closePreviewAria}
                          onClick={clearSelection}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-bold text-[#0B192C]">
                        {selectedEntity.doctor.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {selectedEntity.doctor.facilityName ?? formatRoleLabel(selectedEntity.doctor.role, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={withCountry(
                        `/booking?specialty=${encodeURIComponent(selectedEntity.doctor.specialty)}`,
                      )}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#0066CC] px-3 text-xs font-semibold text-white hover:bg-[#0052A3]"
                    >
                      <span>{copy.bookVisit}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 rtl:scale-x-[-1]" aria-hidden="true" />
                    </Link>
                    <Link
                      href={withCountry("/map?layer=DOCTOR")}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B192C] hover:border-[#0066CC] hover:text-[#0066CC]"
                    >
                      <span>{copy.openFullMap}</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveVehiclePicture(selectedEntity.vehicleType)}
                      alt={selectedEntity.vehicleLabel}
                      className="h-14 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                          <span className="h-2 w-2 rounded-full bg-[#0F9D88]" aria-hidden="true" />
                          <span>{formatDriverStatus(selectedEntity.status, locale)}</span>
                        </span>
                        <button
                          type="button"
                          aria-label={copy.closePreviewAria}
                          onClick={clearSelection}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-bold text-[#0B192C]">
                        {selectedEntity.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {selectedEntity.vehicleLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={withCountry("/map?fastBook=1")}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-bold text-white hover:bg-[#B91C1C]"
                    >
                      <Ambulance className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.fastBookHere}</span>
                    </Link>
                    <Link
                      href={withCountry("/map?layer=DRIVER")}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B192C] hover:border-[#0066CC] hover:text-[#0066CC]"
                    >
                      <span>{copy.openFullMap}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* Zone 2: 4-Tile Photographic Bento Grid (zero descriptions, zero badge walls) */}
      <section
        aria-label="Care portals"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        {copy.tiles.map((tile) => (
          <Link
            key={tile.href}
            href={withCountry(tile.href)}
            className="group relative h-36 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0B192C] shadow-[0_10px_28px_-14px_rgba(11,25,44,0.22)] sm:h-44"
          >
            <img
              src={tile.image}
              alt={tile.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B192C]/85 via-[#0B192C]/25 to-transparent"
            />
            <span className="absolute top-3 start-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/40 bg-white/90 p-1.5 shadow-sm backdrop-blur-md">
              <img
                src={tile.iconArt}
                alt=""
                className="h-7 w-7 object-contain"
              />
            </span>
            <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2 text-white">
              <span className="font-editorial truncate text-sm font-bold tracking-tight sm:text-base">
                {tile.title}
              </span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
            </div>
          </Link>
        ))}
      </section>

      {/* Zone 3: Strictly Separated MediSync Pro Strip */}
      <Link
        href="/pro"
        className="group flex items-center justify-between gap-4 rounded-2xl bg-[#0B192C] px-4 py-3.5 text-white shadow-[0_16px_38px_-16px_rgba(11,25,44,0.45)] transition-colors hover:bg-[#132946] sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex -space-x-2.5 rtl:space-x-reverse">
            {PRO_AVATARS.map((src) => (
              <img
                key={src}
                src={src}
                alt=""
                className="h-9 w-9 rounded-full border-2 border-[#0B192C] object-cover"
              />
            ))}
          </div>
          <span className="font-editorial truncate text-sm font-bold tracking-tight sm:text-base">
            {copy.proTitle}
          </span>
        </div>

        <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#0B192C] transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
          <Stethoscope className="h-3.5 w-3.5 text-[#0066CC]" aria-hidden="true" />
          <span>{copy.proCta}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </span>
      </Link>
    </div>
  );
}
