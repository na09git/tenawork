import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import {
  CULTURE_OPTIONS,
  DEFAULT_CITY_OPTIONS,
  HEALTH_PRIORITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
  LANGUAGE_OPTIONS,
  WORK_MODE_OPTIONS,
  WORK_TYPE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import { formatSalaryRange } from "@/utils/formatCurrency.js";

const CONTROL_CLASS =
  "h-10 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 text-sm text-[#142D4E] transition hover:border-slate-300 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15";

const ERROR_CONTROL_CLASS =
  "h-10 w-full rounded-lg border border-red-300 bg-white px-3 text-sm text-[#142D4E] transition focus:border-red-500 focus:outline-none focus:ring-4 focus:ring-red-100";

const WORK_TYPE_VALUES = WORK_TYPE_OPTIONS.map((opt) => opt.value);

function findOptionMatch(options, value) {
  if (!value) return "";
  const match = options.find(
    (opt) => opt.toLowerCase() === String(value).trim().toLowerCase(),
  );
  return match || String(value);
}

export function buildInitialJobFormState(initialJob) {
  if (!initialJob) {
    return {
      title: "",
      institutionType: "",
      description: "",
      city: "",
      location: "",
      workType: "",
      workMode: "",
      salaryMin: "",
      salaryMax: "",
      culture: "",
      languages: [],
      healthPriorities: [],
      isActive: true,
    };
  }

  return {
    title: initialJob.title ?? "",
    institutionType: findOptionMatch(
      INSTITUTION_TYPE_OPTIONS,
      initialJob.institution_type,
    ),
    description: initialJob.description ?? "",
    city: initialJob.city ?? "",
    location: initialJob.location ?? "",
    workType: findOptionMatch(WORK_TYPE_VALUES, initialJob.work_type),
    workMode: findOptionMatch(WORK_MODE_OPTIONS, initialJob.work_mode),
    salaryMin:
      initialJob.salary_min !== null && initialJob.salary_min !== undefined
        ? String(Number(initialJob.salary_min))
        : "",
    salaryMax:
      initialJob.salary_max !== null && initialJob.salary_max !== undefined
        ? String(Number(initialJob.salary_max))
        : "",
    culture: findOptionMatch(CULTURE_OPTIONS, initialJob.culture),
    languages: Array.isArray(initialJob.languages) ? initialJob.languages : [],
    healthPriorities: Array.isArray(initialJob.health_priorities)
      ? initialJob.health_priorities.map((v) =>
          findOptionMatch(HEALTH_PRIORITY_OPTIONS, v),
        )
      : [],
    isActive: initialJob.is_active !== false,
  };
}

export function validateJobForm(values) {
  const errors = {};

  if (!String(values.title ?? "").trim()) {
    errors.title = "Job title is required";
  }

  const inst = String(values.institutionType ?? "").trim();
  if (!inst) {
    errors.institutionType = "Institution type is required";
  } else if (
    !INSTITUTION_TYPE_OPTIONS.some(
      (opt) => opt.toLowerCase() === inst.toLowerCase(),
    )
  ) {
    errors.institutionType = `Institution type must be one of: ${INSTITUTION_TYPE_OPTIONS.join(", ")}`;
  }

  if (!String(values.description ?? "").trim()) {
    errors.description = "Role description is required";
  }

  if (!String(values.location ?? "").trim()) {
    errors.location = "Location is required";
  }

  if (!WORK_TYPE_VALUES.includes(values.workType)) {
    errors.workType = `Work type must be one of: ${WORK_TYPE_VALUES.join(", ")}`;
  }

  if (!WORK_MODE_OPTIONS.includes(values.workMode)) {
    errors.workMode = `Work mode must be one of: ${WORK_MODE_OPTIONS.join(", ")}`;
  }

  const minRaw = String(values.salaryMin ?? "").trim();
  const maxRaw = String(values.salaryMax ?? "").trim();
  const minNum = Number(minRaw);
  const maxNum = Number(maxRaw);

  if (minRaw === "" || Number.isNaN(minNum) || minNum < 0) {
    errors.salaryMin = "Minimum monthly salary must be 0 or greater";
  }

  if (maxRaw === "" || Number.isNaN(maxNum) || maxNum < 0) {
    errors.salaryMax = "Maximum monthly salary must be 0 or greater";
  } else if (minRaw !== "" && !Number.isNaN(minNum) && maxNum < minNum) {
    errors.salaryMax = "Maximum salary cannot be below minimum salary";
  }

  if (
    Array.isArray(values.healthPriorities) &&
    values.healthPriorities.some(
      (item) =>
        !HEALTH_PRIORITY_OPTIONS.some(
          (opt) => opt.toLowerCase() === String(item ?? "").trim().toLowerCase(),
        ),
    )
  ) {
    errors.healthPriorities = `Care priorities must be from: ${HEALTH_PRIORITY_OPTIONS.join(", ")}`;
  }

  return errors;
}

export function buildJobPayload(values, mode = "create") {
  const cleanLocation = String(values.location ?? "").trim();
  const cleanCity = String(values.city ?? "").trim() || cleanLocation;

  const payload = {
    title: String(values.title ?? "").trim(),
    institutionType: String(values.institutionType ?? "").trim(),
    description: String(values.description ?? "").trim(),
    location: cleanLocation,
    city: cleanCity,
    workType: values.workType,
    workMode: values.workMode,
    salaryMin: Number(values.salaryMin),
    salaryMax: Number(values.salaryMax),
    culture: String(values.culture ?? "").trim() || null,
    languages: Array.isArray(values.languages) ? values.languages : [],
    healthPriorities: Array.isArray(values.healthPriorities)
      ? values.healthPriorities
      : [],
  };

  if (mode === "edit") {
    payload.isActive = Boolean(values.isActive);
  }

  return payload;
}

export default function JobPostForm({
  mode = "create",
  initialJob = null,
  institutionName = "Your institution",
  onSubmit,
  serverError = null,
  submitting = false,
  cancelTo = "/employer/jobs",
}) {
  const [values, setValues] = useState(() =>
    buildInitialJobFormState(initialJob),
  );
  const [errors, setErrors] = useState({});
  const submittingRef = useRef(false);

  // Sync when switching to an asynchronously loaded job in edit mode
  useEffect(() => {
    if (initialJob) {
      setValues(buildInitialJobFormState(initialJob));
    }
  }, [initialJob?.id]);

  const cityOptions = useMemo(() => {
    const list = [...DEFAULT_CITY_OPTIONS];
    if (values.city && !list.includes(values.city)) {
      list.push(values.city);
    }
    return list;
  }, [values.city]);

  function setField(field, nextValue) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  function toggleMultiValue(field, item) {
    setValues((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : [];
      const exists = current.includes(item);
      const next = exists
        ? current.filter((x) => x !== item)
        : [...current, item];
      return { ...prev, [field]: next };
    });
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    const validationErrors = validateJobForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submittingRef.current = true;
    try {
      await onSubmit(buildJobPayload(values, mode));
    } finally {
      submittingRef.current = false;
    }
  }

  const isBusy = Boolean(submitting);
  const previewPlace = values.city || values.location || "Location not set";
  const previewMeta = [previewPlace, values.workType, values.workMode].filter(
    Boolean,
  );
  const previewSalary = formatSalaryRange(
    values.salaryMin === "" ? null : values.salaryMin,
    values.salaryMax === "" ? null : values.salaryMax,
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      {/* Posting preview: top on mobile, sticky right column on desktop */}
      <aside
        aria-label="Posting preview"
        className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
          Posting preview
        </p>
        <h2 className="mt-2 text-lg font-extrabold text-[#142D4E]">
          {values.title.trim() || "Untitled role"}
        </h2>
        <p className="mt-1 text-xs font-semibold text-slate-600">
          {institutionName}
        </p>
        {previewMeta.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">
            {previewMeta.join(" · ")}
          </p>
        )}
        <p className="mt-2 text-sm font-bold text-[#0F766E]">{previewSalary}</p>
        {mode === "edit" && (
          <p className="mt-2">
            <span
              className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
                values.isActive
                  ? "bg-[#DDF5F0] text-[#0F6E64]"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {values.isActive ? "Open" : "Closed"}
            </span>
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Matching compares city, employment type, work mode, monthly pay
          range, institution type, languages, team culture, care priorities, and
          role description.
        </p>
      </aside>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 lg:col-start-1 lg:row-start-1"
      >
        {serverError && <ErrorBanner message={serverError} />}

        {/* Section 1: Role details */}
        <section className="space-y-4 rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#142D4E]">
              Role details
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Make responsibilities and institution details clear to applicants.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="job-title"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Job title *
              </label>
              <input
                id="job-title"
                type="text"
                value={values.title}
                onChange={(e) => setField("title", e.target.value)}
                aria-invalid={Boolean(errors.title)}
                placeholder="e.g. ICU Registered Nurse"
                disabled={isBusy}
                className={errors.title ? ERROR_CONTROL_CLASS : CONTROL_CLASS}
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-institution-type"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Institution type *
              </label>
              <select
                id="job-institution-type"
                value={values.institutionType}
                onChange={(e) => setField("institutionType", e.target.value)}
                aria-invalid={Boolean(errors.institutionType)}
                disabled={isBusy}
                className={
                  errors.institutionType ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              >
                <option value="">Select institution type</option>
                {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.institutionType && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.institutionType}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="job-description"
              className="mb-1.5 block text-xs font-bold text-[#142D4E]"
            >
              Description *
            </label>
            <textarea
              id="job-description"
              rows={5}
              value={values.description}
              onChange={(e) => setField("description", e.target.value)}
              aria-invalid={Boolean(errors.description)}
              placeholder="Describe clinical responsibilities, required credentials, and daily workflow..."
              disabled={isBusy}
              className={`w-full rounded-lg border bg-white p-3 text-sm text-[#142D4E] transition focus:outline-none focus:ring-4 ${
                errors.description
                  ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                  : "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15"
              }`}
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {errors.description}
              </p>
            )}
          </div>
        </section>

        {/* Section 2: Location, schedule & monthly pay */}
        <section className="space-y-4 rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#142D4E]">
              Location, work arrangement &amp; monthly pay
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              These fields power job search filters and salary matching.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="job-city"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                City
              </label>
              <select
                id="job-city"
                value={values.city}
                onChange={(e) => setField("city", e.target.value)}
                disabled={isBusy}
                className={CONTROL_CLASS}
              >
                <option value="">Select city (defaults to location)</option>
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="job-location"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Location / street address *
              </label>
              <input
                id="job-location"
                type="text"
                value={values.location}
                onChange={(e) => setField("location", e.target.value)}
                aria-invalid={Boolean(errors.location)}
                placeholder="e.g. Bole, Addis Ababa"
                disabled={isBusy}
                className={
                  errors.location ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              />
              {errors.location && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.location}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-work-type"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Employment type *
              </label>
              <select
                id="job-work-type"
                value={values.workType}
                onChange={(e) => setField("workType", e.target.value)}
                aria-invalid={Boolean(errors.workType)}
                disabled={isBusy}
                className={
                  errors.workType ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              >
                <option value="">Select employment type</option>
                {WORK_TYPE_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {errors.workType && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.workType}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-work-mode"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Work mode *
              </label>
              <select
                id="job-work-mode"
                value={values.workMode}
                onChange={(e) => setField("workMode", e.target.value)}
                aria-invalid={Boolean(errors.workMode)}
                disabled={isBusy}
                className={
                  errors.workMode ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              >
                <option value="">Select work mode</option>
                {WORK_MODE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.workMode && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.workMode}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-salary-min"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Minimum monthly salary (ETB) *
              </label>
              <input
                id="job-salary-min"
                type="number"
                min="0"
                step="100"
                value={values.salaryMin}
                onChange={(e) => setField("salaryMin", e.target.value)}
                aria-invalid={Boolean(errors.salaryMin)}
                placeholder="e.g. 28000"
                disabled={isBusy}
                className={
                  errors.salaryMin ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              />
              {errors.salaryMin && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.salaryMin}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-salary-max"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Maximum monthly salary (ETB) *
              </label>
              <input
                id="job-salary-max"
                type="number"
                min="0"
                step="100"
                value={values.salaryMax}
                onChange={(e) => setField("salaryMax", e.target.value)}
                aria-invalid={Boolean(errors.salaryMax)}
                placeholder="e.g. 35000"
                disabled={isBusy}
                className={
                  errors.salaryMax ? ERROR_CONTROL_CLASS : CONTROL_CLASS
                }
              />
              {errors.salaryMax && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.salaryMax}
                </p>
              )}
            </div>
          </div>

          {mode === "edit" && (
            <div className="pt-2">
              <label
                htmlFor="job-status"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Posting status
              </label>
              <select
                id="job-status"
                value={values.isActive ? "open" : "closed"}
                onChange={(e) =>
                  setField("isActive", e.target.value === "open")
                }
                disabled={isBusy}
                className={`${CONTROL_CLASS} max-w-xs`}
              >
                <option value="open">Open (accepting applications)</option>
                <option value="closed">Closed (inactive)</option>
              </select>
            </div>
          )}
        </section>

        {/* Section 3: Team culture, languages & care priorities */}
        <section className="space-y-4 rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#142D4E]">
              Team culture, languages &amp; care priorities
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Help AI matching compare work environment and clinical focus.
            </p>
          </div>

          <div>
            <label
              htmlFor="job-culture"
              className="mb-1.5 block text-xs font-bold text-[#142D4E]"
            >
              Team culture
            </label>
            <select
              id="job-culture"
              value={values.culture}
              onChange={(e) => setField("culture", e.target.value)}
              disabled={isBusy}
              className={`${CONTROL_CLASS} max-w-md`}
            >
              <option value="">Select team culture (optional)</option>
              {CULTURE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-bold text-[#142D4E]">
              Languages
            </legend>
            <div className="flex flex-wrap gap-2">
              {LANGUAGE_OPTIONS.map((lang) => {
                const selected = values.languages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={selected}
                    onClick={() => toggleMultiValue("languages", lang)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64]"
                        : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]"
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-xs font-bold text-[#142D4E]">
              Care priorities
            </legend>
            <div className="flex flex-wrap gap-2">
              {HEALTH_PRIORITY_OPTIONS.map((priority) => {
                const selected = values.healthPriorities.includes(priority);
                return (
                  <button
                    key={priority}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={selected}
                    onClick={() =>
                      toggleMultiValue("healthPriorities", priority)
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64]"
                        : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]"
                    }`}
                  >
                    {priority}
                  </button>
                );
              })}
            </div>
            {errors.healthPriorities && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {errors.healthPriorities}
              </p>
            )}
          </fieldset>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EFF7] bg-white p-4 sm:px-6">
          <Link
            to={cancelTo}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-slate-300"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#142D4E] px-5 text-sm font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
          >
            {isBusy
              ? mode === "edit"
                ? "Saving changes..."
                : "Publishing..."
              : mode === "edit"
                ? "Save changes"
                : "Publish job"}
          </button>
        </div>
      </form>
    </div>
  );
}
