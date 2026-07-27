import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, X, User, ChevronRight, Search, MessageSquare } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Button from "@/components/ui/button/Button";
import { getConversations } from "@/services/conversationService";

/**
 * DashboardLayout — palette/type locked to match the rest of the site.
 */

const employeeLinks = [
  { to: "/dashboard/professional", label: "Overview", exact: true },
  { to: "/dashboard/professional/matches", label: "Job Matches" },
  { to: "/dashboard/professional/applications", label: "My Applications" },
  { to: "/dashboard/professional/preferences", label: "Preferences" },
  { to: "/dashboard/messages", label: "Messages", hasUnread: true },
];

const employerLinks = [
  { to: "/dashboard/employer", label: "Overview", exact: true },
  { to: "/dashboard/employer/post-job", label: "Post a Job" },
  { to: "/dashboard/employer/matches", label: "Candidates" },
  { to: "/dashboard/employer/contacts", label: "Outreach" },
  { to: "/dashboard/messages", label: "Messages", hasUnread: true },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const links = user?.role === "EMPLOYER" ? employerLinks : employeeLinks;

  // Poll unread count every 30s
  useEffect(() => {
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const data = await getConversations();
        if (!cancelled) {
          const total = (data || []).reduce((s, c) => s + (c.unreadCount || 0), 0);
          setUnreadCount(total);
        }
      } catch {/* silent */}
    };
    fetchUnread();
    const t = setInterval(fetchUnread, 30000);
    return () => { cancelled = true; clearInterval(t); };
  }, []);

  const profilePath =
    user?.role === "EMPLOYER"
      ? "/dashboard/employer/settings"
      : "/dashboard/professional/settings";

  const handleLogout = () => {
    logout();
    navigate("/auth/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo + Navigation */}
          <div className="flex items-center gap-8">
            <div className="font-display text-xl font-medium tracking-tight text-brand-600">
              TenaWork
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex md:gap-2">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.exact}
                  className={({ isActive }) =>
                    `relative rounded-full px-3 py-1.5 font-sans text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-brand-50 text-brand-600"
                        : "text-slate-500 hover:text-brand-600"
                    }`
                  }
                >
                  {link.label}
                  {link.hasUnread && unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 font-sans text-[10px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-4">
            <div className="hidden md:flex md:items-center md:gap-3">
              {/* Search Jobs Icon (Employee Only) */}
              {user?.role === "EMPLOYEE" && (
                <NavLink
                  to="/dashboard/professional/jobs"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                  aria-label="Search Jobs"
                >
                  <Search className="h-5 w-5" />
                </NavLink>
              )}

              {/* Profile */}
              <NavLink
                to={profilePath}
                className="group flex items-center gap-2 rounded-full py-1 pl-1 pr-3 font-sans text-sm font-medium text-ink transition-colors hover:bg-slate-50"
                aria-label="Go to profile settings"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors group-hover:bg-brand-50 group-hover:text-brand-600">
                  <User className="h-4 w-4" />
                </div>

                <span>{user?.email?.split("@")[0]}</span>

                <ChevronRight className="h-3.5 w-3.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
              </NavLink>

              {/* Logout */}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="font-sans text-slate-500 hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {isMobileMenuOpen ? (
                <X className="h-6 w-6 text-slate-500" />
              ) : (
                <Menu className="h-6 w-6 text-slate-500" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-4">
              {/* Profile */}
              <NavLink
                to={profilePath}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 font-sans text-base font-medium text-ink"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500">
                  <User className="h-4 w-4" />
                </div>

                <span className="flex-1">{user?.email?.split("@")[0]}</span>

                <ChevronRight className="h-4 w-4 text-slate-400" />
              </NavLink>

              {/* Search Jobs */}
              {user?.role === "EMPLOYEE" && (
                <NavLink
                  to="/dashboard/professional/jobs"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-3 font-sans text-base font-medium text-slate-500 transition-colors hover:text-brand-600"
                >
                  <Search className="h-5 w-5" />
                  <span>Search Jobs</span>
                </NavLink>
              )}

              {/* Navigation Links */}
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.exact}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `relative rounded-lg px-3 py-2 font-sans text-base font-medium transition-colors ${
                      isActive
                        ? "bg-brand-50 text-brand-600"
                        : "text-slate-500 hover:text-brand-600"
                    }`
                  }
                >
                  <span className="flex items-center justify-between">
                    {link.label}
                    {link.hasUnread && unreadCount > 0 && (
                      <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 font-sans text-xs font-bold text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </span>
                </NavLink>
              ))}

              {/* Logout */}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <Button
                  variant="ghost"
                  fullWidth
                  className="justify-start font-sans text-slate-500"
                  onClick={handleLogout}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </Button>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
