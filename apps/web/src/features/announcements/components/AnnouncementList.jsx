import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Pencil, Trash2 } from "lucide-react";

const ease = [0.22, 1, 0.36, 1];
const button =
  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] disabled:opacity-60";

export default function AnnouncementList({ items, onEdit, onDelete }) {
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  if (!items.length) {
    return (
      <p className="rounded-xl bg-[#F5F8FC] px-4 py-8 text-center text-sm text-slate-500">
        No announcements yet.
      </p>
    );
  }

  async function handleDelete(id) {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <ul>
        <AnimatePresence initial={false}>
          {items.map((a) => {
            const date = new Date(a.created_at);
            const confirming = confirmId === a.id;
            const deleting = deletingId === a.id;

            return (
              <motion.li
                key={a.id}
                layout="position"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease }}
                className="overflow-hidden"
              >
                <article
                  className={`flex gap-4 rounded-xl p-3 transition-colors sm:p-4 ${
                    confirming ? "bg-red-50" : "hover:bg-[#F5F8FC]"
                  }`}
                >
                  <time
                    dateTime={a.created_at}
                    title={date.toLocaleDateString()}
                    className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[#E7EFF7] text-[#142D4E]"
                  >
                    <span className="text-lg font-bold leading-none">
                      {date.getDate()}
                    </span>
                    <span className="mt-1 text-xs font-medium">
                      {date.toLocaleDateString(undefined, { month: "short" })}
                    </span>
                  </time>

                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-bold text-[#142D4E]">
                      {a.title}
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                      {a.message}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {date.getFullYear()}
                    </p>

                    {onEdit && (
                      <div className="mt-3 flex min-h-8 flex-wrap items-center gap-2">
                        {confirming ? (
                          <motion.div
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <span className="text-xs font-semibold text-red-700">
                              Delete this announcement?
                            </span>
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => handleDelete(a.id)}
                              className={`${button} bg-red-600 text-white hover:bg-red-700`}
                            >
                              {deleting ? "Deleting…" : "Delete"}
                            </button>
                            <button
                              type="button"
                              autoFocus
                              disabled={deleting}
                              onClick={() => setConfirmId(null)}
                              className={`${button} border border-slate-200 bg-white text-[#142D4E]`}
                            >
                              Cancel
                            </button>
                          </motion.div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onEdit(a)}
                              className={`${button} border border-slate-200 bg-white text-[#142D4E] hover:border-[#18A999]`}
                            >
                              <Pencil size={14} aria-hidden="true" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(a.id)}
                              className={`${button} text-red-600 hover:bg-red-100`}
                            >
                              <Trash2 size={14} aria-hidden="true" /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </MotionConfig>
  );
}
