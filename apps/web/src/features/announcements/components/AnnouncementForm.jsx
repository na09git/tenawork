import { useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { Loader2, Send, Check } from "lucide-react";

const TITLE_MAX = 150;
const field =
  "w-full rounded-xl border border-slate-200 bg-[#F5F8FC] px-4 py-3 text-sm text-[#142D4E] outline-none transition placeholder:text-slate-400 focus:border-[#18A999] focus:bg-white focus:ring-4 focus:ring-[#18A999]/15 disabled:opacity-60";

export default function AnnouncementForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    message: initial?.message ?? "",
  });
  const [saving, setSaving] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const Icon = initial ? Check : Send;

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (await onSave(form)) setForm({ title: "", message: "" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <form onSubmit={submit} className="grid gap-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label
              htmlFor="announcement-title"
              className="text-sm font-semibold text-[#142D4E]"
            >
              Title
            </label>
            <span
              className={`text-xs tabular-nums ${form.title.length >= TITLE_MAX - 15 ? "text-amber-700" : "text-slate-500"}`}
            >
              {form.title.length}/{TITLE_MAX}
            </span>
          </div>
          <input
            id="announcement-title"
            name="title"
            placeholder="What is this update about?"
            maxLength={TITLE_MAX}
            value={form.title}
            onChange={change}
            disabled={saving}
            required
            className={field}
          />
        </div>

        <div>
          <label
            htmlFor="announcement-message"
            className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
          >
            Message
          </label>
          <textarea
            id="announcement-message"
            name="message"
            placeholder="Write your update…"
            rows={5}
            value={form.message}
            onChange={change}
            disabled={saving}
            required
            className={`${field} resize-y leading-6`}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {initial && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] disabled:opacity-60"
            >
              Cancel
            </button>
          )}
          <motion.button
            type="submit"
            disabled={saving}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#142D4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d3b60] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#18A999] focus-visible:ring-offset-2 disabled:opacity-70"
          >
            {saving ? (
              <Loader2
                size={16}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <Icon size={16} aria-hidden="true" />
            )}
            {saving
              ? "Saving…"
              : initial
                ? "Save changes"
                : "Post announcement"}
          </motion.button>
        </div>
      </form>
    </MotionConfig>
  );
}
