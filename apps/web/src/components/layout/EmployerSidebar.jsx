import { Link, NavLink } from "react-router-dom";
import { Briefcase, Building2, Home, Megaphone, MessageSquare, ShieldCheck, Sparkle } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useAuthStore } from "@/store/useAuthStore";
import {
  countUnreadMessages,
  useMessagingStore,
} from "@/store/useMessagingStore.js";

export const EMPLOYER_LINKS = [
  { label: "Overview", to: "/employer/dashboard", icon: Home },
  { label: "Job postings", to: "/employer/jobs", icon: Briefcase },
  { label: "AI matching", to: "/employer/matches", icon: Sparkle },
  { label: "Messages", to: "/employer/messages", icon: MessageSquare },
  { label: "Announcements", to: "/employer/announcements", icon: Megaphone },
  { label: "Verification", to: "/employer/verification", icon: ShieldCheck },
  { label: "Institution profile", to: "/employer/profile", icon: Building2 },
];

const ITEM_CLASS =
  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors";

const linkClass = ({ isActive }) =>
  `${ITEM_CLASS} ${isActive
    ? "bg-[#E8F0F7] font-bold text-[#142D4E]"
    : "font-medium text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
  }`;

export default function EmployerSidebar({ onNavigate }) {
  const user = useAuthStore((state) => state.user);
  const conversations = useMessagingStore((s) => s.conversations);
  if (user?.role !== "EMPLOYER") return null;

  const totalUnread = countUnreadMessages(conversations);

  return (
    <div className="px-[18px] py-[26px]">
      <Link
        to="/"
        aria-label="TenaWork home"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-1"
      >
        <TenaWorkLogo />
      </Link>

      <nav aria-label="Employer workspace" className="mt-12 space-y-1">
        {EMPLOYER_LINKS.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
            <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="flex-1 truncate">{label}</span>
            {to === "/employer/messages" && totalUnread > 0 && (
              <span className="rounded-full bg-[#18A999] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
