import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, MessageSquareQuote, Pencil, X } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore.js";
import { useTestimonials } from "../hooks/useTestimonials.js";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999] disabled:cursor-not-allowed disabled:opacity-60";
const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-[#142D4E] outline-none transition placeholder:text-slate-400 focus:border-[#18A999] focus:ring-4 focus:ring-[#18A999]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]";
const statusStyles = {
  pending: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  approved: "bg-[#DDF5F0] text-[#0F766E] ring-1 ring-[#18A999]/25",
  rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
};
const questions = [
  "What were you looking for?",
  "How did TenaWork help?",
  "What was the result?",
];
const stepEase = [0.22, 1, 0.36, 1];

function TestimonialPreview({ name, role, quote }) {
  return (
    <figure className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm">
      <blockquote className="whitespace-pre-wrap break-words text-sm leading-6 text-[#243247]">
        {quote || "Your testimonial preview will appear here."}
      </blockquote>
      <figcaption className="mt-4 border-t border-[#E7EFF7] pt-3">
        <strong className="block text-sm text-[#142D4E]">{name}</strong>
        <span className="mt-0.5 block text-xs text-slate-500">{role}</span>
      </figcaption>
    </figure>
  );
}

export default function MyTestimonialForm() {
  const user = useAuthStore((state) => state.user);
  const {
    testimonial,
    eligible,
    loading,
    saving,
    error,
    reload,
    save,
    withdraw,
  } = useTestimonials({ view: "mine" });
  const [answers, setAnswers] = useState(["", "", ""]);
  const [quote, setQuote] = useState("");
  const [consent, setConsent] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [notice, setNotice] = useState("");
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);

  const name = user?.full_name || user?.fullName || "Your name";
  const role = user?.role || "TenaWork user";

  useEffect(() => {
    if (testimonial) {
      setQuote(testimonial.quote || "");
      setConsent(testimonial.consent === true);
    }
  }, [testimonial]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const dialog = dialogRef.current;
    dialog?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = [...dialog.querySelectorAll(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  if (!user) return null;

  function closeModal() {
    setModalOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function openNew() {
    setEditing(false);
    setStep(0);
    setQuote(answers.filter(Boolean).join(" "));
    setConsent(false);
    setNotice("");
    setModalOpen(true);
  }

  function openEdit() {
    setEditing(true);
    setStep(3);
    setQuote(testimonial?.quote || "");
    setConsent(testimonial?.consent === true);
    setNotice("");
    setModalOpen(true);
  }

  function nextStep() {
    if (step < 3) {
      if (step === 2) setQuote(answers.join(" "));
      setStep((current) => current + 1);
    }
  }

  function previousStep() {
    setStep((current) => Math.max(0, current - 1));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice("");
    const ok = await save({ quote, consent });
    if (ok) {
      setNotice("Your testimonial was submitted for review.");
      setModalOpen(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  async function handleWithdraw() {
    const ok = await withdraw();
    if (ok) {
      setConfirmWithdraw(false);
      setNotice("Your testimonial was withdrawn.");
    }
  }

  const canSubmit = quote.trim().length >= 20 && quote.length <= 400 && consent;
  const shouldShowOffer = !testimonial && eligible && !dismissed;

  return (
    <MotionConfig reducedMotion="user">
      <section aria-label="Your testimonial" className="mx-auto mt-10 max-w-3xl">
        {loading ? (
          <p role="status" className="rounded-2xl border border-[#E7EFF7] bg-white px-5 py-4 text-sm text-slate-600">
            Checking your testimonial eligibility…
          </p>
        ) : testimonial ? (
          <div className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#142D4E]">Your testimonial</h3>
                <p className="mt-1 text-sm text-slate-600">Your name and role appear publicly after approval.</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyles[testimonial.status] || "bg-slate-100 text-slate-700"}`}>
                {testimonial.status}
              </span>
            </div>
            <TestimonialPreview name={name} role={testimonial.role || role} quote={testimonial.quote} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button ref={triggerRef} type="button" onClick={openEdit} className={`${buttonClass} bg-[#142D4E] text-white hover:bg-[#1d3b60]`}>
                <Pencil size={16} aria-hidden="true" /> Edit testimonial
              </button>
              {confirmWithdraw ? (
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm testimonial withdrawal">
                  <span className="text-sm text-slate-600">Withdraw this testimonial?</span>
                  <button type="button" disabled={saving} onClick={handleWithdraw} className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}>
                    {saving ? "Withdrawing…" : "Confirm withdraw"}
                  </button>
                  <button type="button" disabled={saving} onClick={() => setConfirmWithdraw(false)} className={`${buttonClass} border border-slate-200 text-[#142D4E] hover:bg-slate-50`}>Cancel</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmWithdraw(true)} className={`${buttonClass} text-red-700 hover:bg-red-50`}>Withdraw</button>
              )}
            </div>
            {notice && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-[#0F766E]"><CheckCircle2 size={17} aria-hidden="true" />{notice}</p>}
          </div>
        ) : shouldShowOffer ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-[#18A999]/10 p-2.5 text-[#18A999]"><MessageSquareQuote size={20} aria-hidden="true" /></span>
              <div>
                <h3 className="font-bold text-[#142D4E]">Share your experience</h3>
                <p className="mt-1 text-sm text-slate-600">Help others understand what using TenaWork was like.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button ref={triggerRef} type="button" onClick={openNew} className={`${buttonClass} bg-[#142D4E] text-white hover:bg-[#1d3b60]`}>Get started</button>
              <button type="button" onClick={() => setDismissed(true)} className={`${buttonClass} border border-slate-200 text-slate-600 hover:bg-slate-50`}>Dismiss</button>
            </div>
          </motion.div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7EFF7] bg-white px-5 py-4">
            <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-slate-600"}`}>
              {error || (dismissed ? "You can share your experience whenever you’re ready." : "Testimonial sharing is available after an accepted application or completed hire.")}
            </p>
            {error && <button type="button" onClick={reload} className={`${buttonClass} border border-slate-200 text-[#142D4E] hover:bg-slate-50`}>Try again</button>}
            {dismissed && eligible && <button ref={triggerRef} type="button" onClick={() => setDismissed(false)} className={`${buttonClass} text-[#142D4E] underline`}>Show invitation</button>}
          </div>
        )}

        <AnimatePresence>
          {modalOpen && (
            <motion.div
              className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#142D4E]/55 p-3 backdrop-blur-sm sm:p-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}
            >
              <motion.div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="testimonial-dialog-title"
                tabIndex={-1}
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.22, ease: stepEase }}
                className="my-auto w-full max-w-2xl rounded-2xl border border-white/60 bg-[#F5F8FC] shadow-2xl outline-none"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#E7EFF7] bg-white px-5 py-4 sm:px-7">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#18A999]">{editing ? "Edit testimonial" : `Step ${Math.min(step + 1, 4)} of 4`}</p>
                    <h2 id="testimonial-dialog-title" className="mt-1 text-xl font-bold text-[#142D4E]">Share your experience</h2>
                  </div>
                  <button type="button" onClick={closeModal} aria-label="Close testimonial form and keep draft" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#142D4E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]">
                    <X size={20} aria-hidden="true" />
                  </button>
                </div>

                <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
                  <div className="mb-5 flex gap-1.5" aria-label={`Step ${Math.min(step + 1, 4)} of 4`}>
                    {questions.map((question, index) => (
                      <span key={question} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-[#18A999]" : "bg-slate-200"}`} />
                    ))}
                    <span className={`h-1.5 flex-1 rounded-full ${step === 3 ? "bg-[#18A999]" : "bg-slate-200"}`} />
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, x: step === 3 ? 12 : 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: step === 0 ? 12 : -18 }}
                      transition={{ duration: 0.2, ease: stepEase }}
                    >
                      {step < 3 ? (
                        <div>
                          <label htmlFor={`testimonial-answer-${step}`} className="block text-lg font-bold leading-7 text-[#142D4E]">
                            {questions[step]}
                          </label>
                          <p className="mt-1 text-sm text-slate-600">Use your own words. You can review and edit the combined quote before sharing.</p>
                          <textarea
                            autoFocus
                            id={`testimonial-answer-${step}`}
                            value={answers[step]}
                            onChange={(event) => setAnswers((current) => current.map((answer, index) => index === step ? event.target.value : answer))}
                            rows={5}
                            className={`${fieldClass} mt-4 min-h-36 resize-y`}
                            placeholder="Write a few words…"
                          />
                          <p className="mt-1 text-right text-xs text-slate-500">Answer {step + 1} of 3</p>
                        </div>
                      ) : (
                        <form id="testimonial-final-form" onSubmit={handleSubmit} className="space-y-4">
                          <div>
                            <label htmlFor="testimonial-final-quote" className="block text-lg font-bold text-[#142D4E]">Review your testimonial</label>
                            <p className="mt-1 text-sm text-slate-600">Your answers are combined as written. Edit the quote below if you want to.</p>
                            <textarea
                              autoFocus
                              id="testimonial-final-quote"
                              value={quote}
                              onChange={(event) => setQuote(event.target.value)}
                              maxLength={400}
                              rows={5}
                              required
                              aria-describedby="testimonial-quote-count"
                              className={`${fieldClass} mt-3 min-h-36 resize-y`}
                            />
                            <p id="testimonial-quote-count" className={`mt-1 text-right text-xs ${quote.trim().length > 0 && quote.trim().length < 20 ? "text-red-600" : "text-slate-500"}`}>
                              {quote.length}/400 characters (minimum 20)
                            </p>
                          </div>
                          <TestimonialPreview name={name} role={role} quote={quote} />
                          <label className="flex items-start gap-3 rounded-xl border border-[#E7EFF7] bg-white p-4 text-sm leading-5 text-slate-700">
                            <input
                              type="checkbox"
                              checked={consent}
                              onChange={(event) => setConsent(event.target.checked)}
                              required
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#18A999] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]"
                            />
                            <span>I consent to having this testimonial, my name, and my role displayed publicly if approved.</span>
                          </label>
                        </form>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {error && (
                    <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                      <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{error}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-[#E7EFF7] pt-4">
                    {step > 0 ? (
                      <button type="button" onClick={previousStep} className={`${buttonClass} border border-slate-200 bg-white text-[#142D4E] hover:bg-slate-50`}>
                        <ArrowLeft size={16} aria-hidden="true" /> Back
                      </button>
                    ) : <span />}
                    {step < 3 ? (
                      <button type="button" onClick={nextStep} disabled={!answers[step].trim()} className={`${buttonClass} bg-[#142D4E] text-white hover:bg-[#1d3b60]`}>
                        Continue <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <button type="submit" form="testimonial-final-form" disabled={saving || !canSubmit} className={`${buttonClass} bg-[#142D4E] text-white hover:bg-[#1d3b60]`}>
                        {saving ? "Submitting…" : editing ? "Save changes" : "Submit for review"}
                      </button>
                    )}
                  </div>
                  {saving && <p role="status" className="mt-3 text-right text-xs text-slate-500">Saving your testimonial…</p>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
