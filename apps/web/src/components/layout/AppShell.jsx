import { Outlet } from "react-router-dom";
import ProSidebar from "./ProSidebar";
import Topbar from "./Topbar";
import { useAuthStore } from "@/store/useAuthStore";

export default function AppShell() {
  const { user } = useAuthStore();

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#142D4E]">
      {/* Only employees receive the professional workspace sidebar. */}
      {user?.role === "EMPLOYEE" && <ProSidebar />}
      {/* <ProSidebar /> */}

      <div className="flex flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
