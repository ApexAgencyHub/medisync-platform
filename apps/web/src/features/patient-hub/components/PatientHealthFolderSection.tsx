"use client";

import { useState } from "react";
import type {
  AuthResponse,
  ClinicalMediaObjectSummary,
  LabOrderSummary,
  LocaleCode,
  PrescriptionSummary,
  VisitNoteSummary,
} from "@medisync/contracts";
import { FileText, FlaskConical, Lock, QrCode, Stethoscope } from "lucide-react";
import { formatClinicalFileType } from "@/shared/i18n/human-labels";
import { useImageLightbox } from "@/shared/ui/ImageLightboxProvider";
import { QrPrescriptionCard } from "@/shared/ui/QrPrescriptionCard";
import { UiBadge, UiButton, UiLinkButton } from "@/shared/ui/primitives";
import { getCareDashboardCopy } from "../care-dashboard-copy";
import { formatPlainLabStatus, type PatientUiCopy } from "../patient-copy";

type RecordsFilter = "ALL" | "RX" | "LABS" | "NOTES" | "SCANS";

interface PatientHealthFolderSectionProps {
  copy: PatientUiCopy;
  locale: LocaleCode;
  session: AuthResponse | null;
  apiOnline: boolean;
  loading: boolean;
  prescriptions: readonly PrescriptionSummary[];
  mediaFiles: readonly ClinicalMediaObjectSummary[];
  visitNotes: readonly VisitNoteSummary[];
  labOrders: readonly LabOrderSummary[];
}

