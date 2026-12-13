import { Outlet } from "react-router-dom";
import PublicFooter from "./PublicFooter.jsx";
import PublicNavbar from "./PublicNavbar.jsx";

export default function PublicLayout({ showFooter = true }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFF] text-[#142D4E]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Outlet />
      </main>
      {showFooter && <PublicFooter />}
    </div>
  );
}
