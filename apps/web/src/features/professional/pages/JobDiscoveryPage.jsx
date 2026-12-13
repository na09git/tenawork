import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import useDebounce from "@/hooks/useDebounce";
import { getErrorMessage } from "@/services/apiClient";
import { getAvailableCities, listJobs } from "@/services/jobService";
import { useAuthStore } from "@/store/useAuthStore";
import { buildAuthRedirectPath } from "@/utils/safeRedirect";
import JobMatchCard from "../components/JobMatchCard";
import {
  DEFAULT_CITY_OPTIONS,
  WORK_MODE_OPTIONS,
  WORK_TYPE_OPTIONS,
} from "../constants/preferenceOptions";
import useApplications from "../hooks/useApplication";
import useSavedJobs from "../hooks/useSavedJobs";

const PAGE_LIMIT = 10;

const SORT_OPTIONS = [
  { value: "newest", label: "Most recent" },
  { value: "salaryHigh", label: "Highest salary" },
  { value: "salaryLow", label: "Lowest salary" },
  { value: "oldest", label: "Oldest" },
];

const EASE = [0.22, 1, 0.36, 1];

const FEED_VARIANTS = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.055 } },
};

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } },
};

/* Collapsible filter group. Only the open/close is animated. */
function FilterSection({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-slate-200 py-3.5 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-900"
      >
        {title}
        <ChevronDown
          className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${open ? "rotate-180" : ""
            }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-2.5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* One radio group used for city, type and mode. */
function RadioGroup({ name, value, allLabel, options, onChange, scroll }) {
  const items = [{ value: "", label: allLabel }, ...options];

  return (
    <div className={scroll ? "max-h-52 overflow-y-auto pr-1" : ""}>
      {items.map((opt) => {
        const checked = value === opt.value;
        return (
          <label
            key={opt.value || "all"}
            className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${checked
                ? "bg-teal-50 font-medium text-teal-800"
                : "text-slate-700 hover:bg-slate-50"
              }`}
          >
            <input
              type="radio"
              name={name}
              checked={checked}
              onChange={() => onChange(opt.value)}
              className="h-4 w-4 accent-teal-600"
            />
            <span>{opt.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function Chip({ children, onRemove, removeLabel }) {
  return (
    <motion.span
      layout
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.9, opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE }}
      className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white py-1 pl-3 pr-1.5 text-xs font-medium text-slate-700">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="rounded-full p-0.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <X className="h-3 w-3" />
      </button>
    </motion.span>
  );
}

export default function JobDiscoveryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isLoggedIn = Boolean(user && token);
  const isEmployee = isLoggedIn && user?.role === "EMPLOYEE";
  const isVisitor = !isLoggedIn;
  const showBookmark = isEmployee || isVisitor;

  const keyword = searchParams.get("keyword") ?? "";
  const city = searchParams.get("city") ?? "";
  const workType = searchParams.get("workType") ?? "";
  const workMode = searchParams.get("workMode") ?? "";
  const sort = searchParams.get("sort") ?? "newest";
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const [keywordInput, setKeywordInput] = useState(keyword);
  const debouncedKeyword = useDebounce(keywordInput.trim(), 350);

  const [cities, setCities] = useState(DEFAULT_CITY_OPTIONS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [jobsState, setJobsState] = useState({
    jobs: [],
    pagination: { page: 1, limit: PAGE_LIMIT, total: 0, pages: 0 },
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  const apps = useApplications();
  const appliedByJobId = new Map(
    apps.applications.map((a) => [String(a.jobId), a.status]),
  );

  const savedJobsHook = useSavedJobs();

  useEffect(() => {
    setKeywordInput(keyword);
  }, [keyword]);

  const updateFilters = useCallback(
    (updates) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, val] of Object.entries(updates)) {
            const clean = typeof val === "string" ? val.trim() : val;
            if (clean) {
              next.set(key, String(clean));
            } else {
              next.delete(key);
            }
          }
          next.set("page", "1");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (debouncedKeyword !== keyword.trim()) {
      updateFilters({ keyword: debouncedKeyword });
    }
  }, [debouncedKeyword, keyword, updateFilters]);

  useEffect(() => {
    let active = true;
    getAvailableCities()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setCities(list);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setJobsState((prev) => ({ ...prev, loading: true, error: null }));

    const params = {
      page,
      limit: PAGE_LIMIT,
      sort,
      ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
      ...(city ? { city } : {}),
      ...(workType ? { workType } : {}),
      ...(workMode ? { workMode } : {}),
    };

    listJobs(params)
      .then(({ jobs, pagination }) => {
        if (!active) return;
        setJobsState({
          jobs: Array.isArray(jobs) ? jobs : [],
          pagination: pagination || {
            page,
            limit: PAGE_LIMIT,
            total: 0,
            pages: 0,
          },
          loading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setJobsState((prev) => ({
          ...prev,
          jobs: [],
          loading: false,
          error: getErrorMessage(err) || "Could not load jobs.",
        }));
      });

    return () => {
      active = false;
    };
  }, [keyword, city, workType, workMode, sort, page, attempt]);

  function goToPage(nextPage) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("page", String(Math.max(1, nextPage)));
      return next;
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function clearFilters() {
    setKeywordInput("");
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateFilters({ keyword: keywordInput.trim() });
  }

  const cityOptions = Array.from(
    new Set([
      ...DEFAULT_CITY_OPTIONS,
      ...(Array.isArray(cities) ? cities.filter(Boolean) : []),
      ...(city ? [city] : []),
    ]),
  ).map((c) => ({ value: c, label: c }));

  const modeOptions = WORK_MODE_OPTIONS.map((m) => ({ value: m, label: m }));

  const activeFilterCount = [city, workType, workMode].filter(Boolean).length;
  const hasKeyword = Boolean(keyword.trim());
  const hasActiveFilters = hasKeyword || activeFilterCount > 0 || sort !== "newest";

  const { jobs, pagination, loading, error } = jobsState;
  const totalCount = pagination?.total ?? jobs.length;
  const totalPages = pagination?.pages || 0;
  const currentUrl = `${location.pathname}${location.search}`;

  const workTypeLabel =
    WORK_TYPE_OPTIONS.find((opt) => opt.value === workType)?.label || workType;

  async function handleToggleSave(targetJob) {
    if (isVisitor) {
      const hasSignedIn = localStorage.getItem("tenawork.hasSignedIn") === "true";
      navigate(buildAuthRedirectPath({ hasSignedIn, returnTo: currentUrl }));
      return;
    }
    const result = await savedJobsHook.toggleSave(targetJob);
    if (result?.authRequired) {
      navigate(
        buildAuthRedirectPath({ hasSignedIn: true, returnTo: currentUrl }),
      );
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      {/* Search band: plain, compact, no decoration */}
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="border-b border-slate-200 pb-5"
      >
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Find a healthcare job
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Open roles at hospitals, clinics and health organizations.
        </p>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="jobs-keyword"
              type="search"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Job title, hospital or specialty"
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
            />
          </div>
          <motion.button
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            type="submit"
            className="h-11 shrink-0 rounded-md bg-teal-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:ring-offset-2"
          >
            Search
          </motion.button>
        </form>
      </motion.section>

      <div className="mt-5 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        {/* Mobile filter toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="jobs-filter-panel"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-700 px-1.5 text-[11px] font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter sidebar */}
        <motion.aside
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: EASE }}
          id="jobs-filter-panel"
          aria-label="Job filters"
          className={`rounded-lg border border-slate-200 bg-white lg:sticky lg:top-20 ${filtersOpen ? "block" : "hidden lg:block"
            }`}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Filters</h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-medium text-teal-700 hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div className="px-4">
            <FilterSection title="Location">
              <RadioGroup
                name="filter-city"
                value={city}
                allLabel="All cities"
                options={cityOptions}
                onChange={(v) => updateFilters({ city: v })}
                scroll
              />
            </FilterSection>

            <FilterSection title="Job type">
              <RadioGroup
                name="filter-work-type"
                value={workType}
                allLabel="All types"
                options={WORK_TYPE_OPTIONS}
                onChange={(v) => updateFilters({ workType: v })}
              />
            </FilterSection>

            <FilterSection title="Work mode">
              <RadioGroup
                name="filter-work-mode"
                value={workMode}
                allLabel="All modes"
                options={modeOptions}
                onChange={(v) => updateFilters({ workMode: v })}
              />
            </FilterSection>
          </div>
        </motion.aside>

        {/* Results */}
        <main className="min-w-0">
          <div className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600" aria-live="polite">
              {loading ? (
                "Loading jobs..."
              ) : (
                <>
                  <span className="font-semibold text-slate-900">
                    {totalCount}
                  </span>{" "}
                  {totalCount === 1 ? "job" : "jobs"}
                  {city ? ` in ${city}` : ""}
                </>
              )}
            </p>

            <div className="flex items-center gap-2">
              <label htmlFor="jobs-sort" className="text-sm text-slate-600">
                Sort by
              </label>
              <select
                id="jobs-sort"
                value={sort}
                onChange={(e) => updateFilters({ sort: e.target.value })}
                className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
              >
                {SORT_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {(hasKeyword || city || workType || workMode) && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center gap-2 pt-3">
                  <AnimatePresence>
                    {hasKeyword && (
                      <Chip
                        removeLabel="Remove keyword filter"
                        onRemove={() => {
                          setKeywordInput("");
                          updateFilters({ keyword: "" });
                        }}
                      >
                        “{keyword.trim()}”
                      </Chip>
                    )}
                    {city && (
                      <Chip
                        removeLabel="Remove city filter"
                        onRemove={() => updateFilters({ city: "" })}
                      >
                        {city}
                      </Chip>
                    )}
                    {workType && (
                      <Chip
                        removeLabel="Remove job type filter"
                        onRemove={() => updateFilters({ workType: "" })}
                      >
                        {workTypeLabel}
                      </Chip>
                    )}
                    {workMode && (
                      <Chip
                        removeLabel="Remove work mode filter"
                        onRemove={() => updateFilters({ workMode: "" })}
                      >
                        {workMode}
                      </Chip>
                    )}
                  </AnimatePresence>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="ml-1 text-xs font-medium text-teal-700 hover:underline"
                  >
                    Clear all
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {isEmployee && savedJobsHook.error && (
            <div className="pt-3">
              <ErrorBanner
                message={`Saved jobs unavailable: ${savedJobsHook.error}`}
                onRetry={savedJobsHook.retry}
              />
            </div>
          )}

          <div className="pt-4">
            {loading ? (
              <div className="space-y-3">
                <LoadingSkeleton count={1} />
                <LoadingSkeleton count={1} />
                <LoadingSkeleton count={1} />
                <LoadingSkeleton count={1} />
              </div>
            ) : error ? (
              <ErrorBanner
                message={error}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            ) : jobs.length === 0 ? (
              <EmptyState
                title={
                  hasActiveFilters
                    ? "No jobs match your filters"
                    : "No open jobs right now"
                }
                message={
                  hasActiveFilters
                    ? "Try a different keyword, or remove a city or work mode filter."
                    : "New healthcare jobs are posted regularly. Check back soon."
                }
                action={
                  hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                    >
                      Reset filters
                    </button>
                  )
                }
              />
            ) : (
              <>
                <motion.ul
                  key={`${keyword}-${city}-${workType}-${workMode}-${sort}-${page}`}
                  variants={FEED_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  className="space-y-3"
                >
                  {jobs.map((job) => {
                    const appliedStatus = isEmployee
                      ? appliedByJobId.get(String(job.id))
                      : null;
                    return (
                      <motion.li
                        key={job.id}
                        variants={CARD_VARIANTS}
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.18 }}
                      >
                        <JobMatchCard
                          job={job}
                          linkState={{ from: currentUrl }}
                          isSaved={
                            isEmployee ? savedJobsHook.isSaved(job.id) : false
                          }
                          onToggleSave={
                            showBookmark ? handleToggleSave : undefined
                          }
                          bookmarkDisabled={
                            isEmployee
                              ? !savedJobsHook.canToggle ||
                              Boolean(
                                savedJobsHook.pendingIds[String(job.id)],
                              )
                              : false
                          }
                          statusBadge={
                            appliedStatus ? (
                              <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                                {appliedStatus}
                              </span>
                            ) : null
                          }
                        />
                      </motion.li>
                    );
                  })}
                </motion.ul>

                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4"
                  >
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={page <= 1}
                      onClick={() => goToPage(page - 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </motion.button>

                    <span className="text-sm text-slate-600">
                      Page{" "}
                      <span className="font-semibold text-slate-900">
                        {page}
                      </span>{" "}
                      of {totalPages}
                    </span>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => goToPage(page + 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </motion.button>
                  </nav>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}