import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  DollarSign,
  Globe,
  HeartPulse,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import {
  CULTURE_OPTIONS,
  DEFAULT_CITY_OPTIONS,
  HEALTH_PRIORITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
  WORK_TYPE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import {
  buildMultiSelectOptionsWithLegacy,
  canonicalizeTaxonomyList,
  useTaxonomy,
} from "@/hooks/useTaxonomy.js";
import { formatSalaryRange } from "@/utils/formatCurrency.js";

const CONTROL_CLASS =
  "h-10 w-full rounded-xl border border-[#E7EFF7] bg-white px-3.5 text-sm font-medium text-[#142D4E] transition-all duration-150 placeholder:font-normal placeholder:text-slate-400 hover:border-[#18A999]/60 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60";

const ERROR_CONTROL_CLASS =
  "h-10 w-full rounded-xl border border-red-300 bg-red-50/20 px-3.5 text-sm font-medium text-[#142D4E] transition-all duration-150 placeholder:font-normal placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-4 focus:ring-red-100";

const WORK_TYPE_VALUES = WORK_TYPE_OPTIONS.map((opt) => opt.value);
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

function BrandSelect({
  id,
  value,
  onChange,
  options = [],
  placeholder = "Select an option",
  disabled = false,
  invalid = false,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === "string"
          ? { value: opt, label: opt }
          : { value: opt.value, label: opt.label }
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = normalizedOptions.findIndex((opt) => opt.value === value);
      setHighlightedIndex(idx >= 0 ? idx : 0);
    }
  }, [open, normalizedOptions, value]);

  function handleKeyDown(e) {
    if (disabled) return;
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < normalizedOptions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : normalizedOptions.length - 1
      );
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      e.preventDefault();
      const chosen = normalizedOptions[highlightedIndex];
      if (chosen) {
        onChange(chosen.value);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-invalid={invalid}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex items-center justify-between gap-2 text-left ${invalid ? ERROR_CONTROL_CLASS : CONTROL_CLASS
          } ${open ? "border-[#18A999] ring-4 ring-[#18A999]/15" : ""}`}
      >
        <span
          className={`truncate ${selectedOption
              ? "font-medium text-[#142D4E]"
              : "font-normal text-slate-400"
            }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className="shrink-0"
        >
          <ChevronDown
            className={`h-4 w-4 ${open ? "text-[#0F766E]" : "text-slate-400"}`}
            aria-hidden="true"
          />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-labelledby={id}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-[#E7EFF7] bg-white p-1.5 shadow-xl shadow-[#142D4E]/10 ring-1 ring-[#142D4E]/5"
          >
            {normalizedOptions.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-400">No options</li>
            ) : (
              normalizedOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${isSelected
                        ? "bg-[#DDF5F0] font-bold text-[#0F6E64]"
                        : isHighlighted
                          ? "bg-[#F5F8FC] font-medium text-[#142D4E]"
                          : "font-medium text-[#142D4E]/85 hover:bg-[#F5F8FC]"
                      }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check
                        className="h-4 w-4 shrink-0 text-[#0F766E]"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function findOptionMatch(options, value) {
  if (!value) return "";
  const match = options.find(
    (opt) => opt.toLowerCase() === String(value).trim().toLowerCase()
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
      initialJob.institution_type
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
        findOptionMatch(HEALTH_PRIORITY_OPTIONS, v)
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
      (opt) => opt.toLowerCase() === inst.toLowerCase()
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
          (opt) => opt.toLowerCase() === String(item ?? "").trim().toLowerCase()
        )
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
    buildInitialJobFormState(initialJob)
  );
  const [errors, setErrors] = useState({});
  const submittingRef = useRef(false);

  useEffect(() => {
    if (initialJob) {
      setValues(buildInitialJobFormState(initialJob));
    }
  }, [initialJob?.id]);

  const {
    terms: languageTerms,
    options: languageNames,
    isFallback: languageFallback,
  } = useTaxonomy("language");

  useEffect(() => {
    if (languageFallback || !Array.isArray(values.languages) || values.languages.length === 0) {
      return;
    }
    const canonicalized = canonicalizeTaxonomyList(values.languages, languageTerms);
    if (JSON.stringify(canonicalized) !== JSON.stringify(values.languages)) {
      setValues((prev) => ({ ...prev, languages: canonicalized }));
    }
  }, [languageFallback, languageTerms, values.languages]);

  const languageOptions = useMemo(
    () => buildMultiSelectOptionsWithLegacy(languageNames, values.languages),
    [languageNames, values.languages],
  );

  const cityOptions = useMemo(() => {
    const list = [...DEFAULT_CITY_OPTIONS];
    if (values.city && !list.includes(values.city)) {
      list.push(values.city);
    }
    return [
      { value: "", label: "Select city (defaults to location)" },
      ...list.map((c) => ({ value: c, label: c })),
    ];
  }, [values.city]);

  const institutionOptions = useMemo(
    () => [
      { value: "", label: "Select institution type" },
      ...INSTITUTION_TYPE_OPTIONS.map((opt) => ({ value: opt, label: opt })),
    ],
    []
  );

  const workTypeOptions = useMemo(
    () => [
      { value: "", label: "Select employment type" },
      ...WORK_TYPE_OPTIONS,
    ],
    []
  );

  const workModeOptions = useMemo(
    () => [
      { value: "", label: "Select work mode" },
      ...WORK_MODE_OPTIONS.map((opt) => ({ value: opt, label: opt })),
    ],
    []
  );

  const cultureOptions = useMemo(
    () => [
      { value: "", label: "Select team culture (optional)" },
      ...CULTURE_OPTIONS.map((opt) => ({ value: opt, label: opt })),
    ],
    []
  );

  const statusOptions = useMemo(
    () => [
      { value: "open", label: "Open (accepting applications)" },
      { value: "closed", label: "Closed (inactive)" },
    ],
    []
  );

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
      const firstErrorField = document.querySelector('[aria-invalid="true"]');
      if (firstErrorField) {
        firstErrorField.scrollIntoView({ behavior: "smooth", block: "center" });
        firstErrorField.focus?.();
      }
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
  const workTypeLabel =
    WORK_TYPE_OPTIONS.find((o) => o.value === values.workType)?.label ||
    values.workType;
  const previewBadges = [workTypeLabel, values.workMode].filter(Boolean);
  const previewSalary = formatSalaryRange(
    values.salaryMin === "" ? null : values.salaryMin,
    values.salaryMax === "" ? null : values.salaryMax
  );

  const { completenessPercent, missingHints } = useMemo(() => {
    const descLen = values.description.trim().length;
    const minNum = Number(values.salaryMin);
    const maxNum = Number(values.salaryMax);
    const hasValidSalary =
      values.salaryMin !== "" &&
      values.salaryMax !== "" &&
      !Number.isNaN(minNum) &&
      !Number.isNaN(maxNum) &&
      maxNum >= minNum &&
      maxNum > 0;

    const checks = [
      {
        weight: 12,
        score:
          values.title.trim().length >= 4
            ? 1
            : values.title.trim()
              ? 0.5
              : 0,
        hint: "Add a clear job title",
      },
      {
        weight: 10,
        score: values.institutionType ? 1 : 0,
        hint: "Select institution type",
      },
      {
        weight: 20,
        score: descLen >= 120 ? 1 : descLen >= 40 ? 0.6 : descLen > 0 ? 0.25 : 0,
        hint: "Write a detailed description (120+ chars)",
      },
      {
        weight: 12,
        score:
          values.city && values.location.trim()
            ? 1
            : values.location.trim()
              ? 0.6
              : 0,
        hint: "Select a city and street address",
      },
      {
        weight: 12,
        score:
          values.workType && values.workMode
            ? 1
            : values.workType || values.workMode
              ? 0.5
              : 0,
        hint: "Set employment type & work mode",
      },
      {
        weight: 12,
        score: hasValidSalary ? (maxNum > minNum ? 1 : 0.75) : 0,
        hint: "Add a realistic monthly salary range",
      },
      {
        weight: 7,
        score: values.culture ? 1 : 0,
        hint: "Select team culture",
      },
      {
        weight: 7,
        score:
          values.languages.length >= 2
            ? 1
            : values.languages.length === 1
              ? 0.6
              : 0,
        hint: "Select 2+ working languages",
      },
      {
        weight: 8,
        score:
          values.healthPriorities.length >= 2
            ? 1
            : values.healthPriorities.length === 1
              ? 0.6
              : 0,
        hint: "Pick 2+ care priorities",
      },
    ];

    const earned = checks.reduce((sum, item) => sum + item.weight * item.score, 0);
    const total = checks.reduce((sum, item) => sum + item.weight, 0);
    const incomplete = checks
      .filter((item) => item.score < 1)
      .map((item) => item.hint);

    return {
      completenessPercent: Math.round((earned / total) * 100),
      missingHints: incomplete,
    };
  }, [values]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <motion.aside
          aria-label="Posting preview"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="overflow-hidden rounded-2xl border border-[#E7EFF7] bg-white shadow-xs lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1"
        >
          <div className="flex items-center justify-between border-b border-[#E7EFF7] bg-[#F5F8FC] px-5 py-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Live card preview
            </span>
            {mode === "edit" && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${values.isActive
                    ? "bg-[#DDF5F0] text-[#0F6E64]"
                    : "bg-slate-200 text-slate-700"
                  }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${values.isActive ? "bg-[#0F766E]" : "bg-slate-500"
                    }`}
                />
                {values.isActive ? "Open" : "Closed"}
              </span>
            )}
          </div>

          <div className="p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-sm font-extrabold text-[#0F766E]">
                {institutionName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#142D4E]">
                  {institutionName}
                </p>
                {values.institutionType && (
                  <p className="truncate text-[11px] font-medium text-slate-500">
                    {values.institutionType}
                  </p>
                )}
              </div>
            </div>

            <h2 className="mt-4 text-lg font-extrabold leading-snug text-[#142D4E]">
              {values.title.trim() || "Untitled role"}
            </h2>

            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
              <span className="truncate">{previewPlace}</span>
            </p>

            {previewBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {previewBadges.map((badge) => (
                  <span
                    key={badge}
                    className="rounded-md bg-[#F5F8FC] px-2.5 py-1 text-[11px] font-bold text-[#142D4E] ring-1 ring-inset ring-[#E7EFF7]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 rounded-xl border border-[#18A999]/20 bg-[#DDF5F0]/45 px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                Monthly compensation
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[#142D4E]">
                {previewSalary}
              </p>
            </div>

            {(values.languages.length > 0 ||
              values.healthPriorities.length > 0) && (
                <div className="mt-4 space-y-2 border-t border-[#E7EFF7] pt-3.5">
                  {values.languages.length > 0 && (
                    <p className="text-[11px] text-slate-600">
                      <span className="font-bold text-[#142D4E]">Languages:</span>{" "}
                      {values.languages.join(", ")}
                    </p>
                  )}
                  {values.healthPriorities.length > 0 && (
                    <p className="text-[11px] text-slate-600">
                      <span className="font-bold text-[#142D4E]">Focus:</span>{" "}
                      {values.healthPriorities.slice(0, 3).join(", ")}
                      {values.healthPriorities.length > 3
                        ? ` +${values.healthPriorities.length - 3}`
                        : ""}
                    </p>
                  )}
                </div>
              )}

            <div className="mt-4 border-t border-[#E7EFF7] pt-4">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-[#142D4E]">AI match signal strength</span>
                <span
                  className={
                    completenessPercent >= 90
                      ? "text-[#0F766E]"
                      : completenessPercent >= 65
                        ? "text-amber-600"
                        : "text-slate-500"
                  }
                >
                  {completenessPercent}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E7EFF7]">
                <motion.div
                  initial={false}
                  animate={{ width: `${completenessPercent}%` }}
                  transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                  className={`h-full rounded-full ${completenessPercent >= 90
                      ? "bg-gradient-to-r from-[#142D4E] via-[#0F766E] to-[#18A999]"
                      : completenessPercent >= 65
                        ? "bg-amber-500"
                        : "bg-slate-400"
                    }`}
                />
              </div>
              {missingHints.length > 0 ? (
                <p className="mt-2 text-[11px] font-medium text-slate-600">
                  <span className="font-bold text-[#0F766E]">Tip:</span>{" "}
                  {missingHints[0]} to boost matching accuracy.
                </p>
              ) : (
                <p className="mt-2 text-[11px] font-semibold text-[#0F766E]">
                  All matching signals optimized.
                </p>
              )}
            </div>
          </div>
        </motion.aside>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 lg:col-start-1 lg:row-start-1"
        >
          <AnimatePresence>
            {serverError && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <ErrorBanner message={serverError} />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="space-y-5 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex items-start gap-3 border-b border-[#E7EFF7] pb-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#142D4E]">
                  Role details
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Make responsibilities and institution details clear to
                  applicants.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="job-title"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Job title <span className="text-[#0F766E]">*</span>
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
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.title}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-institution-type"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Institution type <span className="text-[#0F766E]">*</span>
                </label>
                <BrandSelect
                  id="job-institution-type"
                  value={values.institutionType}
                  onChange={(val) => setField("institutionType", val)}
                  options={institutionOptions}
                  placeholder="Select institution type"
                  invalid={Boolean(errors.institutionType)}
                  disabled={isBusy}
                />
                {errors.institutionType && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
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
                Description <span className="text-[#0F766E]">*</span>
              </label>
              <textarea
                id="job-description"
                rows={5}
                value={values.description}
                onChange={(e) => setField("description", e.target.value)}
                aria-invalid={Boolean(errors.description)}
                placeholder="Describe clinical responsibilities, required credentials, and daily workflow..."
                disabled={isBusy}
                className={`w-full rounded-xl border bg-white p-3.5 text-sm font-medium text-[#142D4E] transition-all duration-150 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-4 ${errors.description
                    ? "border-red-300 bg-red-50/20 focus:border-red-500 focus:ring-red-100"
                    : "border-[#E7EFF7] hover:border-[#18A999]/60 focus:border-[#18A999] focus:ring-[#18A999]/15"
                  }`}
              />
              {errors.description && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {errors.description}
                </p>
              )}
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06, ease: EASE_OUT_EXPO }}
            className="space-y-5 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex items-start gap-3 border-b border-[#E7EFF7] pb-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                <DollarSign className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#142D4E]">
                  Location, work arrangement & monthly pay
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  These fields power job search filters and salary matching.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="job-city"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  City
                </label>
                <BrandSelect
                  id="job-city"
                  value={values.city}
                  onChange={(val) => setField("city", val)}
                  options={cityOptions}
                  placeholder="Select city (defaults to location)"
                  disabled={isBusy}
                />
              </div>

              <div>
                <label
                  htmlFor="job-location"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Location / street address{" "}
                  <span className="text-[#0F766E]">*</span>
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
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.location}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-work-type"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Employment type <span className="text-[#0F766E]">*</span>
                </label>
                <BrandSelect
                  id="job-work-type"
                  value={values.workType}
                  onChange={(val) => setField("workType", val)}
                  options={workTypeOptions}
                  placeholder="Select employment type"
                  invalid={Boolean(errors.workType)}
                  disabled={isBusy}
                />
                {errors.workType && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.workType}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-work-mode"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Work mode <span className="text-[#0F766E]">*</span>
                </label>
                <BrandSelect
                  id="job-work-mode"
                  value={values.workMode}
                  onChange={(val) => setField("workMode", val)}
                  options={workModeOptions}
                  placeholder="Select work mode"
                  invalid={Boolean(errors.workMode)}
                  disabled={isBusy}
                />
                {errors.workMode && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.workMode}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-salary-min"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Minimum monthly salary (ETB){" "}
                  <span className="text-[#0F766E]">*</span>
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
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.salaryMin}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="job-salary-max"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Maximum monthly salary (ETB){" "}
                  <span className="text-[#0F766E]">*</span>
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
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.salaryMax}
                  </p>
                )}
              </div>
            </div>

            {mode === "edit" && (
              <div className="border-t border-[#E7EFF7] pt-4">
                <label
                  htmlFor="job-status"
                  className="mb-1.5 block text-xs font-bold text-[#142D4E]"
                >
                  Posting status
                </label>
                <BrandSelect
                  id="job-status"
                  value={values.isActive ? "open" : "closed"}
                  onChange={(val) => setField("isActive", val === "open")}
                  options={statusOptions}
                  disabled={isBusy}
                  className="max-w-xs"
                />
              </div>
            )}
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="space-y-5 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex items-start gap-3 border-b border-[#E7EFF7] pb-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#142D4E]">
                  Team culture, languages & care priorities
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Help AI matching compare work environment and clinical focus.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="job-culture"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#142D4E]"
              >
                <Users className="h-3.5 w-3.5 text-[#0F766E]" />
                Team culture
              </label>
              <BrandSelect
                id="job-culture"
                value={values.culture}
                onChange={(val) => setField("culture", val)}
                options={cultureOptions}
                placeholder="Select team culture (optional)"
                disabled={isBusy}
                className="max-w-md"
              />
            </div>

            <fieldset>
              <legend className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#142D4E]">
                <Globe className="h-3.5 w-3.5 text-[#0F766E]" />
                Languages
              </legend>
              <div className="flex flex-wrap gap-2">
                {languageOptions.map((opt) => {
                  const selected = values.languages.some(
                    (l) => l.toLowerCase() === opt.value.toLowerCase(),
                  );
                  return (
                    <motion.button
                      key={opt.value}
                      type="button"
                      disabled={isBusy}
                      aria-pressed={selected}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setValues((prev) => {
                          const has = prev.languages.some(
                            (l) => l.toLowerCase() === opt.value.toLowerCase(),
                          );
                          const next = has
                            ? prev.languages.filter(
                                (l) => l.toLowerCase() !== opt.value.toLowerCase(),
                              )
                            : canonicalizeTaxonomyList(
                                [...prev.languages, opt.value],
                                languageTerms,
                              );
                          return { ...prev, languages: next };
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors duration-150 ${selected
                          ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64] shadow-2xs"
                          : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]/60 hover:bg-[#F5F8FC]"
                        }`}
                    >
                      {selected && (
                        <Check
                          className="h-3.5 w-3.5 text-[#0F766E]"
                          aria-hidden="true"
                        />
                      )}
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#142D4E]">
                <Building2 className="h-3.5 w-3.5 text-[#0F766E]" />
                Care priorities
              </legend>
              <div className="flex flex-wrap gap-2">
                {HEALTH_PRIORITY_OPTIONS.map((priority) => {
                  const selected = values.healthPriorities.includes(priority);
                  return (
                    <motion.button
                      key={priority}
                      type="button"
                      disabled={isBusy}
                      aria-pressed={selected}
                      whileTap={{ scale: 0.96 }}
                      onClick={() =>
                        toggleMultiValue("healthPriorities", priority)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors duration-150 ${selected
                          ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64] shadow-2xs"
                          : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]/60 hover:bg-[#F5F8FC]"
                        }`}
                    >
                      {selected && (
                        <Check
                          className="h-3.5 w-3.5 text-[#0F766E]"
                          aria-hidden="true"
                        />
                      )}
                      {priority}
                    </motion.button>
                  );
                })}
              </div>
              {errors.healthPriorities && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {errors.healthPriorities}
                </p>
              )}
            </fieldset>
          </motion.section>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-xs sm:px-6"
          >
            <Link
              to={cancelTo}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-slate-300 hover:bg-[#F5F8FC]"
            >
              Cancel
            </Link>

            <motion.button
              type="submit"
              disabled={isBusy}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#142D4E] px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#0F766E] disabled:opacity-60"
            >
              {isBusy
                ? mode === "edit"
                  ? "Saving changes..."
                  : "Publishing..."
                : mode === "edit"
                  ? "Save changes"
                  : "Publish job"}
            </motion.button>
          </motion.div>
        </form>
      </div>
    </MotionConfig>
  );
}