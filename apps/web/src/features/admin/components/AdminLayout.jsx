import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, ShieldCheck } from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import { signOut } from "@/services/authService.js";
import { useAuthStore } from "@/store/useAuthStore.js";

export default function AdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  async function handleLogout() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#142D4E]">
      <header className="sticky top-0 z-30 border-b border-[#E7EFF7] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" aria-label="TenaWork home">
              <TenaWorkLogo className="h-7" />
            </Link>
            <nav aria-label="Admin navigation" className="flex items-center gap-2">
              <NavLink
                to="/admin/verifications"
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                    isActive
                      ? "bg-[#DDF5F0] text-[#0F6E64]"
                      : "text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
                  }`
                }
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Verification Queue
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
              {user?.full_name || user?.email || "Admin"}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
