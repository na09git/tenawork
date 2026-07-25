import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  PlusCircle,
  Users,
  Mail,
  ArrowRight,
  MapPin,
  Wallet,
  Pencil,
  Trash2,
} from "lucide-react";
import Card, { CardContent } from "@/components/ui/card/Card";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import { getMyJobs, deleteJob } from "@/services/jobService";
import toast from "react-hot-toast";

/**
 * EmployerDashboardPage — palette locked to match ProfessionalDashboardPage
 * and the rest of the site.
 *
 * "Recent postings" now shows the employer's actual jobs (GET
 * /employers/me/jobs) instead of a static empty state, with inline
 * edit / delete management. The empty state is now conditional — it
 * only renders when the employer genuinely has zero postings.
 *
 * NOTE: this assumes `getMyJobs` and `deleteJob` exist in
 * `@/services/jobService` and wrap the corresponding controller
 * endpoints (`getMyJobs`, `deleteJob` in jobController.js). If they
 * aren't there yet, they just need to be thin axios wrappers, e.g.:
 *   export const getMyJobs = () => api.get('/employers/me/jobs').then(r => r.data.data);
 *   export const deleteJob = (id) => api.delete(`/jobs/${id}`).then(r => r.data);
 *
 * Also assumes an edit route at /dashboard/employer/post-job/:id — if
 * that route doesn't exist yet, either add it (reusing the post-job
 * form in edit mode) or swap the Link target below.
 */
export default function EmployerDashboardPage() {
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchJobs = async () => {
      try {
        const data = await getMyJobs();
        if (isMounted) setJobs(data || []);
      } catch (err) {
        if (isMounted) toast.error("Failed to load your postings.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    fetchJobs();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDelete = async (id, title) => {
    const confirmed = window.confirm(
      `Remove "${title}"? This will unpublish the listing.`,
    );
    if (!confirmed) return;

    try {
      setDeletingId(id);
      await deleteJob(id);
      setJobs((prev) => prev.filter((job) => job.id !== id));
      toast.success("Job removed.");
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to remove job.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-medium text-ink">
          Employer workspace
        </h1>
        <p className="mt-2 font-sans text-slate-500">
          Manage your postings and connect with healthcare professionals.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-brand-100 bg-gradient-to-br from-brand-50 to-brand-100/60 shadow-sm transition-all hover:shadow-md">
          <CardContent className="p-6">
            <div className="mb-4 inline-flex rounded-lg bg-white p-3 text-brand-600 shadow-sm">
              <PlusCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-lg font-semibold text-ink">
              Post a job
            </h3>
            <p className="mt-2 font-sans text-sm text-slate-500">
              Create a new posting and instantly find AI matches.
            </p>
            <Link
              to="/dashboard/employer/post-job"
              className="mt-4 inline-block"
            >
              <span className="flex items-center font-sans text-sm font-medium text-brand-600 transition-colors hover:text-brand-700">
                Create posting{" "}
                <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm transition-all hover:shadow-md">
          <CardContent className="p-6">
            <div className="mb-4 inline-flex rounded-lg bg-slate-50 p-3 text-slate-500">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-lg font-semibold text-ink">
              Candidates
            </h3>
            <p className="mt-2 font-sans text-sm text-slate-500">
              Browse AI-recommended professionals for your institution.
            </p>
            <Link
              to="/dashboard/employer/matches"
              className="mt-4 inline-block"
            >
              <span className="flex items-center font-sans text-sm font-medium text-brand-600 transition-colors hover:text-brand-700">
                View matches{" "}
                <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm transition-all hover:shadow-md">
          <CardContent className="p-6">
            <div className="mb-4 inline-flex rounded-lg bg-slate-50 p-3 text-slate-500">
              <Mail className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-lg font-semibold text-ink">
              Outreach
            </h3>
            <p className="mt-2 font-sans text-sm text-slate-500">
              Track candidates you've contacted.
            </p>
            <Link
              to="/dashboard/employer/contacts"
              className="mt-4 inline-block"
            >
              <span className="flex items-center font-sans text-sm font-medium text-brand-600 transition-colors hover:text-brand-700">
                View outreach{" "}
                <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Postings list / management */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-medium text-ink">
            Recent postings
          </h2>
          <Link to="/dashboard/employer/post-job">
            <Button
              variant="outline"
              size="sm"
              className="border-brand-600 font-sans font-medium !text-brand-700 hover:bg-brand-50"
            >
              New post
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <Card>
            <CardContent className="flex min-h-[200px] items-center justify-center p-8">
              <div
                className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent"
                role="status"
                aria-label="Loading postings"
              />
            </CardContent>
          </Card>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className="flex min-h-[200px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 rounded-full bg-slate-50 p-4">
                <Users className="h-8 w-8 text-slate-400" aria-hidden="true" />
              </div>
              <h3 className="font-sans text-lg font-medium text-ink">
                No active postings
              </h3>
              <p className="mt-2 max-w-md font-sans text-slate-500">
                You haven't posted any jobs yet. Create your first listing to
                start finding candidates.
              </p>
              <Link to="/dashboard/employer/post-job" className="mt-6">
                <Button className="!bg-brand-600 font-sans font-medium !text-white hover:!bg-brand-700">
                  Create first job
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <Card
                key={job.id}
                className="shadow-sm transition-all hover:shadow-md"
              >
                <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-sans text-lg font-semibold text-ink">
                        {job.title}
                      </h3>
                      <Badge
                        variant={job.is_active ? "success" : "default"}
                        className="px-2.5 py-0.5 text-xs"
                      >
                        {job.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-sm text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <MapPin
                          className="h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        {job.location}
                      </span>
                      {(job.salary_min || job.salary_max) && (
                        <span className="flex items-center gap-1.5">
                          <Wallet
                            className="h-4 w-4 text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="font-mono">
                            {job.salary_min?.toLocaleString()} -{" "}
                            {job.salary_max?.toLocaleString()} ETB
                          </span>
                        </span>
                      )}
                      <span className="flex items-center gap-1.5">
                        <Users
                          className="h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        {job.applicant_count ?? 0}{" "}
                        {job.applicant_count === 1 ? "applicant" : "applicants"}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link to={`/dashboard/employer/matches?jobId=${job.id}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-brand-600 font-sans font-medium !text-brand-700 hover:bg-brand-50"
                      >
                        Candidates
                      </Button>
                    </Link>
                    <Link to={`/dashboard/employer/post-job/${job.id}`}>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Edit job"
                        className="text-slate-500 hover:text-brand-600"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Delete job"
                      className="text-slate-500 hover:!text-rose-600"
                      onClick={() => handleDelete(job.id, job.title)}
                      disabled={deletingId === job.id}
                      loading={deletingId === job.id}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
