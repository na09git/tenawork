import { useId, useRef, useState } from "react";
import { ExternalLink, FileText, UploadCloud, X } from "lucide-react";
import { resolveVerificationAssetUrl } from "@/services/verificationService.js";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentDropzone({
  label,
  hint = "PDF, JPG, PNG, or WebP up to 5MB",
  required = false,
  file = null,
  existingUrl = null,
  onFileChange,
  onError,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const previewImageUrl =
    file && file.type?.startsWith("image/") ? URL.createObjectURL(file) : null;
  const resolvedExistingUrl = resolveVerificationAssetUrl(existingUrl);

  function handleCandidateFile(candidate) {
    if (!candidate) return;
    if (!ALLOWED_MIME_TYPES.has(candidate.type)) {
      onError?.("Unsupported file type. Upload a PDF, JPG, PNG, or WebP file.");
      return;
    }
    if (candidate.size > MAX_BYTES) {
      onError?.("File exceeds the 5MB maximum size limit.");
      return;
    }
    onError?.(null);
    onFileChange?.(candidate);
  }

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        className="block text-sm font-bold text-[#142D4E]"
      >
        {label}
        {required && <span className="ml-1 text-red-600">*</span>}
      </label>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer?.files?.[0];
          if (dropped) handleCandidateFile(dropped);
        }}
        className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
          dragging
            ? "border-[#18A999] bg-[#DDF5F0]/40"
            : "border-[#C9D8E8] bg-[#F5F8FC]/60 hover:border-[#18A999]/70"
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (chosen) handleCandidateFile(chosen);
          }}
          className="sr-only"
        />

        {file ? (
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between sm:text-left">
            <div className="flex min-w-0 items-center gap-3">
              {previewImageUrl ? (
                <img
                  src={previewImageUrl}
                  alt="Selected document preview"
                  className="h-12 w-12 shrink-0 rounded-lg border border-[#E7EFF7] object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#DDF5F0] text-[#0F766E]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatFileSize(file.size)} · Ready to upload
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-bold text-[#142D4E] hover:border-[#18A999]"
              >
                Replace
              </button>
              <button
                type="button"
                aria-label={`Remove ${label}`}
                onClick={() => {
                  if (inputRef.current) inputRef.current.value = "";
                  onFileChange?.(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#18A999] shadow-sm">
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[#142D4E]">
              Drag and drop file here, or{" "}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-extrabold text-[#0F766E] underline underline-offset-2 hover:text-[#142D4E]"
              >
                browse computer
              </button>
            </p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>

            {resolvedExistingUrl && (
              <a
                href={resolvedExistingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-bold text-[#0F766E] hover:border-[#18A999]"
              >
                View currently uploaded file
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