/** Private Health Records tab with sub-filters for QR Prescriptions, Lab Results, Visit Notes & Clinical Scans. */
export function PatientHealthFolderSection({
  copy,
  locale,
  session,
  apiOnline,
  loading,
  prescriptions,
  mediaFiles,
  visitNotes,
  labOrders,
}: PatientHealthFolderSectionProps) {
  const { openImage } = useImageLightbox();
  const dashCopy = getCareDashboardCopy(locale);
  const [filter, setFilter] = useState<RecordsFilter>("ALL");

  const showRx = filter === "ALL" || filter === "RX";
  const showLabs = filter === "ALL" || filter === "LABS";
  const showNotes = filter === "ALL" || filter === "NOTES";
  const showScans = filter === "ALL" || filter === "SCANS";

  return (
    <section
      id="patient-folder"
      className="space-y-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_-8px_rgba(11,25,44,0.06)] ring-1 ring-slate-900/[0.06] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAFBFD] text-[#0B192C] ring-1 ring-slate-200/85">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-[-0.01em] text-[#0B192C]">
              {copy.healthFolderTitle}
            </h2>
            <p className="text-xs text-slate-500">{copy.healthFolderSubtitle}</p>
          </div>
        </div>

        {session ? (
          <div className="atlas-no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-900/[0.05]">
            {(
              [
                {
                  id: "ALL" as const,
                  label: dashCopy.recordsFilterAll,
                },
                {
                  id: "RX" as const,
                  label: `${dashCopy.recordsFilterRx} (${prescriptions.length})`,
                },
                {
                  id: "LABS" as const,
                  label: `${dashCopy.recordsFilterLabs} (${labOrders.length})`,
                },
                {
                  id: "NOTES" as const,
                  label: `${dashCopy.recordsFilterNotes} (${visitNotes.length})`,
                },
                {
                  id: "SCANS" as const,
                  label: `${dashCopy.recordsFilterScans} (${mediaFiles.length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition ${
                  filter === opt.id
                    ? "bg-[#0B192C] text-white shadow-2xs"
                    : "text-slate-600 hover:text-[#0B192C]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <UiBadge tone="slate">{copy.lockedBadge}</UiBadge>
        )}
      </div>

      {!session ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#FAFBFD] p-5">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B192C] text-white">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#0B192C]">
                  {copy.lockedHeading}
                </p>
                <p className="max-w-2xl text-xs leading-relaxed text-slate-600">
                  {copy.lockedDescription}
                </p>
              </div>
            </div>

            <UiLinkButton href="/portal" size="sm" pill className="shrink-0 px-4">
              {copy.lockedUnlockCta}
            </UiLinkButton>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {copy.lockedPreviews.map((preview) => (
              <div
                key={preview.title}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-900/[0.05]"
              >
                <img
                  src={preview.imageSrc}
                  alt={preview.imageAlt}
                  className="h-11 w-11 shrink-0 rounded-xl bg-[#FAFBFD] object-contain p-1 ring-1 ring-slate-200/70"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-[#0B192C]">
                    {preview.title}
                  </p>
                  <p className="text-[11px] leading-snug text-slate-500">
                    {preview.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : !apiOnline ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-medium text-amber-950">
          {copy.apiOfflineText}
        </p>
      ) : loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl bg-[#FAFBFD] ring-1 ring-slate-900/[0.05]"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {showRx || showScans ? (
            <div className="space-y-4">
              {showRx ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {copy.rxHeading} ({prescriptions.length})
                      </span>
                    </h3>
                  </div>

                  {prescriptions.length === 0 ? (
                    <p className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 text-xs text-slate-500">
                      {copy.rxEmpty}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {prescriptions.map((rx) => (
                        <QrPrescriptionCard key={rx.id} prescription={rx} />
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {showScans ? (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {copy.scansHeading} ({mediaFiles.length})
                    </span>
                  </h3>
                  {mediaFiles.length === 0 ? (
                    <p className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 text-xs text-slate-500">
                      {copy.scansEmpty}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {mediaFiles.map((file) => (
                        <li
                          key={file.id}
                          className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#0B192C]">
                              <bdi dir="auto">{file.fileName}</bdi>
                            </p>
                            <p className="text-slate-500">
                              {formatClinicalFileType(file.mimeType, locale)} ·{" "}
                              <span dir="ltr" className="font-mono-tabular">
                                {file.createdAtIso.slice(0, 10)}
                              </span>
                            </p>
                          </div>
                          {file.downloadUrl &&
                          file.mimeType.startsWith("image/") ? (
                            <UiButton
                              size="sm"
                              variant="outline"
                              pill
                              onClick={() =>
                                openImage({
                                  src: file.downloadUrl!,
                                  downloadUrl: file.downloadUrl,
                                  mimeType: file.mimeType,
                                  alt: file.fileName,
                                  title: file.fileName,
                                  subtitle: formatClinicalFileType(
                                    file.mimeType,
                                    locale,
                                  ),
                                })
                              }
                            >
                              {copy.inspectPhotoLabel}
                            </UiButton>
                          ) : file.downloadUrl ? (
                            <a
                              href={file.downloadUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center rounded-full border border-slate-200/85 bg-white px-3 text-xs font-semibold text-[#0B192C] transition hover:border-slate-300"
                            >
                              {copy.openDocumentLabel}
                            </a>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {showNotes || showLabs ? (
            <div className="space-y-4">
              {showLabs ? (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {copy.labsHeading} ({labOrders.length})
                    </span>
                  </h3>
                  {labOrders.length === 0 ? (
                    <p className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 text-xs text-slate-500">
                      {copy.labsEmpty}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {labOrders.map((lab) => (
                        <li
                          key={lab.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <FlaskConical
                              className="h-4 w-4 shrink-0 text-[#0B192C]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#0B192C]">
                                <bdi dir="auto">{lab.panelName}</bdi>
                              </p>
                              <p className="truncate text-slate-500">
                                <span dir="ltr" className="font-mono-tabular">
                                  {lab.createdAtIso.slice(0, 10)}
                                </span>
                              </p>
                            </div>
                          </div>
                          <UiBadge
                            tone={
                              lab.status === "COMPLETED"
                                ? "emerald"
                                : "teal"
                            }
                          >
                            {formatPlainLabStatus(lab.status, locale)}
                          </UiBadge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              {showNotes ? (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {copy.notesHeading} ({visitNotes.length})
                    </span>
                  </h3>
                  {visitNotes.length === 0 ? (
                    <p className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 text-xs text-slate-500">
                      {copy.notesEmpty}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {visitNotes.map((note) => (
                        <li
                          key={note.id}
                          className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0B192C]">
                              <bdi dir="auto">{note.doctorName}</bdi>{" "}
                              {note.icd10Codes.length > 0 ? (
                                <span
                                  dir="ltr"
                                  className="font-mono-tabular font-normal text-slate-500"
                                >
                                  ({note.icd10Codes.join(", ")})
                                </span>
                              ) : null}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono-tabular text-[11px] text-slate-400"
                            >
                              {note.createdAtIso.slice(0, 10)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-slate-700">
                            <strong className="font-semibold text-[#0B192C]">
                              {copy.noteFoundLabel}
                            </strong>{" "}
                            <bdi dir="auto">{note.assessment}</bdi>
                          </p>
                          <p className="mt-1 text-slate-600">
                            <strong className="font-semibold text-[#0B192C]">
                              {copy.noteNextStepsLabel}
                            </strong>{" "}
                            <bdi dir="auto">{note.plan}</bdi>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
