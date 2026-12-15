import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useEmployerProfile } from "@/features/employer/hooks/useEmployerProfile.js";
import { signOut } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";

const NAV_LINKS = [
  { label: "Find Opportunities", to: "/jobs" },
  { label: "Browse Hospitals", to: "/hospitals" },
  { label: "AI Matching", href: "/#ai-matching" },
  { label: "About NTS", href: "/#about-nts" },
];

const DESKTOP_LINK =
  "text-xs font-semibold text-[#243247]/80 transition hover:text-[#18A999]";
const MOBILE_LINK =
  "block border-b border-[#E7EFF7] py-4 text-base font-semibold text-[#243247] active:text-[#18A999]";
const BAR =
  "absolute left-0 h-0.5 w-5 rounded-full bg-current transition-all duration-300 ease-in-out motion-reduce:transition-none";

function NavItem({ item, className, onClick }) {
  return item.to ? (
    <Link to={item.to} className={className} onClick={onClick}>
      {item.label}
    </Link>
  ) : (
    <a href={item.href} className={className} onClick={onClick}>
      {item.label}
    </a>
  );
}

export function resolveNavbarAuthState({
  authInitialized = false,
  user = null,
  token = null,
  employerProfile = null,
} = {}) {
  const isLoggedIn = Boolean(authInitialized && user && token);
  const isEmployee = isLoggedIn && user?.role === "EMPLOYEE";
  const isEmployer = isLoggedIn && user?.role === "EMPLOYER";
  const isAdmin = isLoggedIn && user?.role === "ADMIN";

  const dashboardTo = isEmployee
    ? "/pro/dashboard"
    : isEmployer
      ? "/employer/dashboard"
      : isAdmin
        ? "/admin/verifications"
        : null;

  const userLabel = isLoggedIn
    ? isEmployer
      ? employerProfile?.company_name?.trim() ||
        user?.company_name?.trim() ||
        user?.full_name ||
        user?.email ||
        ""
      : user?.full_name || user?.email || ""
    : "";

  return {
    authInitialized: Boolean(authInitialized),
    isLoggedIn,
    isEmployee,
    isEmployer,
    isAdmin,
    dashboardTo,
    userLabel,
  };
}

