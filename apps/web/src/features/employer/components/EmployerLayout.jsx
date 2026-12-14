import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { signOut } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";
import EmployerSidebar from "./EmployerSidebar.jsx";
import EmployerTopbar from "./EmployerTopbar.jsx";

export default function EmployerLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const isEmployer = user?.role === "EMPLOYER";

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  async function handleMobileLogout() {
    setMenuOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#142D4E]">
      {isEmployer && (
        <>
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-[#E7EFF7] bg-white lg:block">
            <EmployerSidebar />
          </aside>

          {menuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[#142D4E]/40"
                onClick={() => setMenuOpen(false)}
              />
              <aside
                aria-label="Mobile workspace navigation"
                className="relative flex h-full w-64 flex-col justify-between overflow-y-auto bg-white shadow-xl"
              >
                <EmployerSidebar onNavigate={() => setMenuOpen(false)} />
                <div className="border-t border-[#E7EFF7] p-4">
                  <button
                    type="button"
                    onClick={handleMobileLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Logout
                  </button>
                </div>
              </aside>
            </div>
          )}
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <EmployerTopbar onMenuOpen={() => setMenuOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
