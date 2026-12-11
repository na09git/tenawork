import { Link } from "react-router-dom";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";

export default function PublicFooter() {
  return (
    <footer className="bg-[#142D4E] text-white">
      <div className="mx-auto max-w-7xl px-5 pb-8 pt-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4">
            <Link
              to="/"
              aria-label="TenaWork home"
              className="inline-flex items-center gap-2.5"
            >
              <TenaWorkLogo />
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                TenaWork
              </span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Nile Technology Solutions (NTS)
            </p>
            <a
              href="mailto:contact@tenawork.com"
              className="mt-1 inline-block text-xs font-medium text-[#18A999] hover:underline"
            >
              contact@tenawork.com
            </a>
          </div>

          {/* Platform Links */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
              <li>
                <Link to="/jobs" className="transition hover:text-white">
                  Browse Jobs
                </Link>
              </li>
              <li>
                <Link
                  to="/register?role=EMPLOYER"
                  className="transition hover:text-white"
                >
                  Post a Role
                </Link>
              </li>
              <li>
                <a href="/#ai-matching" className="transition hover:text-white">
                  AI Engine
                </a>
              </li>
              <li>
                <a href="/#pricing" className="transition hover:text-white">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          {/* Resources Links */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Resources
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
              <li>
                <a href="/#guides" className="transition hover:text-white">
                  Clinical Guides
                </a>
              </li>
              <li>
                <Link to="/hospitals" className="transition hover:text-white">
                  Hospital Solutions
                </Link>
              </li>
              <li>
                <a
                  href="/#verification"
                  className="transition hover:text-white"
                >
                  Verification
                </a>
              </li>
            </ul>
          </div>

          {/* Company Links */}
          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
              <li>
                <a href="/#about-nts" className="transition hover:text-white">
                  About NTS
                </a>
              </li>
              <li>
                <a href="/#careers" className="transition hover:text-white">
                  Careers
                </a>
              </li>
              <li>
                <a href="/#newsroom" className="transition hover:text-white">
                  Newsroom
                </a>
              </li>
              <li>
                <a href="/#compliance" className="transition hover:text-white">
                  Compliance
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Legal Strip */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-[11px] text-slate-400 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Nile Technology Solutions (NTS). All
            rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-white">
              Terms of Service
            </Link>
            <span>•</span>
            <Link to="/security" className="hover:text-white">
              Security
            </Link>
            <span>•</span>
            <Link to="/compliance" className="hover:text-white">
              Compliance
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
