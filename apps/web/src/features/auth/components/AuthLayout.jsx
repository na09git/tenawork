import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Check } from "lucide-react";

const BENEFITS = [
  "See clear reasons behind each match",
  "Track every application",
  "Manage hiring in one place",
];

export default function AuthLayout() {
  const { pathname } = useLocation();
  const contentRef = useRef(null);
  const [height, setHeight] = useState("auto");
  const fromSide = pathname === "/register" ? "24px" : "-24px";

  // Follow the form's height so the card grows and shrinks smoothly
  useEffect(() => {
    const observer = new ResizeObserver(() =>
      setHeight(contentRef.current.offsetHeight),
    );
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4 py-10">
      <style>{`
        @keyframes auth-in { from { opacity: 0; transform: translateX(var(--from)); } to { opacity: 1; transform: none; } }
        .auth-in { animation: auth-in .45s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .auth-in { animation: none; } }
      `}</style>

      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E7EFF7] bg-white shadow-[0_24px_60px_rgba(20,45,78,0.12)] lg:grid-cols-[5fr_7fr]">
        {/* Stays still while the forms change */}
        <aside className="hidden flex-col justify-center bg-[#142D4E] p-10 text-white lg:flex">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            Connecting healthcare talent with leading institutions
          </h2>
          <ul className="mt-8 space-y-4">
            {BENEFITS.map((text) => (
              <li
                key={text}
                className="flex items-center gap-3 text-sm text-slate-200"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#18A999]">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>

        <div
          className="self-center overflow-hidden transition-[height] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
          style={{ height }}
        >
          <div ref={contentRef}>
            <div
              key={pathname}
              className="auth-in p-6 sm:p-10"
              style={{ "--from": fromSide }}
            >
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
