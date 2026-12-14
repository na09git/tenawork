import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerProfile } from "@/services/employerService.js";
import { createJob } from "@/services/jobService.js";
import { useAuthStore } from "@/store/useAuthStore";
import JobPostForm from "../components/JobPostForm.jsx";

export default function PostJobPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [institutionName, setInstitutionName] = useState(
    user?.company_name || user?.full_name || "Your institution",
  );
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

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
        <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          Recruitment / New role
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
          Create a job posting
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Publish an open clinical role and set the criteria used for AI
          matching.
        </p>
      </div>

      <JobPostForm
        mode="create"
        institutionName={institutionName}
        onSubmit={handleCreate}
        serverError={serverError}
        submitting={submitting}
      />
    </div>
  );
}
