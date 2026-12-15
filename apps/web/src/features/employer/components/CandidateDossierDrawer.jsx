import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, X } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { getCandidateProfile } from "@/services/employerService.js";
import CandidateDossier from "./CandidateDossier.jsx";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function CandidateDossierDrawer({
  open,
  candidateId,
  candidateName = "Candidate profile",
  matchContext = null,
  jobId = null,
  fromUrl = "/employer/matches",
  fallbackCandidate = null,
  onClose,
  returnFocusRef,
}) {
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);

  const [state, setState] = useState({
    candidate: null,
    loading: false,
    error: null,
    notFound: false,
  });
  const [attempt, setAttempt] = useState(0);

  // Fetch dossier from API whenever drawer opens for a candidate
  useEffect(() => {
    if (!open || !candidateId) return;
    let active = true;
    setState({ candidate: null, loading: true, error: null, notFound: false });

    getCandidateProfile(candidateId)
      .then((data) => {
        if (!active) return;
        setState({
          candidate: data,
          loading: false,
          error: null,
          notFound: false,
        });
      })
      .catch((err) => {
        if (!active) return;
        const isNotFound = err.response?.status === 404;
        setState({
          candidate: null,
          loading: false,
          error: isNotFound
            ? "This candidate profile is unavailable."
            : getErrorMessage(err) || "Could not load candidate profile.",
          notFound: isNotFound,
        });
      });

    return () => {
      active = false;
    };
  }, [open, candidateId, attempt]);

  // Focus trap, Escape close, body scroll lock, and restore focus on close
  useEffect(() => {
    if (!open) return;

    const triggerEl = returnFocusRef?.current || document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move initial keyboard focus inside the dialog
    const frameId = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (triggerEl && typeof triggerEl.focus === "function") {
        triggerEl.focus();
      }
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;

  const { candidate, loading, error, notFound } = state;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#142D4E]/45 transition-opacity"
      />

      {/* Drawer panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-drawer-title"
        className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-[#F5F8FC] shadow-2xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EFF7] bg-white px-5 py-4">
          <h2
            id="candidate-drawer-title"
            className="truncate text-base font-extrabold text-[#142D4E]"
          >
            {candidate?.name || candidateName}
          </h2>

          <div className="flex items-center gap-2">
            {candidateId && (
              <Link
                to={`/employer/candidates/${candidateId}`}
                state={{ matchContext, jobId, from: fromUrl }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3 text-xs font-bold text-[#0F766E] transition hover:border-[#18A999]"
              >
                <span>Open full page</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close candidate profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white text-[#142D4E] transition hover:border-slate-300"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {loading ? (
            <LoadingSkeleton count={3} />
          ) : notFound && fallbackCandidate ? (
            <CandidateDossier
              candidate={fallbackCandidate}
              matchContext={matchContext}
              jobId={jobId}
              compact
            />
          ) : notFound ? (
            <EmptyState
              title="Candidate profile not found"
              message={error}
            />
          ) : error || !candidate ? (
            <ErrorBanner
              message={error || "Could not load candidate profile."}
              onRetry={() => setAttempt((n) => n + 1)}
            />
          ) : (
            <CandidateDossier
              candidate={candidate}
              matchContext={matchContext}
              jobId={jobId}
              compact
            />
          )}
        </div>
      </div>
    </div>
  );
}
