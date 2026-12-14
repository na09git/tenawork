import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, X } from "lucide-react";
import { signOut } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";
import EmployerSidebar from "./EmployerSidebar.jsx";
import EmployerTopbar from "./EmployerTopbar.jsx";

export default function EmployerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const isEmployer = user?.role === "EMPLOYER";
  const isMessagesPage = location.pathname.startsWith("/employer/messages");

  // Close mobile drawer on Escape key & lock background scroll when open
  useEffect(() => {
    if (!menuOpen) return;

    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // Automatically close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  async function handleMobileLogout() {
    setMenuOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#142D4E] selection:bg-[#142D4E]/10">
      {/* Inline keyframes for lightweight route transition without extra libraries */}
      <style>{`
        @keyframes pageEnter {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-page-enter {
          animation: pageEnter 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {isEmployer && (
        <>
          {/* Desktop Sidebar */}
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-[#E7EFF7] bg-white transition-all duration-300 lg:block">
            <EmployerSidebar />
          </aside>

          {/* Animated Mobile Drawer */}
          <div
            className={`fixed inset-0 z-50 lg:hidden ${menuOpen ? "pointer-events-auto" : "pointer-events-none"
              }`}
            aria-hidden={!menuOpen}
          >
            {/* Backdrop */}
            <div
              onClick={() => setMenuOpen(false)}
              className={`absolute inset-0 bg-[#142D4E]/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${menuOpen ? "opacity-100" : "opacity-0"
                }`}
            />

            {/* Sliding Drawer Panel */}
            <aside
              aria-label="Mobile workspace navigation"
              className={`relative flex h-full w-72 max-w-[82vw] flex-col justify-between bg-white shadow-2xl transition-transform duration-300 ease-out ${menuOpen ? "translate-x-0" : "-translate-x-full"
                }`}
            >
              {/* Mobile Drawer Close Header */}
              <div className="flex items-center justify-end border-b border-[#E7EFF7] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-[#142D4E]/70 transition-colors hover:bg-[#F5F8FC] hover:text-[#142D4E]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                <EmployerSidebar onNavigate={() => setMenuOpen(false)} />
              </div>

              <div className="border-t border-[#E7EFF7] p-4">
                <button
                  type="button"
                  onClick={handleMobileLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 transition-colors duration-150 hover:bg-red-50 active:scale-[0.99]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Logout
                </button>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <EmployerTopbar onMenuOpen={() => setMenuOpen(true)} />

        {/* Increased max-width from max-w-7xl (1280px) to max-w-[1600px] */}
        <main
          className={
            isMessagesPage
              ? "w-full flex-1 overflow-hidden"
              : "mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:px-10 lg:py-8"
          }
        >
          <div
            key={location.pathname}
            className={`animate-page-enter ${isMessagesPage ? "h-full" : ""}`}
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}