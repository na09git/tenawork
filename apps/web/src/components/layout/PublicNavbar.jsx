import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Globe, Menu, X } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";

const NAV_LINKS = [
  { label: "Find Opportunities", to: "/jobs" },
  { label: "Browse Hospitals", to: "/hospitals" },
  { label: "AI Matching", href: "/#ai-matching" },
  { label: "About NTS", href: "/#about-nts" },
];

export default function PublicNavbar({ onAuthOpen }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lang, setLang] = useState("EN");

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7EFF7] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        {/* Left: TenaWork Logo + Subtitle */}
        <Link
          to="/"
          aria-label="TenaWork home"
          className="flex shrink-0 items-center gap-2.5"
        >
          <TenaWorkLogo />
          <div className="leading-none">
            <span className="block font-display text-base font-extrabold tracking-tight text-[#142D4E]">
              TenaWork
            </span>
          </div>
        </Link>

        {/* Center: Desktop Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                to={item.to}
                className="text-xs font-semibold text-[#243247]/80 transition hover:text-[#18A999]"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="text-xs font-semibold text-[#243247]/80 transition hover:text-[#18A999]"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        {/* Right: Language Selector + Auth Action Buttons */}
        <div className="hidden items-center gap-3 lg:flex">
          {/* Language Pill */}
          <button
            type="button"
            onClick={() => setLang(lang === "EN" ? "AM" : "EN")}
            aria-label="Switch language"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E7EFF7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#243247] transition hover:bg-[#F5F8FC]"
          >
            <Globe className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang}</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          {/* Log In */}
          {onAuthOpen ? (
            <button
              type="button"
              onClick={() => onAuthOpen("login")}
              className="px-2 py-1.5 text-xs font-semibold text-[#243247] transition hover:text-[#18A999]"
            >
              Log In
            </button>
          ) : (
            <Link
              to="/login"
              className="px-2 py-1.5 text-xs font-semibold text-[#243247] transition hover:text-[#18A999]"
            >
              Log In
            </Link>
          )}

          {/* Sign Up as Clinician (Outlined Button) */}
          <Link
            to="/register?role=PROFESSIONAL"
            className="rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] shadow-2xs transition hover:border-[#142D4E]/30 hover:bg-[#F5F8FC]"
          >
            Sign Up as Clinician
          </Link>

          {/* Hire Talent (Solid Deep Navy Button) */}
          <Link
            to="/register?role=EMPLOYER"
            className="rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#142D4E]/90"
          >
            Hire Talent
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7EFF7] text-[#142D4E] lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E7EFF7] bg-white px-5 py-4 lg:hidden">
          <nav className="flex flex-col gap-3">
            {NAV_LINKS.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-1 text-sm font-semibold text-[#243247]"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="py-1 text-sm font-semibold text-[#243247]"
                >
                  {item.label}
                </a>
              ),
            )}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#E7EFF7] pt-4">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="w-full rounded-lg border border-[#E7EFF7] py-2 text-center text-xs font-semibold text-[#243247]"
            >
              Log In
            </Link>
            <Link
              to="/register?role=PROFESSIONAL"
              onClick={() => setMobileOpen(false)}
              className="w-full rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] py-2 text-center text-xs font-semibold text-[#142D4E]"
            >
              Sign Up as Clinician
            </Link>
            <Link
              to="/register?role=EMPLOYER"
              onClick={() => setMobileOpen(false)}
              className="w-full rounded-lg bg-[#142D4E] py-2 text-center text-xs font-semibold text-white"
            >
              Hire Talent
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
