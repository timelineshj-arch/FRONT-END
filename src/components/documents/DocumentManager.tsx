"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Edit,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  DocumentCategory,
  DocumentEntityType,
  DocumentRecord,
} from "@/types/system";
import { documentService } from "@/services/document.service";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";

const ALLOWED_EXTENSIONS = new Set(["png", "jpg", "jpeg", "pdf", "doc", "docx"]);

export function mergeSavedDocument(
  documents: DocumentRecord[],
  saved: DocumentRecord
): DocumentRecord[] {
  if (saved.category === "OTHER") {
    const exists = documents.some((d) => d.id === saved.id);
    return exists
      ? documents.map((d) => (d.id === saved.id ? saved : d))
      : [saved, ...documents];
  }
  return [saved, ...documents.filter((d) => d.category !== saved.category)];
}

export function removeDocumentFromList(
  documents: DocumentRecord[],
  docId: string
): DocumentRecord[] {
  return documents.filter((d) => d.id !== docId);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  TRADE_LICENCE: "Trade Licence",
  E_CHANNEL: "E-Channel",
  ESTABLISHMENT_CARD: "Establishment Card",
  TENANCY: "Tenancy",
  EMIRATES_ID_COPY: "Emirates ID Copy",
  PASSPORT_COPY: "Passport Copy",
  LABOUR_CARD: "Labour Card",
  EMIRATES_ID: "Emirates ID",
  PASSPORT: "Passport",
  RESIDENCY: "Residency",
  PHOTO: "Photo",
  CONTRACT: "Contract",
  OTHER: "Other Document",
};

const NO_DATE_CATEGORIES = new Set<DocumentCategory>(["PHOTO", "CONTRACT"]);

interface DocumentUploadModalProps {
  open: boolean;
  entityType: DocumentEntityType;
  companyId?: string;
  employeeId?: string;
  companyOwnerId?: string;
  categories: DocumentCategory[];
  defaultCategory?: DocumentCategory;
  replacingDocument?: DocumentRecord | null;
  onClose: () => void;
  onUploaded: (doc: DocumentRecord) => void;
}

export function DocumentUploadModal(props: DocumentUploadModalProps) {
  if (!props.open) return null;

  const modalKey = props.replacingDocument
    ? `replace-${props.replacingDocument.id}`
    : `upload-${props.entityType}-${props.companyOwnerId ?? props.companyId ?? props.employeeId ?? ""}-${props.defaultCategory ?? ""}`;

  return <DocumentUploadModalContent key={modalKey} {...props} />;
}

