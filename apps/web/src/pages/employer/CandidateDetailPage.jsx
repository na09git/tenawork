import { useState, useEffect, useRef } from "react";
import {
  useParams,
  useNavigate,
  useSearchParams,
  useLocation,
  Link,
} from "react-router-dom";
import {
  MapPin,
  UserSquare2,
  Mail,
  Briefcase,
  ArrowLeft,
  Send,
  MessageSquare,
  Loader2,
} from "lucide-react";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import Textarea from "@/components/ui/textarea/Textarea";
import { startConversation } from "@/services/conversationService";
import toast from "react-hot-toast";

/**
 * CandidateDetailPage — palette/type locked to match the rest of the
 * employer-side pages. Same indigo drift as EmployerDashboardPage,
 * JobPostWizardPage, and ContactedCandidatesPage — now brand teal.
 *
 * One deliberate call: the "Message Sent" success icon previously used
 * a generic Tailwind green-100/green-600. Since brand-600 (#0B6E4F) is
 * already a teal-green, it reads as an appropriate "success" color on
 * its own — unlike the error/rose case elsewhere, there's no need for a
 * separate semantic hue here, so it's brand-50/brand-600 now, tying a
 * positive outcome back to the brand rather than introducing a fourth
 * green into the palette.
 *
 * font-display on the page h1 only; sidebar section titles (h3) stay
 * font-sans/semibold, same dashboard convention as elsewhere. Salary
 * figure set in font-mono.
 *
 * DATA SOURCE: there is still no public GET /candidates/:id route on the
 * backend, so this page can't independently fetch a candidate by id.
 * Instead, the results/list page now passes the full candidate object it
 * already has (from the matches/applicants API) via router `state` when
 * linking here — see CandidateResultsPage's <Link state={{ candidate }}>.
 * That's the real data, keyed correctly per-candidate.
 *
 * If someone lands on this route without that state (direct URL, shared
 * link, hard refresh), there's nothing to fetch it with — we fall back to
 * a clearly-labeled placeholder rather than silently reusing another
 * candidate's data. Once a real GET /candidates/:id endpoint exists, that
 * fallback branch should call it instead.
 */
