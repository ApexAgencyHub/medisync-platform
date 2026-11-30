import type { LocaleCode, PharmacyOrderStatus } from "@medisync/contracts";

export interface CareDashboardCopy {
  tabOverview: string;
  tabActivity: string;
  tabRecords: string;
  tabSafety: string;
  viewsAria: string;
  refreshAria: string;
  refreshLabel: string;
  kpiNextVisit: string;
  kpiNoVisit: string;
  kpiBookNow: string;
  kpiActiveRx: string;
  kpiRxReadySuffix: string;
  kpiRxNone: string;
  kpiOrdersLabs: string;
  kpiActiveOrdersSuffix: string;
  kpiPendingLabsSuffix: string;
  kpiAllClear: string;
  kpiMedicalId: string;
  kpiBloodLabel: string;
  kpiAllergiesSuffix: string;
  kpiNoAllergies: string;
  kpiSetUpId: string;
  liveBannerDispatchTitle: string;
  liveBannerCourierTitle: string;
  trackOnMapCta: string;
  nextUpHeading: string;
  viewAllCta: string;
  noUpcomingTitle: string;
  noUpcomingBody: string;
  bookSpecialistCta: string;
  activeRxHeading: string;
  redeemAtPharmacyCta: string;
  recentOrdersHeading: string;
  openPharmacyCta: string;
  guestUnlockTitle: string;
  guestUnlockBody: string;
  guestUnlockCta: string;
  guestPrivacyTag: string;
  guestFeatureRx: string;
  guestFeatureLabs: string;
  guestFeatureSafety: string;
  quickActionsHeading: string;
  quickBookTitle: string;
  quickBookSub: string;
  quickPharmacyTitle: string;
  quickPharmacySub: string;
  quickMapTitle: string;
  quickMapSub: string;
  quickDirectoryTitle: string;
  quickDirectorySub: string;
  emergencyCardTitle: string;
  emergencyBloodType: string;
  emergencyAllergies: string;
  emergencyNoAllergies: string;
  emergencyContact: string;
  emergencyNotSet: string;
  emergencyInsurance: string;
  editMedicalIdCta: string;
  guestEmergencyTitle: string;
  guestEmergencyBody: string;
  callEmergencyPrefix: string;
  requestAmbulanceCta: string;
  savedTeamHeading: string;
  savedTeamEmpty: string;
  savedTeamEmptyHint: string;
  browseDoctorsCta: string;
  timelineHeading: string;
  timelineSub: string;
  filterAll: string;
  filterVisits: string;
  filterPharmacy: string;
  filterAmbulance: string;
  searchTimelinePlaceholder: string;
  timelineEmpty: string;
  addToCalendar: string;
  viewMap: string;
  rescheduleCta: string;
  cancelVisitCta: string;
  cancellingLabel: string;
  visitCancelledToast: string;
  visitCancelErrorPrefix: string;
  orderReceiptPrefix: string;
  orderPickupLabel: string;
  orderCourierLabel: string;
  trackCourierCta: string;
  reorderCta: string;
  itemsWord: string;
  itemWord: string;
  medicalTransportTitle: string;
  openLiveMapCta: string;
  safetySignInTitle: string;
  safetySignInBody: string;
  recordsFilterAll: string;
  recordsFilterRx: string;
  recordsFilterLabs: string;
  recordsFilterNotes: string;
  recordsFilterScans: string;
  orderStatusLabels: Record<
    PharmacyOrderStatus,
    { label: string; tone: "amber" | "teal" | "slate" | "emerald" | "red" }
  >;
}

