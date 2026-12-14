import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerProfile } from "@/services/employerService.js";
import { getMyJobById, updateJob } from "@/services/jobService.js";
import { useAuthStore } from "@/store/useAuthStore";
import JobPostForm from "../components/JobPostForm.jsx";

export default function EditJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [institutionName, setInstitutionName] = useState(
    user?.company_name || user?.full_name || "Your institution",
  );
  const [loadState, setLoadState] = useState({
    job: null,
    loading: true,
    error: null,
    notFound: false,
    forbidden: false,
  });
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    let active = true;
    getEmployerProfile()
      .then((profile) => {
        if (active && profile?.company_name) {
          setInstitutionName(profile.company_name);
        }
      })
      .catch(() => {
        // Ignore 404 when institution profile isn't created yet
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadState({
      job: null,
      loading: true,
      error: null,
      notFound: false,
      forbidden: false,
    });

    getMyJobById(id)
      .then((job) => {
        if (!active) return;
        setLoadState({
          job,
          loading: false,
          error: null,
          notFound: false,
          forbidden: false,
        });
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        setLoadState({
          job: null,
          loading: false,
          error:
            status === 404
              ? "This job posting could not be found."
              : status === 403
                ? "You do not have permission to edit this job posting."
                : getErrorMessage(err) || "Could not load job posting.",
          notFound: status === 404,
          forbidden: status === 403,
        });
      });

    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function handleUpdate(payload) {
    setSubmitting(true);
    setSaveError(null);
    try {
      await updateJob(id, payload);
      navigate("/employer/jobs", { replace: true });
    } catch (err) {
      setSaveError(getErrorMessage(err) || "Could not update job posting.");
    } finally {
      setSubmitting(false);
    }
  }

  const { job, loading, error, notFound, forbidden } = loadState;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/employer/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to job postings
        </Link>
        <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          Recruitment / Edit role
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
          Edit job posting
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update role details, monthly pay range, or posting status.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : notFound || forbidden ? (
        <EmptyState
          title={
            forbidden
              ? "Not authorized to edit this job"
              : "Job posting not found"
          }
          message={error}
          action={
            <Link
              to="/employer/jobs"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              Back to job postings
            </Link>
          }
        />
      ) : error || !job ? (
        <ErrorBanner
          message={error || "Could not load job posting."}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <JobPostForm
          mode="edit"
          initialJob={job}
          institutionName={institutionName}
          onSubmit={handleUpdate}
          serverError={saveError}
          submitting={submitting}
        />
      )}
    </div>
  );
}
