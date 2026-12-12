import { Link, NavLink } from "react-router-dom";
import {
  Bookmark,
  CircleHelp,
  FileText,
  Home,
  MessageSquare,
  Search,
  Sparkle,
} from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useAuthStore } from "@/store/useAuthStore";

export const PRO_LINKS = [
  { label: "Overview", to: "/pro/dashboard", icon: Home },
  { label: "Find Jobs", to: "/pro/jobs", icon: Search },
  { label: "Saved Jobs", to: "/pro/saved", icon: Bookmark },
  { label: "Applications", to: "/pro/applications", icon: FileText },
  { label: "Messages", to: "/pro/messages", icon: MessageSquare },
  { label: "AI Match Tuning", to: "/pro/preferences", icon: Sparkle },
];

const ITEM =
  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors";

const linkClass = ({ isActive }) =>
  `${ITEM} ${isActive ? "bg-[#E8F0F7] font-bold text-[#152C4E]" : "font-medium text-slate-600 hover:bg-[#F5F8FC]"}`;

export default function ProSidebar({ onNavigate }) {
  const user = useAuthStore((state) => state.user);
  if (user?.role !== "EMPLOYEE") return null;

  return (
    <div className="px-[18px] py-[26px]">
      <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5">
        <TenaWorkLogo />
        <span className="text-xl font-extrabold tracking-tight text-[#152C4E]">
          TenaWork
        </span>
      </Link>

      <div className="mt-[22px] rounded-lg bg-[#F5F8FC] p-2.5">
        <p className="text-xs font-bold text-[#152C4E]">
          Professional workspace
        </p>
        <p className="mt-1 text-[11px] text-slate-500">Candidate workspace</p>
      </div>

      <nav aria-label="Workspace" className="mt-[22px] space-y-1">
        {PRO_LINKS.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
            <Icon className="h-[17px] w-[17px]" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-[22px] border-t border-[#DCE6F1] pt-[17px]">
        <NavLink to="/help" onClick={onNavigate} className={linkClass}>
          <CircleHelp className="h-[17px] w-[17px]" />
          Help center
        </NavLink>
      </div>
    </div>
  );
}