const CARE_DASHBOARD_COPY: Record<LocaleCode, CareDashboardCopy> = {
  en: {
    tabOverview: "Overview",
    tabActivity: "Visits & Orders",
    tabRecords: "Records",
    tabSafety: "Medical ID",
    viewsAria: "My Care sections",
    refreshAria: "Refresh my care data",
    refreshLabel: "Refresh",
    kpiNextVisit: "Next Visit",
    kpiNoVisit: "No upcoming visit",
    kpiBookNow: "Book appointment",
    kpiActiveRx: "Active QR Scripts",
    kpiRxReadySuffix: "ready at pharmacy",
    kpiRxNone: "No active scripts",
    kpiOrdersLabs: "Pharmacy & Labs",
    kpiActiveOrdersSuffix: "orders",
    kpiPendingLabsSuffix: "lab panels",
    kpiAllClear: "No pending items",
    kpiMedicalId: "Emergency ID",
    kpiBloodLabel: "Blood",
    kpiAllergiesSuffix: "allergies",
    kpiNoAllergies: "No allergies listed",
    kpiSetUpId: "Sign in to set up",
    liveBannerDispatchTitle: "Active medical transport request",
    liveBannerCourierTitle: "Pharmacy courier en route",
    trackOnMapCta: "Track live",
    nextUpHeading: "Upcoming Visit",
    viewAllCta: "View all",
    noUpcomingTitle: "No upcoming appointments scheduled",
    noUpcomingBody:
      "Book a verified clinic visit, video consultation, or home nursing session anytime.",
    bookSpecialistCta: "Book a Visit",
    activeRxHeading: "Ready QR Prescriptions",
    redeemAtPharmacyCta: "Open Pharmacy",
    recentOrdersHeading: "Recent Pharmacy Orders",
    openPharmacyCta: "Browse Pharmacy",
    guestUnlockTitle: "Your personal health file, in one calm space",
    guestUnlockBody:
      "Sign in to access your upcoming clinic & video visits, doctor-signed QR prescriptions, lab reports, pharmacy orders, and emergency medical ID.",
    guestUnlockCta: "Sign In or Create Account",
    guestPrivacyTag: "Protected under CNDP Law 09-08",
    guestFeatureRx: "Scannable QR prescriptions",
    guestFeatureLabs: "Lab panels & visit notes",
    guestFeatureSafety: "Blood type, allergies & mutuelle",
    quickActionsHeading: "Quick Care Actions",
    quickBookTitle: "Book a Doctor or Nurse",
    quickBookSub: "Clinic visits, video calls & home nursing",
    quickPharmacyTitle: "24/7 Pharmacy",
    quickPharmacySub: "OTC essentials, parapharmacy & QR Rx",
    quickMapTitle: "Live Emergency Map",
    quickMapSub: "Nearby clinics, duty pharmacies & 141",
    quickDirectoryTitle: "Care Directory",
    quickDirectorySub: "Browse verified practitioners & facilities",
    emergencyCardTitle: "Emergency Medical ID",
    emergencyBloodType: "Blood Type",
    emergencyAllergies: "Allergies",
    emergencyNoAllergies: "None recorded",
    emergencyContact: "Emergency Contact",
    emergencyNotSet: "Not set yet",
    emergencyInsurance: "Insurance / Mutuelle",
    editMedicalIdCta: "Manage Medical ID & Insurance",
    guestEmergencyTitle: "Urgent Medical Assistance",
    guestEmergencyBody:
      "Need immediate help? Call the national emergency line or trigger 1-Tap Ambulance Dispatch on the live map.",
    callEmergencyPrefix: "Call",
    requestAmbulanceCta: "1-Tap Ambulance Map",
    savedTeamHeading: "Saved Care Team",
    savedTeamEmpty: "No saved doctors or places yet",
    savedTeamEmptyHint:
      "Tap Save on any doctor, clinic, or pharmacy card across Booking or Live Map to pin them here.",
    browseDoctorsCta: "Browse Doctors",
    timelineHeading: "Visits, Pharmacy Orders & Transport",
    timelineSub: "Manage upcoming bookings, export calendar invites, and track orders.",
    filterAll: "All",
    filterVisits: "Visits",
    filterPharmacy: "Pharmacy",
    filterAmbulance: "Transport",
    searchTimelinePlaceholder: "Filter by doctor, pharmacy, receipt...",
    timelineEmpty: "No activity matches your current filter.",
    addToCalendar: "Calendar (.ics)",
    viewMap: "Map",
    rescheduleCta: "Reschedule",
    cancelVisitCta: "Cancel Visit",
    cancellingLabel: "Cancelling...",
    visitCancelledToast: "Appointment cancelled and slot released.",
    visitCancelErrorPrefix: "Could not cancel appointment:",
    orderReceiptPrefix: "Receipt",
    orderPickupLabel: "Counter Pickup",
    orderCourierLabel: "Medical Courier",
    trackCourierCta: "Track Courier",
    reorderCta: "Order Again",
    itemsWord: "items",
    itemWord: "item",
    medicalTransportTitle: "Medical Transport",
    openLiveMapCta: "Open Live Map",
    safetySignInTitle: "Sign in to manage your Medical ID & Insurance",
    safetySignInBody:
      "Keep your blood type, critical allergies, emergency contact, and CNSS / CNOPS / Mutuelle policy ready for consultations and emergency care.",
    recordsFilterAll: "All",
    recordsFilterRx: "Prescriptions",
    recordsFilterLabs: "Lab Results",
    recordsFilterNotes: "Visit Notes",
    recordsFilterScans: "Scans & Files",
    orderStatusLabels: {
      PENDING_PAYMENT: { label: "Awaiting Payment", tone: "amber" },
      PAID: { label: "Confirmed", tone: "teal" },
      PREPARING: { label: "Preparing", tone: "amber" },
      OUT_FOR_DELIVERY: { label: "En Route", tone: "teal" },
      DELIVERED: { label: "Delivered", tone: "emerald" },
      CANCELLED: { label: "Cancelled", tone: "red" },
    },
  },
  fr: {
    tabOverview: "Aperçu",
    tabActivity: "Visites & Commandes",
    tabRecords: "Dossier",
    tabSafety: "Fiche Médicale",
    viewsAria: "Sections Mon Espace Santé",
    refreshAria: "Actualiser mon espace santé",
    refreshLabel: "Actualiser",
    kpiNextVisit: "Prochain RDV",
    kpiNoVisit: "Aucun RDV prévu",
    kpiBookNow: "Prendre RDV",
    kpiActiveRx: "Ordonnances QR",
    kpiRxReadySuffix: "prêtes en pharmacie",
    kpiRxNone: "Aucune ordonnance active",
    kpiOrdersLabs: "Pharmacie & Labo",
    kpiActiveOrdersSuffix: "commandes",
    kpiPendingLabsSuffix: "bilans",
    kpiAllClear: "Tout est à jour",
    kpiMedicalId: "Fiche d'Urgence",
    kpiBloodLabel: "Groupe",
    kpiAllergiesSuffix: "allergies",
    kpiNoAllergies: "Aucune allergie",
    kpiSetUpId: "Connexion requise",
    liveBannerDispatchTitle: "Demande d'ambulance active",
    liveBannerCourierTitle: "Coursier pharmacie en route",
    trackOnMapCta: "Suivre en direct",
    nextUpHeading: "Prochaine Consultation",
    viewAllCta: "Tout voir",
    noUpcomingTitle: "Aucun rendez-vous programmé",
    noUpcomingBody:
      "Réservez un médecin au cabinet, une téléconsultation vidéo ou un infirmier à domicile.",
    bookSpecialistCta: "Prendre un RDV",
    activeRxHeading: "Ordonnances QR Prêtes",
    redeemAtPharmacyCta: "Ouvrir la Pharmacie",
    recentOrdersHeading: "Commandes Pharmacie Récentes",
    openPharmacyCta: "Voir la Pharmacie",
    guestUnlockTitle: "Votre dossier santé personnel, clair et sécurisé",
    guestUnlockBody:
      "Connectez-vous pour retrouver vos consultations, ordonnances QR signées, résultats d'analyses, commandes pharmacie et fiche médicale d'urgence.",
    guestUnlockCta: "Se connecter ou créer un compte",
    guestPrivacyTag: "Protégé par la Loi CNDP 09-08",
    guestFeatureRx: "Ordonnances QR vérifiées",
    guestFeatureLabs: "Analyses et comptes-rendus",
    guestFeatureSafety: "Groupe sanguin, allergies & mutuelle",
    quickActionsHeading: "Accès Rapides",
    quickBookTitle: "Consulter un Médecin",
    quickBookSub: "Cabinet, appel vidéo et soins à domicile",
    quickPharmacyTitle: "Pharmacie 24/7",
    quickPharmacySub: "Parapharmacie, OTC et retrait QR",
    quickMapTitle: "Carte & Urgences",
    quickMapSub: "Cliniques ouvertes, garde et 141",
    quickDirectoryTitle: "Annuaire Soins",
    quickDirectorySub: "Praticiens et établissements vérifiés",
    emergencyCardTitle: "Fiche Médicale d'Urgence",
    emergencyBloodType: "Groupe Sanguin",
    emergencyAllergies: "Allergies",
    emergencyNoAllergies: "Aucune renseignée",
    emergencyContact: "Contact d'Urgence",
    emergencyNotSet: "Non renseigné",
    emergencyInsurance: "Assurance / Mutuelle",
    editMedicalIdCta: "Gérer Fiche & Mutuelle",
    guestEmergencyTitle: "Assistance Médicale d'Urgence",
    guestEmergencyBody:
      "Besoin d'aide immédiate ? Appelez les secours ou lancez une demande d'ambulance en direct.",
    callEmergencyPrefix: "Appeler le",
    requestAmbulanceCta: "Ambulance en Direct",
    savedTeamHeading: "Équipe Enregistrée",
    savedTeamEmpty: "Aucun praticien ou lieu enregistré",
    savedTeamEmptyHint:
      "Appuyez sur Enregistrer sur un médecin, une clinique ou une pharmacie pour le retrouver ici.",
    browseDoctorsCta: "Voir les Médecins",
    timelineHeading: "Consultations, Pharmacie & Transport",
    timelineSub: "Gérez vos rendez-vous, exports calendrier et commandes en cours.",
    filterAll: "Tout",
    filterVisits: "Visites",
    filterPharmacy: "Pharmacie",
    filterAmbulance: "Transport",
    searchTimelinePlaceholder: "Filtrer par médecin, pharmacie, reçu...",
    timelineEmpty: "Aucune activité ne correspond à ce filtre.",
    addToCalendar: "Calendrier (.ics)",
    viewMap: "Carte",
    rescheduleCta: "Déplacer",
    cancelVisitCta: "Annuler",
    cancellingLabel: "Annulation...",
    visitCancelledToast: "Rendez-vous annulé et créneau libéré.",
    visitCancelErrorPrefix: "Annulation impossible :",
    orderReceiptPrefix: "Reçu",
    orderPickupLabel: "Retrait Comptoir",
    orderCourierLabel: "Coursier Médical",
    trackCourierCta: "Suivre Coursier",
    reorderCta: "Commander à nouveau",
    itemsWord: "articles",
    itemWord: "article",
    medicalTransportTitle: "Transport Médical",
    openLiveMapCta: "Ouvrir la Carte",
    safetySignInTitle: "Connectez-vous pour gérer votre Fiche Médicale",
    safetySignInBody:
      "Gardez votre groupe sanguin, vos allergies, votre contact d'urgence et votre mutuelle CNSS / CNOPS à portée de main.",
    recordsFilterAll: "Tout",
    recordsFilterRx: "Ordonnances",
    recordsFilterLabs: "Analyses",
    recordsFilterNotes: "Comptes-rendus",
    recordsFilterScans: "Documents",
    orderStatusLabels: {
      PENDING_PAYMENT: { label: "Paiement en attente", tone: "amber" },
      PAID: { label: "Confirmée", tone: "teal" },
      PREPARING: { label: "En préparation", tone: "amber" },
      OUT_FOR_DELIVERY: { label: "En route", tone: "teal" },
      DELIVERED: { label: "Livrée", tone: "emerald" },
      CANCELLED: { label: "Annulée", tone: "red" },
    },
  },
  ar: {
    tabOverview: "نظرة عامة",
    tabActivity: "المواعيد والطلبات",
    tabRecords: "الملف الطبي",
    tabSafety: "بطاقة الطوارئ",
    viewsAria: "أقسام رعايتي الصحية",
    refreshAria: "تحديث بيانات رعايتي",
    refreshLabel: "تحديث",
    kpiNextVisit: "الموعد القادم",
    kpiNoVisit: "لا يوجد موعد قادم",
    kpiBookNow: "احجز موعداً",
    kpiActiveRx: "وصفات QR نشطة",
    kpiRxReadySuffix: "جاهزة بالصيدلية",
    kpiRxNone: "لا توجد وصفات نشطة",
    kpiOrdersLabs: "الصيدلية والتحاليل",
    kpiActiveOrdersSuffix: "طلبات",
    kpiPendingLabsSuffix: "تحاليل",
    kpiAllClear: "لا توجد عناصر معلّقة",
    kpiMedicalId: "بطاقة الطوارئ",
    kpiBloodLabel: "الفصيلة",
    kpiAllergiesSuffix: "حساسية",
    kpiNoAllergies: "لا توجد حساسية مسجلة",
    kpiSetUpId: "سجّل الدخول للإعداد",
    liveBannerDispatchTitle: "طلب إسعاف نشط حالياً",
    liveBannerCourierTitle: "طلب الصيدلية في الطريق إليك",
    trackOnMapCta: "تتبّع مباشر",
    nextUpHeading: "الاستشارة القادمة",
    viewAllCta: "عرض الكل",
    noUpcomingTitle: "لا توجد مواعيد قادمة محجوزة",
    noUpcomingBody:
      "احجز موعداً بالعيادة، استشارة فيديو مباشرة، أو زيارة ممرض للبيت بسهولة.",
    bookSpecialistCta: "احجز موعداً",
    activeRxHeading: "وصفات QR الجاهزة",
    redeemAtPharmacyCta: "افتح الصيدلية",
    recentOrdersHeading: "آخر طلبات الصيدلية",
    openPharmacyCta: "تصفّح الصيدلية",
    guestUnlockTitle: "ملفك الصحي الشخصي في مكان واحد آمن",
    guestUnlockBody:
      "سجّل الدخول لمتابعة مواعيدك، وصفاتك الطبية برمز QR، نتائج التحاليل، طلبات الصيدلية، وبطاقة الطوارئ الطبية.",
    guestUnlockCta: "تسجيل الدخول أو إنشاء حساب",
    guestPrivacyTag: "محمي وفق قانون CNDP 09-08",
    guestFeatureRx: "وصفات QR موثّقة",
    guestFeatureLabs: "التحاليل وملاحظات الأطباء",
    guestFeatureSafety: "فصيلة الدم والحساسية والتغطية",
    quickActionsHeading: "إجراءات سريعة",
    quickBookTitle: "حجز طبيب أو ممرض",
    quickBookSub: "بالعيادة، مكالمة فيديو أو زيارة منزلية",
    quickPharmacyTitle: "صيدلية 24/7",
    quickPharmacySub: "منتجات العناية وصرف وصفات QR",
    quickMapTitle: "خريطة الطوارئ المباشرة",
    quickMapSub: "العيادات القريبة وصيدليات الحراسة و141",
    quickDirectoryTitle: "دليل الأطباء والمراكز",
    quickDirectorySub: "تصفّح الأطباء والمصحات المعتمدة",
    emergencyCardTitle: "بطاقة الطوارئ الطبية",
    emergencyBloodType: "فصيلة الدم",
    emergencyAllergies: "الحساسية",
    emergencyNoAllergies: "لا توجد حساسية مسجلة",
    emergencyContact: "جهة اتصال للطوارئ",
    emergencyNotSet: "غير محددة بعد",
    emergencyInsurance: "التأمين / التعاضدية",
    editMedicalIdCta: "تعديل البطاقة والتأمين",
    guestEmergencyTitle: "مساعدة طبية استعجالية",
    guestEmergencyBody:
      "تحتاج مساعدة عاجلة؟ اتصل بخط الإسعاف الوطني أو اطلب سيارة إسعاف مباشرة عبر الخريطة.",
    callEmergencyPrefix: "اتصل بـ",
    requestAmbulanceCta: "طلب إسعاف مباشر",
    savedTeamHeading: "فريقي الطبي المحفوظ",
    savedTeamEmpty: "لا يوجد أطباء أو مراكز محفوظة بعد",
    savedTeamEmptyHint:
      "اضغط على حفظ في أي بطاقة طبيب أو عيادة أو صيدلية لتجدها هنا بسرعة.",
    browseDoctorsCta: "تصفّح الأطباء",
    timelineHeading: "المواعيد، طلبات الصيدلية والنقل الطبي",
    timelineSub: "أدر حجوزاتك القادمة، أضفها للتقويم وتابع طلباتك.",
    filterAll: "الكل",
    filterVisits: "المواعيد",
    filterPharmacy: "الصيدلية",
    filterAmbulance: "الإسعاف",
    searchTimelinePlaceholder: "بحث بالطبيب، الصيدلية أو رقم الوصل...",
    timelineEmpty: "لا يوجد نشاط مطابق لهذا الفلتر.",
    addToCalendar: "التقويم (.ics)",
    viewMap: "الخريطة",
    rescheduleCta: "تغيير الموعد",
    cancelVisitCta: "إلغاء الموعد",
    cancellingLabel: "جاري الإلغاء...",
    visitCancelledToast: "تم إلغاء الموعد وتحرير التوقيت.",
    visitCancelErrorPrefix: "تعذر إلغاء الموعد:",
    orderReceiptPrefix: "وصل",
    orderPickupLabel: "استلام بالصيدلية",
    orderCourierLabel: "توصيل طبي",
    trackCourierCta: "تتبّع التوصيل",
    reorderCta: "اطلب مجدداً",
    itemsWord: "منتجات",
    itemWord: "منتج",
    medicalTransportTitle: "نقل طبي استعجالي",
    openLiveMapCta: "فتح الخريطة المباشرة",
    safetySignInTitle: "سجّل الدخول لإدارة بطاقة الطوارئ والتأمين",
    safetySignInBody:
      "احتفظ بفصيلة دمك، الحساسية، جهة اتصال الطوارئ، وتغطية CNSS / CNOPS جاهزة لكل استشارة أو حالة طارئة.",
    recordsFilterAll: "الكل",
    recordsFilterRx: "الوصفات",
    recordsFilterLabs: "التحاليل",
    recordsFilterNotes: "الملاحظات",
    recordsFilterScans: "الملفات",
    orderStatusLabels: {
      PENDING_PAYMENT: { label: "في انتظار الدفع", tone: "amber" },
      PAID: { label: "مؤكّد", tone: "teal" },
      PREPARING: { label: "قيد التجهيز", tone: "amber" },
      OUT_FOR_DELIVERY: { label: "في الطريق", tone: "teal" },
      DELIVERED: { label: "تم التسليم", tone: "emerald" },
      CANCELLED: { label: "ملغى", tone: "red" },
    },
  },
};

export function getCareDashboardCopy(locale: LocaleCode): CareDashboardCopy {
  return CARE_DASHBOARD_COPY[locale] ?? CARE_DASHBOARD_COPY.en;
}