function DocumentUploadModalContent({
  entityType,
  companyId,
  employeeId,
  companyOwnerId,
  categories,
  defaultCategory,
  replacingDocument,
  onClose,
  onUploaded,
}: DocumentUploadModalProps) {
  const [category, setCategory] = useState<DocumentCategory>(
    replacingDocument?.category ?? defaultCategory ?? categories[0] ?? "OTHER"
  );
  const [file, setFile] = useState<File | null>(null);
  const [issueDate, setIssueDate] = useState(
    replacingDocument?.issueDate ?? ""
  );
  const [expiryDate, setExpiryDate] = useState(
    replacingDocument?.expiryDate ?? ""
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    clearFieldError("file");
    setGeneralError(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = selected.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setFieldErrors((prev) => ({
        ...prev,
        file: `Unsupported file ".${ext}". Please upload a valid PNG, JPG, JPEG, PDF, DOC, or DOCX file.`,
      }));
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const uploadableCategories = replacingDocument
    ? categories
    : categories.filter((cat) => cat !== "E_CHANNEL");

  const supportsDates =
    entityType !== "COMPANY_OWNER" && !NO_DATE_CATEGORIES.has(category);
  const isEditingExisting = Boolean(replacingDocument);
  const isDatesOnlyCategory = category === "E_CHANNEL";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    if (!isEditingExisting && !isDatesOnlyCategory && !file) {
      setFieldErrors((prev) => ({
        ...prev,
        file: "Please select a valid PDF, image, or Word document to upload.",
      }));
      return;
    }

    // Scenario C: Editing an existing document with no new file and no date changes
    if (replacingDocument && (!file || isDatesOnlyCategory)) {
      const prevIssue = replacingDocument.issueDate ?? "";
      const prevExpiry = replacingDocument.expiryDate ?? "";
      if (!supportsDates || (issueDate === prevIssue && expiryDate === prevExpiry)) {
        onClose();
        return;
      }
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      let saved: DocumentRecord;
      if (replacingDocument && (!file || isDatesOnlyCategory)) {
        // Scenario A: Update dates only without modifying or re-uploading the Cloudinary file
        saved = await documentService.updateMetadata(replacingDocument.id, {
          issueDate: issueDate || null,
          expiryDate: expiryDate || null,
        });
      } else if (replacingDocument && file) {
        // Scenario B: Replace file (and update or preserve dates)
        saved = await documentService.replace(replacingDocument.id, {
          file,
          ...(supportsDates ? { issueDate, expiryDate } : {}),
        });
      } else {
        saved = await documentService.upload({
          file: file!,
          entityType,
          companyId,
          employeeId,
          companyOwnerId,
          category,
          issueDate: supportsDates ? issueDate || undefined : undefined,
          expiryDate: supportsDates ? expiryDate || undefined : undefined,
          replaceExisting: category !== "OTHER",
        });
      }
      onUploaded(saved);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Document upload failed.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "file",
        "category",
        "issueDate",
        "expiryDate",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-md border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {replacingDocument
              ? isDatesOnlyCategory
                ? "Update Document Dates"
                : supportsDates
                  ? "Update Document Dates / Replace File"
                  : "Replace Document"
              : "Upload Document"}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
          {generalError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {generalError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Document Category
            </label>
            <select
              value={category}
              disabled={Boolean(replacingDocument)}
              onChange={(e) => {
                setCategory(e.target.value as DocumentCategory);
                clearFieldError("category");
              }}
              className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 ${fieldErrors.category ? "border-rose-500" : "border-slate-300"
                }`}
            >
              {uploadableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.category}
              </p>
            )}
          </div>

          {!isDatesOnlyCategory && replacingDocument && (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="font-semibold text-slate-800">
                Current File:
              </span>{" "}
              <span className="break-all">
                {replacingDocument.originalFilename}
              </span>
              {supportsDates && (
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Leave file empty to update dates only without replacing the
                  uploaded file.
                </p>
              )}
            </div>
          )}

          {!isDatesOnlyCategory && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                {replacingDocument
                  ? "Replace File (Optional · PNG, JPG, JPEG, PDF, DOC, DOCX)"
                  : "File (PNG, JPG, JPEG, PDF, DOC, DOCX) *"}
              </label>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                onChange={handleFileChange}
                className={`block w-full rounded-md border bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-[#0f2440] file:px-3 file:py-1 file:text-xs file:font-medium file:text-white cursor-pointer ${fieldErrors.file ? "border-rose-500" : "border-slate-300"
                  }`}
              />
              {fieldErrors.file && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.file}</p>
              )}
              {file && (
                <p className="mt-1 text-xs text-slate-500">
                  Selected: {file.name} ({formatFileSize(file.size)})
                </p>
              )}
            </div>
          )}

          {supportsDates && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Issue Date
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => {
                    setIssueDate(e.target.value);
                    clearFieldError("issueDate");
                  }}
                  className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 ${fieldErrors.issueDate ? "border-rose-500" : "border-slate-300"
                    }`}
                />
                {fieldErrors.issueDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.issueDate}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => {
                    setExpiryDate(e.target.value);
                    clearFieldError("expiryDate");
                  }}
                  className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 ${fieldErrors.expiryDate
                    ? "border-rose-500"
                    : "border-slate-300"
                    }`}
                />
                {fieldErrors.expiryDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.expiryDate}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>
                {submitting
                  ? (replacingDocument && !file) || isDatesOnlyCategory
                    ? "Saving..."
                    : "Uploading..."
                  : (replacingDocument && !file) || isDatesOnlyCategory
                    ? "Save Dates"
                    : "Save Document"}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DocumentPreviewModalProps {
  doc: DocumentRecord | null;
  onClose: () => void;
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: DocumentPreviewModalProps) {
  if (!doc) return null;

  return <DocumentPreviewModalContent key={doc.id} doc={doc} onClose={onClose} />;
}

function DocumentPreviewModalContent({
  doc,
  onClose,
}: {
  doc: DocumentRecord;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const canDownload = can("documents.download");

  const lowerName = doc.originalFilename.toLowerCase();
  const isImage =
    doc.resourceType === "IMAGE" ||
    doc.mimeType.startsWith("image/") ||
    /\.(png|jpe?g)$/.test(lowerName);
  const isPdf =
    !isImage &&
    (doc.mimeType === "application/pdf" || lowerName.endsWith(".pdf"));
  const supportsInline = isImage || isPdf;
  const fallbackMime = isPdf ? "application/pdf" : doc.mimeType;

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(supportsInline);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [reloadSeq, setReloadSeq] = useState<number>(0);

  useEffect(() => {
    if (!supportsInline) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;

    documentService
      .fetchInlineBlob(doc.id, fallbackMime, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
        setPreviewError(null);
        setLoadingPreview(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setPreviewError(
          parseApiError(err, "Unable to load document preview.").message
        );
        setLoadingPreview(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [doc.id, supportsInline, fallbackMime, reloadSeq]);

  const handleRetry = () => {
    setPreviewError(null);
    setLoadingPreview(true);
    setReloadSeq((n) => n + 1);
  };

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      await documentService.downloadFile(doc.id, doc.originalFilename);
    } catch (err) {
      setDownloadError(
        parseApiError(err, "Unable to download document.").message
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900">
              {doc.originalFilename}
            </h3>
            <p className="text-xs text-slate-500">
              {CATEGORY_LABELS[doc.category]} &middot;{" "}
              {formatFileSize(doc.fileSize)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {supportsInline && blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary" size="sm">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open in New Tab</span>
                </Button>
              </a>
            )}
            {canDownload && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleDownload()}
                disabled={downloading}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{downloading ? "Downloading..." : "Download"}</span>
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Close document preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs text-rose-700">
            {downloadError}
          </div>
        )}

        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[360px]">
          {supportsInline ? (
            loadingPreview ? (
              <div
                className="flex h-[72vh] w-full flex-col gap-4 rounded border border-slate-200 bg-white p-6"
                aria-busy="true"
                aria-label="Loading document preview"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-5 w-20" />
                </div>
                <div className="space-y-3 flex-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-48 w-full rounded-md mt-4" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ) : previewError ? (
              <div className="max-w-sm rounded-md border border-slate-200 bg-white p-6 text-center">
                <AlertCircle className="mx-auto h-9 w-9 text-rose-600" />
                <p className="mt-3 text-sm font-medium text-slate-900">
                  Preview unavailable
                </p>
                <p className="mt-1 text-xs text-slate-500">{previewError}</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button variant="secondary" size="sm" onClick={handleRetry}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </Button>
                  {canDownload && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleDownload()}
                      disabled={downloading}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{downloading ? "Downloading..." : "Download"}</span>
                    </Button>
                  )}
                </div>
              </div>
            ) : isImage && blobUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={blobUrl}
                alt={doc.originalFilename}
                className="max-h-[72vh] max-w-full rounded border border-slate-200 bg-white object-contain"
              />
            ) : isPdf && blobUrl ? (
              <iframe
                src={blobUrl}
                title={doc.originalFilename}
                className="h-[72vh] w-full rounded border border-slate-200 bg-white"
              />
            ) : null
          ) : (
            <div className="max-w-sm rounded-md border border-slate-200 bg-white p-6 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                Inline preview is not available for Word documents
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Download the file to open it in Microsoft Word or a compatible
                viewer.
              </p>
              {canDownload && (
                <div className="mt-4">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleDownload()}
                    disabled={downloading}
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {downloading
                        ? "Downloading..."
                        : `Download ${doc.originalFilename}`}
                    </span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DocumentActionsProps {
  doc: DocumentRecord;
  onPreview: (doc: DocumentRecord) => void;
  onReplace: (doc: DocumentRecord) => void;
  onEditDates?: (doc: DocumentRecord) => void;
  onDeleted: (docId: string) => void;
  onError: (msg: string) => void;
}

export function DocumentRowActions({
  doc,
  onPreview,
  onReplace,
  onEditDates,
  onDeleted,
  onError,
}: DocumentActionsProps) {
  const { can } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const canView = can("documents.view");
  const canDownload = can("documents.download");
  const canUpload = can("documents.upload");
  const canDelete = can("documents.delete");
  const supportsDates =
    doc.entityType !== "COMPANY_OWNER" && !NO_DATE_CATEGORIES.has(doc.category);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await documentService.downloadFile(doc.id, doc.originalFilename);
    } catch (err) {
      onError(parseApiError(err, "Unable to download document.").message);
    } finally {
      setDownloading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await documentService.remove(doc.id);
      setConfirmDelete(false);
      onDeleted(doc.id);
    } catch (err) {
      const msg = parseApiError(err, "Unable to delete document.").message;
      setDeleteError(msg);
      onError(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {canView && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPreview(doc)}
            title="View Document"
          >
            {doc.resourceType === "IMAGE" ? (
              <ImageIcon className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>View</span>
          </Button>
        )}
        {canDownload && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleDownload()}
            disabled={downloading}
            title="Download Document"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? "Downloading..." : "Download"}</span>
          </Button>
        )}
        {canUpload && supportsDates && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (onEditDates ? onEditDates(doc) : onReplace(doc))}
            title="Edit Issue & Expiry Dates"
          >
            <Edit className="h-3.5 w-3.5" />
            <span>Edit</span>
          </Button>
        )}
        {canUpload && doc.entityType === "COMPANY_OWNER" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onReplace(doc)}
            title="Replace Document"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Replace</span>
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setConfirmDelete(true);
            }}
            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            title="Delete Document"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Document"
        description={`Are you sure you want to permanently delete "${doc.originalFilename}"?`}
        confirmLabel="Delete Document"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setConfirmDelete(false);
        }}
      />
    </>
  );
}

export function DocumentMetaBadge({ doc }: { doc: DocumentRecord }) {
  const showDates =
    doc.entityType !== "COMPANY_OWNER" && !NO_DATE_CATEGORIES.has(doc.category);
  return (
    <div className="text-xs text-slate-600">
      <div className="font-medium text-slate-900 truncate max-w-[220px]">
        {doc.originalFilename}
      </div>
      <div className="text-[11px] text-slate-500">
        {formatFileSize(doc.fileSize)} &middot; Uploaded{" "}
        {formatDisplayDate(doc.created_date.slice(0, 10))}
        {showDates && doc.issueDate
          ? ` · Issued ${formatDisplayDate(doc.issueDate)}`
          : ""}
        {showDates && doc.expiryDate
          ? ` · Expires ${formatDisplayDate(doc.expiryDate)}`
          : ""}
      </div>
    </div>
  );
}
