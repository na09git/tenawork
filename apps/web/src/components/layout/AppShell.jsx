import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ProSidebar from "./ProSidebar";
import Topbar from "./Topbar";
import { useAuthStore } from "@/store/useAuthStore";

export default function AppShell() {
  const { user } = useAuthStore();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  // Only employees receive the professional workspace sidebar.
  const isEmployee = user?.role === "EMPLOYEE";
  const isMessagesPage =
    pathname.startsWith("/pro/messages") ||
    pathname.startsWith("/employer/messages");

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#142D4E]">
      {isEmployee && (
        <>
          {/* Desktop sidebar: change w-64 to set its width */}
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-gray-100 bg-white lg:block">
            <ProSidebar />
          </aside>

          {/* Mobile sidebar */}
          {menuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="absolute inset-0 bg-black/40"
                onClick={() => setMenuOpen(false)}
              />
              <aside className="relative h-full w-64 overflow-y-auto bg-white">
                <ProSidebar onNavigate={() => setMenuOpen(false)} />
              </aside>
            </div>
          )}
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col">

        {!isMessagesPage && <Topbar onMenuOpen={() => setMenuOpen(true)} />}
        <main
          className={
            isMessagesPage
              ? "w-full flex-1 overflow-hidden"
              : "flex w-full min-w-0 flex-1 flex-col p-8"
          }
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
