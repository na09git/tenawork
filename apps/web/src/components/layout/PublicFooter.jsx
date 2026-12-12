import { Mail } from "lucide-react";
import { Link } from "react-router-dom";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";

// "to" uses the router; "href" is for anchors on the home page
const COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Browse jobs", to: "/jobs" },
      { label: "Post a role", to: "/register?role=EMPLOYER" },
      { label: "AI matching", href: "/#ai-matching" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Clinical guides", href: "/#guides" },
      { label: "Hospital solutions", to: "/hospitals" },
      { label: "Verification", href: "/#verification" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About NTS", href: "/#about-nts" },
      { label: "Careers", href: "/#careers" },
      { label: "Newsroom", href: "/#newsroom" },
    ],
  },
];

const LEGAL = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
  { label: "Security", to: "/security" },
  { label: "Compliance", to: "/compliance" },
];

const LINK_CLASS =
  "rounded-sm transition hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function FooterLink({ label, to, href }) {
  return to ? (
    <Link to={to} className={LINK_CLASS}>
      {label}
    </Link>
  ) : (
    <a href={href} className={LINK_CLASS}>
      {label}
    </a>
  );
}

export default function PublicFooter() {
  return (
    <footer className="bg-[#0F766E] text-white">
      <div className="mx-auto max-w-7xl px-5 pb-8 pt-14 sm:px-8 lg:px-12">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-12">
          <div className="col-span-2 md:col-span-5">
            <Link
              to="/"
              aria-label="TenaWork home"
              className="inline-flex items-center gap-2.5"
            >
              <span className="inline-flex rounded-lg bg-white p-1.5">
                <TenaWorkLogo />
              </span>
              <span className="font-display text-xl font-extrabold tracking-tight text-white">
                TenaWork
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              Connecting healthcare talent with leading institutions.
            </p>
            <a
              href="mailto:contact@tenawork.com"
              className={`mt-5 inline-flex items-center gap-2 text-sm font-bold ${LINK_CLASS}`}
            >
              <Mail className="h-4 w-4" />
              contact@tenawork.com
            </a>
          </div>

          {COLUMNS.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="md:col-span-2 lg:last:col-span-3 lg:last:pl-8"
            >
              <h3 className="font-display text-base font-extrabold">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-3 text-sm font-medium">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <FooterLink {...link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/30 pt-6 text-xs font-medium lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {new Date().getFullYear()} Nile Technology Solutions (NTS). All
            rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map((link) => (
              <li key={link.label}>
                <FooterLink {...link} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
