import { Link, NavLink } from "react-router-dom";
import { Briefcase, Home, MessageSquare, Sparkle } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useAuthStore } from "@/store/useAuthStore";

export const EMPLOYER_LINKS = [
  { label: "Overview", to: "/employer/dashboard", icon: Home },
  { label: "Job postings", to: "/employer/jobs", icon: Briefcase },
  { label: "AI matching", to: "/employer/matches", icon: Sparkle },
  { label: "Messages", to: "/employer/messages", icon: MessageSquare },
];

const ITEM_CLASS =
  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors";

const linkClass = ({ isActive }) =>
  `${ITEM_CLASS} ${
    isActive
      ? "bg-[#E8F0F7] font-bold text-[#142D4E]"
      : "font-medium text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
  }`;

export default function EmployerSidebar({ onNavigate }) {
  const user = useAuthStore((state) => state.user);
  if (user?.role !== "EMPLOYER") return null;

  const institutionName =
    user?.company_name || user?.full_name || "Healthcare institution";

  return (
    <div className="px-[18px] py-[26px]">
      <Link
        to="/"
        aria-label="TenaWork home"
        onClick={onNavigate}
        className="inline-flex items-center"
      >
        <TenaWorkLogo />
      </Link>

      <div className="mt-5 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] px-3.5 py-2.5">
        <p className="truncate text-xs font-bold text-[#142D4E]">
          {institutionName}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">Employer workspace</p>
      </div>

      <nav aria-label="Employer workspace" className="mt-5 space-y-1">
        {EMPLOYER_LINKS.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
            <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
