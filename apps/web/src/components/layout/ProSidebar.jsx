import { Link, NavLink } from "react-router-dom";
import {
  Bookmark,
  FileText,
  Home,
  MessageSquare,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkle,
  User,
} from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { useAuthStore } from "@/store/useAuthStore";
import {
  countUnreadMessages,
  useMessagingStore,
} from "@/store/useMessagingStore.js";

export const PRO_LINKS = [
  { label: "Overview", to: "/pro/dashboard", icon: Home },
  { label: "Find Jobs", to: "/jobs", icon: Search },
  { label: "Saved Jobs", to: "/pro/saved", icon: Bookmark },
  { label: "Applications", to: "/pro/applications", icon: FileText },
  { label: "Messages", to: "/pro/messages", icon: MessageSquare },
  { label: "Announcements", to: "/pro/announcements", icon: Megaphone },
  { label: "AI Match Tuning", to: "/pro/preferences", icon: Sparkle },
  { label: "Verification", to: "/pro/verification", icon: ShieldCheck },
  { label: "Profile", to: "/pro/profile", icon: User },
];

const ITEM =
  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors";

const linkClass = ({ isActive }) =>
  `${ITEM} ${isActive ? "bg-[#E8F0F7] font-bold text-[#152C4E]" : "font-medium text-slate-600 hover:bg-[#F5F8FC]"}`;

export default function ProSidebar({ onNavigate }) {
  const user = useAuthStore((state) => state.user);
  const conversations = useMessagingStore((s) => s.conversations);
  if (user?.role !== "EMPLOYEE") return null;

  const totalUnread = countUnreadMessages(conversations);

  return (
    <div className="px-[18px] py-[26px]">
      <Link
        to="/"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-1"
      >
        <TenaWorkLogo />
      </Link>

      <nav aria-label="Workspace" className="mt-12 space-y-1">
        {PRO_LINKS.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
            <Icon className="h-[17px] w-[17px]" />
            <span className="flex-1 truncate">{label}</span>
            {to === "/pro/messages" && totalUnread > 0 && (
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