export default function CandidateDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const showContact = searchParams.get("contact") === "true";

  const passedCandidate = location.state?.candidate;

  const [candidate, setCandidate] = useState(passedCandidate || null);
  const [isLoading, setIsLoading] = useState(!passedCandidate);
  const [isPlaceholder, setIsPlaceholder] = useState(false);
  const [isContacting, setIsContacting] = useState(showContact);
  const [messageSent, setMessageSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sentConversationId, setSentConversationId] = useState(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    // We already have the real candidate (passed from the list page) — nothing to fetch.
    if (passedCandidate) {
      setCandidate(passedCandidate);
      setIsPlaceholder(false);
      setIsLoading(false);
      return;
    }

    // No state to work with (direct nav / refresh) and no public detail
    // endpoint exists yet. Show an honest placeholder instead of reusing
    // hardcoded data for every id.
    const timer = setTimeout(() => {
      setCandidate({
        id,
        email: null,
        location: null,
        work_type: null,
        salary_min: null,
        salary_max: null,
        institution_type: null,
        culture: null,
        languages: [],
        health_priorities: [],
        free_text: "",
      });
      setIsPlaceholder(true);
      setIsLoading(false);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    const body = textareaRef.current?.value?.trim();
    if (!body) return;

    // candidate.user_id  — match results (employee_profiles row)
    // candidate.professionalId — applicant results
    // candidate.id       — last resort (may be users.id in some paths)
    const resolvedCandidateId =
      candidate.user_id || candidate.professionalId || candidate.id;

    if (!resolvedCandidateId) {
      toast.error("Could not identify the candidate. Please go back and try again.");
      return;
    }

    setIsSending(true);
    try {
      const result = await startConversation({
        candidateId: resolvedCandidateId,
        message: body,
      });
      setSentConversationId(result.conversation?.id || null);
      setMessageSent(true);
    } catch (err) {
      toast.error(
        err.response?.data?.error || "Failed to send message. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div
          className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent"
          role="status"
          aria-label="Loading candidate profile"
        />
      </div>
    );
  }

  if (!candidate) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 font-sans text-sm font-medium text-slate-500 transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to matches
      </button>

      {isPlaceholder && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          We couldn't load this candidate's full profile directly. Go back and
          open it from the matches list to see their details.
        </div>
      )}

      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <UserSquare2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">
                Professional profile
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-4 font-sans text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <MapPin
                    className="h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <span>{candidate.location || "Location not provided"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Briefcase
                    className="h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <span>
                    Prefers {candidate.institution_type || "Any Institution"}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <Button
            size="lg"
            className="w-full !bg-brand-600 font-sans font-medium !text-white hover:!bg-brand-700 sm:w-auto"
            onClick={() => setIsContacting(!isContacting)}
          >
            <Mail className="mr-2 h-4 w-4" aria-hidden="true" />
            {isContacting ? "Cancel contact" : "Contact candidate"}
          </Button>
        </div>
      </div>

      {isContacting && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50 p-6 shadow-sm">
          {messageSent ? (
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                <MessageSquare className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-sans text-lg font-medium text-ink">
                Message sent!
              </h3>
              <p className="mt-2 font-sans text-slate-500">
                Your message has been delivered. Continue the conversation in your inbox.
              </p>
              <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
                {sentConversationId && (
                  <Link
                    to={`/dashboard/messages?conversation=${sentConversationId}`}
                    className="inline-flex items-center gap-2 rounded-lg !bg-brand-600 px-4 py-2 font-sans text-sm font-medium !text-white shadow-sm transition-colors hover:!bg-brand-700"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    View conversation
                  </Link>
                )}
                <Button
                  onClick={() => { setIsContacting(false); setMessageSent(false); setSentConversationId(null); }}
                  className="font-sans"
                  variant="outline"
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <h3 className="font-sans font-semibold text-ink">
                Send a message
              </h3>
              <Textarea
                ref={textareaRef}
                placeholder="Introduce your institution and the position you are hiring for..."
                rows={4}
                required
                disabled={isSending}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isSending}
                  className="!bg-brand-600 font-sans font-medium !text-white hover:!bg-brand-700 disabled:opacity-60"
                >
                  {isSending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                  )}
                  {isSending ? "Sending…" : "Send message"}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h3 className="font-sans font-semibold text-ink">Preferences</h3>
            <dl className="mt-4 space-y-4 font-sans text-sm text-slate-500">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="font-medium text-ink">Work Type</dt>
                <dd>{candidate.work_type || "—"}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="font-medium text-ink">Expected Salary</dt>
                <dd className="font-mono">
                  {candidate.salary_min && candidate.salary_max
                    ? `${candidate.salary_min} - ${candidate.salary_max} ETB`
                    : "—"}
                </dd>
              </div>
              <div className="flex justify-between pb-2">
                <dt className="font-medium text-ink">Preferred Culture</dt>
                <dd>{candidate.culture || "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h3 className="font-sans font-semibold text-ink">
              Additional notes
            </h3>
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-500">
              {candidate.free_text || "No additional notes provided."}
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h3 className="font-sans font-semibold text-ink">
              Specialties / priorities
            </h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {candidate.health_priorities?.length > 0 ? (
                candidate.health_priorities.map((tag) => (
                  <Badge key={tag} variant="success">
                    {tag}
                  </Badge>
                ))
              ) : (
                <p className="font-sans text-sm text-slate-400">None listed.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h3 className="font-sans font-semibold text-ink">Languages</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {candidate.languages?.length > 0 ? (
                candidate.languages.map((lang) => (
                  <Badge key={lang} variant="default" className="bg-slate-50">
                    {lang}
                  </Badge>
                ))
              ) : (
                <p className="font-sans text-sm text-slate-400">None listed.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
