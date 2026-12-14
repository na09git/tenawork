import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { getCandidateProfile } from "@/services/employerService.js";
import { getSafeInternalPath } from "@/utils/safeRedirect.js";
import CandidateDossier from "../components/CandidateDossier.jsx";

export default function CandidateProfilePage() {
  const { id } = useParams();
  const location = useLocation();
  const backTo =
    getSafeInternalPath(location.state?.from, "/employer/matches") ||
    "/employer/matches";
  const matchContext = location.state?.matchContext ?? null;
  const jobId = location.state?.jobId ?? null;

  const [state, setState] = useState({
    candidate: null,
    loading: true,
    error: null,
    notFound: false,
  });
  const [attempt, setAttempt] = useState(0);

  // Always fetch from the backend by :id so direct loads & page refreshes work without router state
  useEffect(() => {
    let active = true;
    setState({ candidate: null, loading: true, error: null, notFound: false });

    getCandidateProfile(id)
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
            ? "This candidate profile is unavailable or incomplete."
            : getErrorMessage(err) || "Could not load candidate profile.",
          notFound: isNotFound,
        });
      });

    return () => {
      active = false;
    };
  }, [id, attempt]);

  const { candidate, loading, error, notFound } = state;

  const backLabel =
    backTo === "/employer/dashboard"
      ? "Back to dashboard"
      : "Back to ranked candidates";

  return (
    <div className="space-y-6">
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F766E] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </Link>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : notFound ? (
        <EmptyState
          title="Candidate profile not found"
          message={error}
          action={
            <Link
              to={backTo}
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              {backLabel}
            </Link>
          }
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
        />
      )}
    </div>
  );
}
