import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, Megaphone, Plus, Search, X } from "lucide-react";
import Loader from "@/components/shared/Loader.jsx";
import AnnouncementForm from "../components/AnnouncementForm.jsx";
import AnnouncementList from "../components/AnnouncementList.jsx";
import { useAnnouncements } from "../hooks/useAnnouncements.js";

const ease = [0.22, 1, 0.36, 1];

const RANGES = [
  { label: "All time", days: 0 },
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
];

const control =
  "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#142D4E] outline-none focus:border-[#18A999] focus:ring-4 focus:ring-[#18A999]/15";

// Height + fade, used for panels that open and close
const collapse = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.35, ease },
};

export default function AnnouncementsPage({ admin = false }) {
  const [editing, setEditing] = useState(null);
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState("");
  const [days, setDays] = useState(0);
  const [sort, setSort] = useState("newest");
  const { items, total, loading, error, save, remove } = useAnnouncements({ q: query, days, sort });
  const composerRef = useRef(null);

  const open = composing || Boolean(editing);
  const count = items?.length ?? 0;
  const visible = items ?? [];
  const filtered = Boolean(query.trim()) || days > 0;

  // Bring the form into view when "Edit" is clicked further down the list
  useEffect(() => {
    if (editing) {
      composerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [editing]);

  if (loading) return <Loader />;

  function closeComposer() {
    setEditing(null);
    setComposing(false);
  }

  function clearFilters() {
    setQuery("");
    setDays(0);
  }

  async function handleSave(data) {
    const ok = await save(data, editing?.id);
    if (ok) {
      if (!editing) clearFilters(); // so a new post isn't hidden by a filter
      closeComposer();
    }
    return ok;
  }

  return (
    <MotionConfig reducedMotion="user">
      <section className="w-full space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#142D4E] sm:text-3xl">
              Announcements
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {admin
                ? "Share important updates with everyone using TenaWork."
                : "The latest updates from TenaWork."}
            </p>
          </div>
          {admin && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => (open ? closeComposer() : setComposing(true))}
              aria-expanded={open}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#142D4E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1d3b60] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2"
            >
              {open ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <Plus size={18} aria-hidden="true" />
              )}
              {open ? "Close" : "New announcement"}
            </motion.button>
          )}
        </header>

        <AnimatePresence initial={false}>
          {error && (
            <motion.div key="error" {...collapse} className="overflow-hidden">
              <p
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                {error}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {admin && (
          <div ref={composerRef}>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  key="composer"
                  {...collapse}
                  className="overflow-hidden"
                >
                  <section className="rounded-2xl border border-[#18A999]/40 bg-white p-5 sm:p-6">
                    <h2 className="mb-4 text-lg font-bold text-[#142D4E]">
                      {editing ? "Edit announcement" : "Create an announcement"}
                    </h2>
                    <AnnouncementForm
                      key={editing?.id ?? "new"}
                      initial={editing}
                      onSave={handleSave}
                      onCancel={closeComposer}
                    />
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease }}
          className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between border-b border-[#E7EFF7] pb-4">
            <h2 className="text-lg font-bold text-[#142D4E]">Recent updates</h2>
            <span className="rounded-full bg-[#E7EFF7] px-3 py-1 text-xs font-semibold text-[#142D4E]">
              {filtered ? `${count} of ${total}` : total} {total === 1 ? "update" : "updates"}
            </span>
          </div>

          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Search announcements</span>
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title or message"
                  className={`${control} w-full pl-9`}
                />
              </label>
              <select
                aria-label="Filter by date"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className={control}
              >
                {RANGES.map((r) => (
                  <option key={r.days} value={r.days}>
                    {r.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort order"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className={control}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
          </div>

          {filtered && visible.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-semibold text-[#142D4E]">
                No announcements match
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 text-sm font-semibold text-[#142D4E] underline"
              >
                Clear search and filters
              </button>
            </div>
          ) : count === 0 && !error ? (
            <div className="flex flex-col items-center py-12 text-center">
              <span className="rounded-2xl bg-[#18A999]/10 p-4 text-[#18A999]">
                <Megaphone size={28} aria-hidden="true" />
              </span>
              <p className="mt-4 font-semibold text-[#142D4E]">
                No announcements yet
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {admin
                  ? "Select “New announcement” to post the first one."
                  : "New updates will appear here."}
              </p>
            </div>
          ) : (
            <AnnouncementList
              items={visible}
              onEdit={admin ? setEditing : undefined}
              onDelete={admin ? remove : undefined}
            />
          )}
        </motion.section>
      </section>
    </MotionConfig>
  );
}
