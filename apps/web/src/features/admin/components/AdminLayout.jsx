import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, X } from "lucide-react";
import Topbar from "@/components/layout/Topbar.jsx";
import AdminSidebar from "@/features/admin/components/AdminSidebar.jsx";
import ImpersonationBanner from "@/features/admin/components/shared/ImpersonationBanner.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { signOut } from "@/services/authService.js";
import { useAuthStore } from "@/store/useAuthStore.js";

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user?.role === "ADMIN";

  // Hydrate server-verified admin permissions once per session
  useAdminPermissions();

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

      {isAdmin && (
        <>
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-[#E7EFF7] bg-white transition-all duration-300 lg:block">
            <AdminSidebar />
          </aside>

          <div
            className={`fixed inset-0 z-50 lg:hidden ${
              menuOpen ? "pointer-events-auto" : "pointer-events-none"
            }`}
            aria-hidden={!menuOpen}
          >
            <div
              onClick={() => setMenuOpen(false)}
              className={`absolute inset-0 bg-[#142D4E]/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
                menuOpen ? "opacity-100" : "opacity-0"
              }`}
            />

            <aside
              aria-label="Mobile admin navigation"
              className={`relative flex h-full w-72 max-w-[82vw] flex-col justify-between bg-white shadow-2xl transition-transform duration-300 ease-out ${
                menuOpen ? "translate-x-0" : "-translate-x-full"
              }`}
            >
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
                <AdminSidebar onNavigate={() => setMenuOpen(false)} />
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

      <div className="flex min-w-0 flex-1 flex-col">
        <ImpersonationBanner active={false} />
        <Topbar onMenuOpen={() => setMenuOpen(true)} />

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:px-10 lg:py-8">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
