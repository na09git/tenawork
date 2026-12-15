import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import { createJob } from "@/services/jobService.js";
import { useAuthStore } from "@/store/useAuthStore";
import JobPostForm from "../components/JobPostForm.jsx";
import useEmployerProfile from "../hooks/useEmployerProfile.js";

export default function PostJobPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { profile } = useEmployerProfile();
  const institutionName =
    profile?.company_name ||
    user?.company_name ||
    user?.full_name ||
    "Your institution";
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  async function handleCreate(payload) {
    setSubmitting(true);
    setServerError(null);
    try {
      await createJob(payload);
      navigate("/employer/jobs", { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err) || "Could not create job posting.");
    } finally {
      setSubmitting(false);
    }
  }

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

        <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
          Create a job posting
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Publishing as <span className="font-semibold text-[#142D4E]">{institutionName}</span>.
          Use the shared TenaWork role criteria so AI matching ranks qualified professionals accurately.
        </p>
      </div>

      <JobPostForm
        mode="create"
        submitting={submitting}
        serverError={serverError}
        onSubmit={handleCreate}
      />
    </div>
  );
}
