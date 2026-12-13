import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Menu, Search } from "lucide-react";
import ProfileStrengthBar from "@/features/professional/components/ProfileStrengthBar.jsx";
import useEmployeeProfile from "@/features/professional/hooks/useEmployeeProfile";
import useDebounce from "@/hooks/useDebounce";
import { signOut } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";

export default function Topbar({ onMenuOpen }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const isEmployee = user?.role === "EMPLOYEE";
  const { profile } = useEmployeeProfile();

  const [query, setQuery] = useState(() =>
    pathname === "/jobs" ? (params.get("keyword") ?? "") : "",
  );
  const debouncedQuery = useDebounce(query.trim(), 400);
  const [accountOpen, setAccountOpen] = useState(false);
  const inputRef = useRef(null);
  const accountRef = useRef(null);

  function search(keyword) {
    const onJobs = pathname === "/jobs";
    if (!keyword && !onJobs) return;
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

  // Keep input synced when URL keyword changes externally (e.g. Clear filters)
  useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    if (pathname === "/jobs") {
      setQuery(params.get("keyword") ?? "");
    } else {
      setQuery("");
    }
  }, [pathname, params]);

  // Search as the user types, but only while the search box is in use
  useEffect(() => {
    if (document.activeElement === inputRef.current) search(debouncedQuery);
  }, [debouncedQuery]);

  // Close the account menu on outside click or Escape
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

  const name = user?.full_name || user?.email || "Guest";
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function handleLogout() {
    setAccountOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-[#E7EFF7] bg-white px-3 sm:gap-4 lg:px-8">
      <button
        type="button"
        onClick={onMenuOpen}
        aria-label="Open menu"
        className="rounded-lg p-2 text-[#142D4E] hover:bg-[#F5F8FC] lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          search(query.trim());
        }}
        className="flex h-10 min-w-0 max-w-md flex-1 items-center gap-2 rounded-lg bg-[#F5F8FC] px-3 focus-within:ring-2 focus-within:ring-[#18A999]"
      >
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search jobs"
          placeholder="Search jobs"
          className="w-full min-w-0 border-0 bg-transparent text-sm text-[#243247] focus:outline-none focus:ring-0"
        />
      </form>

      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        {isEmployee && (
          <ProfileStrengthBar
            value={profile?.profileCompletion ?? user?.profileCompletion ?? null}
          />
        )}

        <button
          type="button"
          aria-label="Notifications"
          className="rounded-lg p-2 text-[#142D4E] hover:bg-[#F5F8FC]"
        >
          <Bell className="h-5 w-5" />
        </button>

        <div ref={accountRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-expanded={accountOpen}
            aria-label="Account menu"
            className="flex items-center gap-1.5 rounded-full p-0.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#142D4E] text-xs font-bold text-white">
              {initials}
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-500 sm:block" />
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-[#E7EFF7] bg-white p-2 shadow-lg">
              <div className="border-b border-[#E7EFF7] px-3 pb-3 pt-2">
                <p className="truncate text-sm font-bold text-[#142D4E]">
                  {name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {profile?.clinical_specialty ||
                    user?.clinical_specialty ||
                    user?.specialty ||
                    "Specialty not set"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
