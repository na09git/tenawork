import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Building2, ChevronDown, LogOut, Menu, User } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import TopbarMessageControls from "@/features/messaging/components/TopbarMessageControls.jsx";
import { signOut } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";
import useEmployerProfile from "../hooks/useEmployerProfile.js";

export function getEmployerPageTitle(pathname = "") {
  if (pathname.startsWith("/employer/jobs/new")) return "Post a job";
  if (/^\/employer\/jobs\/[^/]+\/edit/.test(pathname)) return "Edit job";
  if (/^\/employer\/jobs\/[^/]+\/applications/.test(pathname)) return "Applicants";
  if (pathname.startsWith("/employer/jobs")) return "Job postings";
  if (pathname.startsWith("/employer/matches")) return "AI matching";
  if (pathname.startsWith("/employer/candidates/")) return "Candidate profile";
  if (pathname.startsWith("/employer/messages")) return "Messages";
  if (pathname.startsWith("/employer/verification")) return "Verification";
  if (pathname.startsWith("/employer/profile")) return "Institution profile";
  return "Overview";
}

export default function EmployerTopbar({ onMenuOpen }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);
  const { profile } = useEmployerProfile();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (e) =>
      !accountRef.current?.contains(e.target) && setAccountOpen(false);
    const onKey = (e) => e.key === "Escape" && setAccountOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  const pageTitle = getEmployerPageTitle(pathname);
  const displayName =
    profile?.company_name ||
    user?.company_name ||
    user?.full_name ||
    user?.email ||
    "Account";

  async function handleLogout() {
    setAccountOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E7EFF7] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          aria-label="TenaWork home"
          className="inline-flex items-center lg:hidden"
        >
          <TenaWorkLogo className="h-7" />
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="hidden items-center gap-1.5 text-xs text-slate-500 lg:flex"
        >
          <span>Employer workspace</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#142D4E]">{pageTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3">
        <TopbarMessageControls
          messagesPath="/employer/messages"
          isEmployer
        />

        <div ref={accountRef} className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-expanded={accountOpen}
            aria-label="Account menu"
            className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#142D4E] transition hover:bg-[#F5F8FC]"
          >
            <User className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span className="max-w-[160px] truncate">{displayName}</span>
            <ChevronDown
              className="h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-[#E7EFF7] bg-white p-2 shadow-lg">
              <div className="border-b border-[#E7EFF7] px-3 pb-3 pt-2">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {displayName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  Employer account
                </p>
              </div>
              <Link
                to="/employer/profile"
                onClick={() => setAccountOpen(false)}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
              >
                <Building2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                Institution profile
              </Link>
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

        <button
          type="button"
          onClick={onMenuOpen}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[#142D4E] transition hover:bg-[#F5F8FC] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
