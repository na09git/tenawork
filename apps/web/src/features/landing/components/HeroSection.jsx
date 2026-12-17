import { useEffect, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Stethoscope,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DEFAULT_CITY_OPTIONS } from "@/features/professional/constants/preferenceOptions";
import { getAvailableCities } from "@/services/jobService";
import { getPublicStats } from "@/services/statService";
import MetricsMarquee from "./MetricsMarque";

const FALLBACK_METRICS = [
  {
    key: "hospitals",
    icon: Building2,
    value: "315+",
    label: "Verified Hospitals",
  },
  {
    key: "professionals",
    icon: Users,
    value: "4,820+",
    label: "Healthcare Professionals",
  },
  {
    key: "placements",
    icon: CheckCircle2,
    value: "1,200+",
    label: "Clinical Placements",
  },
  { key: "jobs", icon: Briefcase, value: "98.4%", label: "Match Accuracy" },
];

export default function HeroSection() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [city, setCity] = useState("");
  const [cities, setCities] = useState(DEFAULT_CITY_OPTIONS);
  const [metrics, setMetrics] = useState(FALLBACK_METRICS);

  useEffect(() => {
    let active = true;

    getAvailableCities()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setCities(list);
        }
      })
      .catch(() => {});

    getPublicStats()
      .then((stats) => {
        if (!active || !stats) return;
        setMetrics([
          {
            key: "hospitals",
            icon: Building2,
            value: Number(stats.verifiedHospitals ?? 0).toLocaleString(),
            label: "Verified Hospitals",
          },
          {
            key: "professionals",
            icon: Users,
            value: Number(stats.healthcareProfessionals ?? 0).toLocaleString(),
            label: "Healthcare Professionals",
          },
          {
            key: "placements",
            icon: CheckCircle2,
            value: Number(stats.clinicalPlacements ?? 0).toLocaleString(),
            label: "Clinical Placements",
          },
          {
            key: "jobs",
            icon: Briefcase,
            value: Number(stats.activeJobs ?? 0).toLocaleString(),
            label: "Active Clinical Roles",
          },
        ]);
      })
      .catch(() => {
        // Keep FALLBACK_METRICS if request fails
      });

    return () => {
      active = false;
    };
  }, []);

  function handleSearch(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (city) params.set("city", city);
    const qs = params.toString();
    navigate(`/jobs${qs ? `?${qs}` : ""}`);
  }

  return (
    <div className="bg-[#F5F8FC]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E7EFF7] bg-gradient-to-b from-[#F5F8FC] via-[#F5F8FC] to-white px-5 pb-14 pt-10 sm:px-8 lg:px-12 lg:pb-20 lg:pt-16">
        {/* Right-Side Ambient Background Glow (Spans behind right column on desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 hidden h-[560px] w-[560px] rounded-full bg-gradient-to-bl from-[#18A999]/14 via-[#E6F7F5]/60 to-transparent blur-3xl lg:block"
        />

        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-12 lg:gap-8">
          {/* LEFT COLUMN: Pill Badge, Headline, Subheadline & Pill Search Bar */}
          <div className="relative z-10 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E6F7F5] px-3.5 py-1.5 text-xs font-semibold text-[#18A999]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#18A999]" />
              Connect • Heal • Grow
            </div>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#142D4E] sm:text-5xl lg:text-[3.35rem]">
              Connecting Healthcare Talent with Leading Institutions
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#243247]/80 sm:text-lg">
              Bidirectional AI matching helping doctors, nurses, and specialists
              discover verified clinical roles while hospitals hire faster.
            </p>

            {/* Single-Line Pill Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-8 flex flex-col gap-2 rounded-2xl border border-[#E7EFF7] bg-white p-2 shadow-[0_12px_32px_rgba(20,45,78,0.06)] sm:flex-row sm:items-center sm:rounded-full sm:p-1.5 sm:pl-4"
            >
              {/* Specialty / Role Input */}
              <label className="flex flex-1 items-center gap-2.5 py-2 sm:py-0">
                <Stethoscope className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  aria-label="What specialty or clinical role are you looking for?"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="What specialty or clinical role are you looking for?"
                  className="w-full border-0 bg-transparent text-xs text-[#243247] placeholder:text-slate-400 focus:outline-none focus:ring-0 sm:text-sm"
                />
              </label>

              <div className="hidden h-5 w-px bg-[#E7EFF7] sm:block" />

              {/* Location Dropdown */}
              <div className="relative flex items-center border-t border-[#E7EFF7] py-2 sm:w-36 sm:border-t-0 sm:px-2 sm:py-0">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                <select
                  aria-label="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full appearance-none border-0 bg-transparent pl-2 pr-6 text-xs font-medium text-slate-500 focus:outline-none focus:ring-0 sm:text-sm"
                >
                  <option value="">Location</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
              </div>

              {/* Teal Pill Submit Button */}
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18A999] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#149385] sm:rounded-full sm:text-sm"
              >
                Find Opportunities
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* RIGHT COLUMN: AkilConnect-Style Layered Decorative Backdrop + Staggered Cards */}
          <div className="relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
            {/* AkilConnect-inspired soft layered background stage */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-5 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#E8F0FF] via-[#F4F7FF] to-[#E8F7F5]"
            >
              {/* Soft ambient color layers */}
              <div className="hero-bg-motion animate-hero-blob absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#AFC2FF]/75 blur-3xl" />
              <div className="hero-bg-motion animate-hero-blob-reverse absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-[#8FE0D2]/70 blur-3xl" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="hero-bg-motion animate-hero-pulse h-[460px] w-[460px] rounded-full bg-[#83E1D2]/60 blur-3xl" />
              </div>

              {/* Slowly rotating dashed orbit and floating ambient dots */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="hero-bg-motion animate-hero-orbit relative aspect-square w-[min(94%,440px)] rounded-full border-2 border-dashed border-[#6F88C1]/65">
                  <span className="absolute left-1/2 top-0 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#18A999] shadow-[0_0_24px_9px_rgba(24,169,153,0.55)]" />
                </div>
              </div>
              <span className="hero-bg-motion animate-hero-dot absolute left-[22%] top-[24%] h-2.5 w-2.5 rounded-full bg-[#18A999]/70" />
              <span className="hero-bg-motion animate-hero-dot absolute right-[19%] top-[37%] h-2 w-2 rounded-full bg-[#8299D0]/75 [animation-delay:-2.5s]" />
              <span className="hero-bg-motion animate-hero-dot absolute bottom-[22%] left-[36%] h-1.5 w-1.5 rounded-full bg-[#18A999]/65 [animation-delay:-5s]" />

              {/* Large translucent decorative circles */}
              <div className="hero-bg-motion animate-hero-ring absolute -right-10 top-10 h-64 w-64 rounded-full border-[35px] border-white/55" />
              <div className="hero-bg-motion animate-hero-ring-reverse absolute -bottom-20 left-8 h-72 w-72 rounded-full border-[30px] border-[#AFC2FF]/55" />

              {/* Subtle ambient highlight */}
              <div className="absolute inset-0 bg-gradient-to-t from-white/20 via-transparent to-white/40" />
            </div>

            {/* Foreground Staggered 2x2 Bidirectional Match Collage */}
            <div className="relative z-10 grid grid-cols-1 gap-4 p-2 sm:grid-cols-12 sm:items-center">
              {/* Top-Left: Dr. Amina Vance Card */}
              <div className="relative rounded-2xl border border-[#E7EFF7] bg-white p-4 text-center shadow-[0_14px_34px_rgba(20,45,78,0.08)] sm:col-span-6">
                <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#18A999] text-white shadow-xs">
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </span>

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#E7EFF7] bg-[#E6F7F5] font-display text-base font-bold text-[#142D4E]">
                  AV
                </div>

                <p className="mt-2.5 font-display text-sm font-bold text-[#142D4E]">
                  Dr. Amina Vance
                </p>
                <p className="text-[11px] font-medium text-slate-400">
                  MD • Cardiologist
                </p>

                <div className="mt-3 flex items-center justify-center gap-1.5">
                  <span className="rounded bg-[#E6F7F5] px-2 py-0.5 text-[10px] font-bold text-[#18A999]">
                    98% Match
                  </span>
                  <span className="rounded bg-[#F5F8FC] px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    8+ Yrs Exp
                  </span>
                </div>
              </div>

              {/* Top-Right: St. Jude Medical Center Pill + Curved Arrow */}
              <div className="flex flex-col items-center sm:col-span-6">
                <div className="flex w-full items-center gap-2.5 rounded-xl border border-[#E7EFF7] bg-white/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xs">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F5F8FC] text-[#142D4E]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <span className="truncate text-xs font-bold text-[#142D4E]">
                    St. Jude Medical Center
                  </span>
                </div>

                {/* Curved Arrow pointing down toward Dr. Marcus Chen */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 60 44"
                  fill="none"
                  className="mt-2 hidden h-10 w-14 text-[#18A999] sm:block"
                >
                  <path
                    d="M36 4 C 42 18, 36 30, 22 38"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <path
                    d="M21 31 L 20 39 L 28 38"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Bottom-Left: Curved Arrow + City Health Network Pill */}
              <div className="flex flex-col items-center sm:col-span-6">
                {/* Curved Arrow pointing up toward Dr. Amina Vance */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 60 44"
                  fill="none"
                  className="mb-2 hidden h-10 w-14 text-[#18A999] sm:block"
                >
                  <path
                    d="M24 40 C 18 26, 24 14, 38 6"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <path
                    d="M39 13 L 40 5 L 32 6"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                <div className="flex w-full items-center gap-2.5 rounded-xl border border-[#E7EFF7] bg-white/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xs">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F5F8FC] text-[#142D4E]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <span className="truncate text-xs font-bold text-[#142D4E]">
                    City Health Network
                  </span>
                </div>
              </div>

              {/* Bottom-Right: Dr. Marcus Chen Card */}
              <div className="relative rounded-2xl border border-[#E7EFF7] bg-white p-4 text-center shadow-[0_14px_34px_rgba(20,45,78,0.08)] sm:col-span-6">
                <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#18A999] text-white shadow-xs">
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </span>

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#E7EFF7] bg-[#142D4E] font-display text-base font-bold text-white">
                  MC
                </div>

                <p className="mt-2.5 font-display text-sm font-bold text-[#142D4E]">
                  Dr. Marcus Chen
                </p>
                <p className="text-[11px] font-medium text-slate-400">
                  MD • ER Specialist
                </p>

                <div className="mt-3 flex items-center justify-center gap-1.5">
                  <span className="rounded bg-[#E6F7F5] px-2 py-0.5 text-[10px] font-bold text-[#18A999]">
                    97% Match
                  </span>
                  <span className="rounded bg-[#F5F8FC] px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    Trauma Level I
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MetricsMarquee items={metrics} />
    </div>
  );
}
