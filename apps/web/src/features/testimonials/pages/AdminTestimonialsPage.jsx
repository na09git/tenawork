import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, Check, Trash2, X } from "lucide-react";
import { useTestimonials } from "../hooks/useTestimonials.js";

const filters = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const statusStyles = {
  pending: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  approved: "bg-[#DDF5F0] text-[#0F766E] ring-1 ring-[#18A999]/25",
  rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
};
const buttonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999] disabled:cursor-not-allowed disabled:opacity-60";

export default function AdminTestimonialsPage() {
  const [status, setStatus] = useState("all");
  const [confirmId, setConfirmId] = useState(null);
  const { items, loading, saving, error, review, remove } = useTestimonials({ view: "admin", status });

  return (
    <MotionConfig reducedMotion="user">
      <section className="mx-auto w-full max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#18A999]">Community</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#142D4E] sm:text-3xl">Testimonials</h1>
            <p className="mt-2 text-sm text-slate-600">Review, publish, or remove user testimonials.</p>
          </div>
          <label className="text-sm font-semibold text-[#142D4E]">
            Filter status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="mt-1.5 block min-w-44 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#142D4E] outline-none transition focus:border-[#18A999] focus:ring-4 focus:ring-[#18A999]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]"
            >
              {filters.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </header>

        <AnimatePresence initial={false}>
          {error && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} role="alert" className="flex items-start gap-2 overflow-hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{error}
            </motion.p>
          )}
        </AnimatePresence>

        <section aria-label="Testimonial review queue" className="rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-sm sm:p-6">
          {loading ? (
            <p role="status" className="py-10 text-center text-sm text-slate-500">Loading testimonials…</p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No testimonials in this status.</p>
          ) : (
            <ul className="divide-y divide-[#E7EFF7]">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.li key={item.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden py-5 first:pt-1 last:pb-1">
                    <article>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="font-bold text-[#142D4E]">{item.name || "TenaWork user"}</h2>
                          <p className="mt-1 text-xs text-slate-500">{item.role}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyles[item.status] || "bg-slate-100 text-slate-700"}`}>
                          {item.status}
                        </span>
                      </div>
                      <blockquote className="mt-4 rounded-xl bg-[#F5F8FC] p-4 text-sm leading-6 text-slate-700">{item.quote}</blockquote>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {item.status !== "approved" && (
                          <button type="button" disabled={saving} onClick={() => review(item.id, "approved")} className={`${buttonClass} bg-[#142D4E] text-white hover:bg-[#1d3b60]`}>
                            <Check size={15} aria-hidden="true" /> Approve
                          </button>
                        )}
                        {item.status !== "rejected" && (
                          <button type="button" disabled={saving} onClick={() => review(item.id, "rejected")} className={`${buttonClass} border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100`}>
                            <X size={15} aria-hidden="true" /> Reject
                          </button>
                        )}
                        {confirmId === item.id ? (
                          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Confirm deletion of ${item.name || "testimonial"}`}>
                            <span className="text-xs font-semibold text-red-700">Delete this testimonial?</span>
                            <button type="button" disabled={saving} onClick={async () => { if (await remove(item.id)) setConfirmId(null); }} className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}>
                              {saving ? "Deleting…" : "Confirm delete"}
                            </button>
                            <button type="button" disabled={saving} onClick={() => setConfirmId(null)} className={`${buttonClass} border border-slate-200 text-[#142D4E] hover:bg-slate-50`}>Cancel</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirmId(item.id)} className={`${buttonClass} text-red-700 hover:bg-red-50`}>
                            <Trash2 size={15} aria-hidden="true" /> Delete
                          </button>
                        )}
                      </div>
                    </article>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </section>
    </MotionConfig>
  );
}
