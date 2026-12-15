import { Outlet } from "react-router-dom";
import Topbar from "@/components/layout/Topbar.jsx";

const ADMIN_NAV_LINKS = [
  { label: "Verification Queue", to: "/admin/verifications" },
];

export default function AdminLayout() {
  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#142D4E]">
      <Topbar showBrand navLinks={ADMIN_NAV_LINKS} />

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
