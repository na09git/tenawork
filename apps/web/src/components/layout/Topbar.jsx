import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  Building2,
  ChevronDown,
  Loader2,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useEmployerProfile } from "@/features/employer/hooks/useEmployerProfile.js";
import TopbarMessageControls from "@/features/messaging/components/TopbarMessageControls.jsx";
import ProfileStrengthBar from "@/features/professional/components/ProfileStrengthBar.jsx";
import useEmployeeProfile from "@/features/professional/hooks/useEmployeeProfile";
import useDebounce from "@/hooks/useDebounce";
import { getErrorMessage } from "@/services/apiClient.js";
import { signOut } from "@/services/authService";
import { globalSearch } from "@/services/searchService.js";
import { useAuthStore } from "@/store/useAuthStore";
import { resolveProfilePhotoUrl } from "@/utils/profilePhoto.js";

export function computeEmployerProfileCompletion(profile, notFound = false) {
  if (!profile) {
    return notFound ? 0 : null;
  }
  const fields = [
    profile.company_name,
    profile.location,
    profile.institution_type,
  ];
  const filled = fields.filter(
    (val) => typeof val === "string" && val.trim().length > 0,
  ).length;
  return Math.round((filled / fields.length) * 100);
}

export function getSearchPlaceholder(role) {
  if (role === "EMPLOYER") return "Search jobs, applicants, candidates...";
  if (role === "ADMIN") return "Search verifications, active jobs...";
  return "Search jobs, applications, saved...";
}