export function PublicNavbarAuthActions({
  authInitialized,
  isLoggedIn,
  userLabel,
  dashboardTo,
  onLogout,
  mobile = false,
  onNavigate,
}) {
  if (!authInitialized) {
    return mobile ? (
      <div
        aria-hidden="true"
        data-testid="navbar-auth-loading"
        className="h-11 w-full animate-pulse rounded-lg bg-[#F5F8FC]"
      />
    ) : (
      <div
        aria-hidden="true"
        data-testid="navbar-auth-loading"
        className="h-9 w-44 animate-pulse rounded-lg bg-[#F5F8FC]"
      />
    );
  }

  if (isLoggedIn) {
    if (mobile) {
      return (
        <>
          {userLabel && (
            <p
              title={userLabel}
              className="truncate rounded-lg bg-[#F5F8FC] px-3.5 py-2.5 text-center text-xs font-semibold text-[#142D4E]"
            >
              {userLabel}
            </p>
          )}
          {dashboardTo && (
            <Link
              to={dashboardTo}
              onClick={onNavigate}
              className="w-full rounded-lg bg-[#142D4E] py-3 text-center text-sm font-semibold text-white"
            >
              Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-lg border border-[#E7EFF7] py-3 text-center text-sm font-semibold text-[#142D4E]"
          >
            Log out
          </button>
        </>
      );
    }

    return (
      <>
        {userLabel && (
          <span
            title={userLabel}
            className="max-w-[180px] truncate rounded-full bg-[#F5F8FC] px-3 py-1.5 text-xs font-semibold text-[#142D4E]"
          >
            {userLabel}
          </span>
        )}
        {dashboardTo && (
          <Link
            to={dashboardTo}
            className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#18a999]"
          >
            Dashboard
          </Link>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] transition hover:border-red-300 hover:text-red-700"
        >
          Log out
        </button>
      </>
    );
  }

  if (mobile) {
    return (
      <>
        <Link
          to="/login"
          onClick={onNavigate}
          className="w-full rounded-lg border border-[#E7EFF7] py-3 text-center text-sm font-semibold text-[#243247]"
        >
          Log In
        </Link>
        <Link
          to="/register?role=EMPLOYEE"
          onClick={onNavigate}
          className="w-full rounded-lg bg-[#F5F8FC] py-3 text-center text-sm font-semibold text-[#142D4E]"
        >
          Sign Up as Clinician
        </Link>
        <Link
          to="/register?role=EMPLOYER"
          onClick={onNavigate}
          className="w-full rounded-lg bg-[#18A999] py-3 text-center text-sm font-semibold text-white"
        >
          Hire Talent
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        to="/login"
        className="px-2 py-1.5 text-xs font-semibold text-[#243247] transition hover:text-[#18A999]"
      >
        Log In
      </Link>
      <Link
        to="/register?role=EMPLOYEE"
        className="rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] transition hover:border-[#142D4E]/30 hover:bg-[#F5F8FC]"
      >
        Sign Up as Clinician
      </Link>
      <Link
        to="/register?role=EMPLOYER"
        className="rounded-lg bg-[#18A999] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142D4E]/90"
      >
        Hire Talent
      </Link>
    </>
  );
}

export default function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const authInitialized = useAuthStore((s) => s.authInitialized);
  const { profile: employerProfile } = useEmployerProfile();

  const authState = resolveNavbarAuthState({
    authInitialized,
    user,
    token,
    employerProfile,
  });

  const closeMenu = () => setMobileOpen(false);

  async function handleLogout() {
    closeMenu();
    await signOut();
  }

  // While open: lock page scroll, close on Escape or when the screen gets wide
  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const previousOverflow = document.body.style.overflow;
    const onKey = (e) => e.key === "Escape" && closeMenu();
    const onResize = (e) => e.matches && closeMenu();

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7EFF7] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <Link
          to="/"
          aria-label="TenaWork home"
          onClick={closeMenu}
          className="flex shrink-0 items-center gap-2.5"
        >
          <TenaWorkLogo />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <NavItem key={item.label} item={item} className={DESKTOP_LINK} />
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <PublicNavbarAuthActions
            authInitialized={authState.authInitialized}
            isLoggedIn={authState.isLoggedIn}
            userLabel={authState.userLabel}
            dashboardTo={authState.dashboardTo}
            onLogout={handleLogout}
          />
        </div>

        {/* Hamburger that morphs into an X */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E7EFF7] text-[#142D4E] lg:hidden"
        >
          <span aria-hidden="true" className="relative block h-3.5 w-5">
            <span
              className={`${BAR} ${mobileOpen ? "top-1.5 rotate-45" : "top-0"}`}
            />
            <span
              className={`${BAR} top-1.5 ${mobileOpen ? "opacity-0" : "opacity-100"}`}
            />
            <span
              className={`${BAR} ${mobileOpen ? "top-1.5 -rotate-45" : "top-3"}`}
            />
          </span>
        </button>
      </div>

      {/* Dimmed backdrop */}
      <div
        aria-hidden="true"
        onClick={closeMenu}
        className={`absolute inset-x-0 top-full h-screen bg-[#142D4E]/40 transition-all duration-300 motion-reduce:transition-none lg:hidden ${mobileOpen ? "visible opacity-100" : "invisible opacity-0"
          }`}
      />

      {/* Menu panel: overlays the page and unrolls from under the bar */}
      <div
        id="mobile-menu"
        className={`absolute inset-x-0 top-full grid bg-white shadow-xl transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none lg:hidden ${mobileOpen ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
          }`}
      >
        <div className="overflow-hidden">
          <div
            className={`max-h-[calc(100dvh-4rem)] overflow-y-auto px-5 pb-6 transition-all duration-300 motion-reduce:transition-none ${mobileOpen
              ? "translate-y-0 opacity-100 delay-75"
              : "-translate-y-3 opacity-0"
              }`}
          >
            <nav aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <NavItem
                  key={item.label}
                  item={item}
                  className={MOBILE_LINK}
                  onClick={closeMenu}
                />
              ))}
            </nav>

            <div className="mt-5 flex flex-col gap-3">
              <PublicNavbarAuthActions
                mobile
                authInitialized={authState.authInitialized}
                isLoggedIn={authState.isLoggedIn}
                userLabel={authState.userLabel}
                dashboardTo={authState.dashboardTo}
                onLogout={handleLogout}
                onNavigate={closeMenu}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