function getInitials(name) {
  if (!name) return "TN";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Topbar({
  onMenuOpen,
  showBrand = false,
  navLinks = [],
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const user = useAuthStore((state) => state.user);

  const role = user?.role || "";
  const isEmployee = role === "EMPLOYEE";
  const isEmployer = role === "EMPLOYER";
  const isAdmin = role === "ADMIN";
  const onJobs = pathname === "/jobs";

  const { profile: employeeProfile } = useEmployeeProfile();
  const { profile: employerProfile, notFound: employerNotFound } =
    useEmployerProfile();

  const [query, setQuery] = useState(() =>
    onJobs && isEmployee ? (params.get("keyword") ?? "") : "",
  );
  const debouncedQuery = useDebounce(query.trim(), 300);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchState, setSearchState] = useState({
    loading: false,
    error: null,
    groups: [],
  });
  const [accountOpen, setAccountOpen] = useState(false);
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);

  const inputRef = useRef(null);
  const searchRef = useRef(null);
  const accountRef = useRef(null);
  const searchReqRef = useRef(0);
  const profilePhotoUrl = resolveProfilePhotoUrl(user?.photo, user?.updated_at);

  function searchJobsPage(keyword) {
    if (!isEmployee) return;
    if (!keyword && !onJobs) return;
    if (onJobs && (params.get("keyword") ?? "") === keyword) return;

    const nextParams = new URLSearchParams(onJobs ? params : undefined);
    if (keyword) {
      nextParams.set("keyword", keyword);
    } else {
      nextParams.delete("keyword");
    }
    nextParams.set("page", "1");
    const qs = nextParams.toString();
    navigate(`/jobs${qs ? `?${qs}` : ""}`, { replace: onJobs });
  }

  // Keep /jobs keyword synced when employee types in Topbar while on /jobs
  useEffect(() => {
    if (!isEmployee) return;
    if (document.activeElement === inputRef.current) return;
    setQuery(onJobs ? (params.get("keyword") ?? "") : "");
  }, [isEmployee, onJobs, params]);

  useEffect(() => {
    if (!isEmployee || !onJobs) return;
    if (document.activeElement === inputRef.current) {
      searchJobsPage(debouncedQuery);
    }
  }, [debouncedQuery, isEmployee, onJobs]);

  // Execute global search for dropdown results across all authenticated roles
  useEffect(() => {
    if (!role || debouncedQuery.length < 2) {
      setSearchState({ loading: false, error: null, groups: [] });
      return;
    }

    const reqId = ++searchReqRef.current;
    setSearchState((prev) => ({ ...prev, loading: true, error: null }));

    globalSearch(debouncedQuery, { limit: 5 })
      .then((res) => {
        if (searchReqRef.current !== reqId) return;
        setSearchState({
          loading: false,
          error: null,
          groups: Array.isArray(res?.groups) ? res.groups : [],
        });
      })
      .catch((err) => {
        if (searchReqRef.current !== reqId) return;
        setSearchState({
          loading: false,
          error: getErrorMessage(err) || "Search failed.",
          groups: [],
        });
      });
  }, [debouncedQuery, role]);

  // Close menus on outside click or Escape
  useEffect(() => {
    if (!accountOpen && !searchOpen) return undefined;
    const onPointer = (e) => {
      if (accountOpen && !accountRef.current?.contains(e.target)) {
        setAccountOpen(false);
      }
      if (searchOpen && !searchRef.current?.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen, searchOpen]);

  // Close search dropdown on route change
  useEffect(() => {
    setSearchOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    setProfilePhotoFailed(false);
  }, [profilePhotoUrl]);

  const displayName = isEmployer
    ? employerProfile?.company_name?.trim() ||
      user?.company_name?.trim() ||
      user?.full_name ||
      user?.email ||
      "Employer"
    : user?.full_name || user?.email || "Guest";
  const accountName = user?.full_name?.trim() || user?.email || displayName;

  const subtitle = isEmployer
    ? "Employer account"
    : isAdmin
      ? "Administrator"
      : employeeProfile?.clinical_specialty ||
        user?.clinical_specialty ||
        user?.specialty ||
        "Healthcare Professional";

  const initials = getInitials(accountName);
  const employerStrength = isEmployer
    ? computeEmployerProfileCompletion(employerProfile, employerNotFound)
    : null;

  async function handleLogout() {
    setAccountOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    if (isEmployee) {
      setSearchOpen(false);
      searchJobsPage(trimmed);
      return;
    }

    const firstHref = searchState.groups?.[0]?.items?.[0]?.href;
    if (firstHref) {
      setSearchOpen(false);
      navigate(firstHref);
    } else {
      setSearchOpen(true);
    }
  }

  const showDropdown =
    searchOpen && query.trim().length >= 2 && Boolean(role);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-[#E7EFF7] bg-white px-3 sm:gap-4 lg:px-8">
      {onMenuOpen && (
        <button
          type="button"
          onClick={onMenuOpen}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[#142D4E] hover:bg-[#F5F8FC] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {showBrand && (
        <div className="flex shrink-0 items-center gap-4">
          <Link to="/" aria-label="TenaWork home">
            <TenaWorkLogo className="h-7" />
          </Link>
          {navLinks.length > 0 && (
            <nav aria-label="Workspace navigation" className="hidden items-center gap-2 md:flex">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      isActive
                        ? "bg-[#DDF5F0] text-[#0F6E64]"
                        : "text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
                    }`
                  }
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>
      )}

      {/* Global Search */}
      <div ref={searchRef} className="relative min-w-0 max-w-md flex-1">
        <form
          role="search"
          onSubmit={handleSearchSubmit}
          className="flex h-10 w-full items-center gap-2 rounded-lg bg-[#F5F8FC] px-3 focus-within:ring-2 focus-within:ring-[#18A999]"
        >
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            aria-label="Global search"
            placeholder={getSearchPlaceholder(role)}
            className="w-full min-w-0 border-0 bg-transparent text-sm text-[#243247] placeholder:text-slate-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSearchOpen(false);
                if (isEmployee && onJobs) searchJobsPage("");
              }}
              aria-label="Clear search"
              className="rounded p-0.5 text-slate-400 hover:text-[#142D4E]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </form>

        {showDropdown && (
          <div
            role="region"
            aria-label="Global search results"
            className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-[#E7EFF7] bg-white shadow-xl"
          >
            {searchState.loading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#18A999]" aria-hidden="true" />
                <span>Searching...</span>
              </div>
            ) : searchState.error ? (
              <p className="px-4 py-5 text-center text-xs text-red-600">
                {searchState.error}
              </p>
            ) : searchState.groups.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-xs font-semibold text-[#142D4E]">
                  No results for &ldquo;{query.trim()}&rdquo;
                </p>
                {isEmployee && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      searchJobsPage(query.trim());
                    }}
                    className="mt-2 text-xs font-bold text-[#0F766E] hover:underline"
                  >
                    Search all open jobs
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E7EFF7]">
                {searchState.groups.map((group) => (
                  <div key={group.key} className="py-2">
                    <p className="px-4 py-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                      {group.label}
                    </p>
                    {group.items.map((item) => (
                      <button
                        key={`${group.key}-${item.id}`}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(item.href);
                        }}
                        className="flex w-full flex-col px-4 py-2 text-left transition hover:bg-[#F5F8FC]"
                      >
                        <span className="truncate text-xs font-bold text-[#142D4E]">
                          {item.title}
                        </span>
                        {item.subtitle && (
                          <span className="truncate text-[11px] text-slate-500">
                            {item.subtitle}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ))}
                {isEmployee && (
                  <div className="bg-[#F5F8FC]/60 px-4 py-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        searchJobsPage(query.trim());
                      }}
                      className="text-xs font-bold text-[#0F766E] hover:underline"
                    >
                      View all job results for &ldquo;{query.trim()}&rdquo;
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right controls: Profile strength bar, Message notifications, Account */}
      <div className="ml-auto flex items-center gap-1 sm:gap-2.5">
        {isEmployee && (
          <ProfileStrengthBar
            value={
              employeeProfile?.profileCompletion ?? user?.profileCompletion ?? null
            }
            to="/pro/preferences"
            label="Profile strength"
          />
        )}

        {isEmployer && (
          <ProfileStrengthBar
            value={employerStrength}
            to="/employer/profile"
            label="Institution profile"
            ariaLabelPrefix="Institution profile strength"
          />
        )}

        {isEmployee && <TopbarMessageControls messagesPath="/pro/messages" />}
        {isEmployer && (
          <TopbarMessageControls messagesPath="/employer/messages" isEmployer />
        )}

        <div ref={accountRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-expanded={accountOpen}
            aria-label="Account menu"
            className="flex items-center gap-2 rounded-full p-0.5 sm:rounded-lg sm:px-1.5 sm:py-1 sm:hover:bg-[#F5F8FC]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#142D4E] text-xs font-bold text-white">
              {profilePhotoUrl && !profilePhotoFailed ? (
                <img
                  src={profilePhotoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setProfilePhotoFailed(true)}
                />
              ) : (
                initials
              )}
            </span>
            <span className="hidden max-w-[140px] truncate text-xs font-semibold text-[#142D4E] xl:block">
              {accountName}
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-500 sm:block" aria-hidden="true" />
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-[#E7EFF7] bg-white p-2 shadow-lg">
              <div className="border-b border-[#E7EFF7] px-3 pb-3 pt-2">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {accountName}
                </p>
                <p className="truncate text-xs text-slate-500">{subtitle}</p>
              </div>

              {isEmployee && (
                <Link
                  to="/pro/profile"
                  onClick={() => setAccountOpen(false)}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
                >
                  <User className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  Profile
                </Link>
              )}

              {isEmployer && (
                <Link
                  to="/employer/profile"
                  onClick={() => setAccountOpen(false)}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
                >
                  <Building2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  Institution profile
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
