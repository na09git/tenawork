import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Pause, Play, Quote } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore.js";
import MyTestimonialForm from "@/features/testimonials/components/MyTestimonialForm.jsx";
import { useTestimonials } from "@/features/testimonials/hooks/useTestimonials.js";

const FALLBACK_NAME = "TenaWork user";
const FADE =
  "linear-gradient(to right, transparent, black 8%, black 92%, transparent)";

function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Card({ item, className = "", hidden }) {
  const name = item.name?.trim() || FALLBACK_NAME;

  return (
    <figure
      aria-hidden={hidden || undefined}
      className={`relative flex shrink-0 flex-col overflow-hidden rounded-3xl border border-[#E7EFF7] bg-white p-7 transition-colors duration-300 hover:border-[#18A999] ${className}`}
    >
      <Quote
        aria-hidden="true"
        className="absolute -right-2 -top-2 h-24 w-24 text-[#18A999]/10"
      />
      <blockquote className="relative flex-1 break-words text-base leading-7 text-[#243247]">
        “{item.quote}”
      </blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#142D4E] text-sm font-bold text-white"
        >
          {initials(name)}
        </span>
        <span className="min-w-0">
          <strong className="block truncate text-sm text-[#142D4E]">
            {name}
          </strong>
          <span className="block truncate text-xs text-slate-500">
            {item.role}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

function Row({ items, reverse, paused }) {
  // Repeat short lists so one copy is always wider than the screen
  const group = Array.from(
    { length: Math.max(items.length, 8) },
    (_, i) => items[i % items.length],
  );

  return (
    <div
      className="overflow-hidden"
      style={{ maskImage: FADE, WebkitMaskImage: FADE }}
    >
      <div
        className="testimonial-track flex w-max py-1"
        style={{
          animationDuration: `${group.length * 7}s`,
          animationDirection: reverse ? "reverse" : "normal",
          // Leaving this unset lets the hover rule below pause the row
          animationPlayState: paused ? "paused" : undefined,
        }}
      >
        {[...group, ...group].map((item, i) => (
          <Card
            key={i}
            item={item}
            hidden={i >= items.length}
            className="mr-6 w-72 sm:w-96"
          />
        ))}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div role="status" className="bg-[#F5F8FC] px-5 py-16 sm:px-8 lg:px-12">
      <span className="sr-only">Loading testimonials…</span>
      <div
        aria-hidden="true"
        className="mx-auto grid max-w-7xl gap-6 md:grid-cols-3"
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-52 animate-pulse rounded-3xl bg-white motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

export default function Testimonials() {
  const { items, loading } = useTestimonials();
  const user = useAuthStore((state) => state.user);
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);

  // Visitors who reduce motion get a still grid, so every card is reachable
  const scrolling = items.length > 3 && !reducedMotion;
  const half = Math.ceil(items.length / 2);

  return (
    <>
      {loading && items.length === 0 ? (
        <Skeleton />
      ) : items.length > 0 ? (
        <motion.section
          aria-labelledby="testimonials-title"
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6 }}
          className="bg-[#F5F8FC] px-5 py-16 sm:px-8 lg:px-12 lg:py-24"
        >
          <style>{`
            @keyframes testimonial-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
            .testimonial-track { animation-name: testimonial-scroll; animation-timing-function: linear; animation-iteration-count: infinite; }
            .testimonial-track:hover { animation-play-state: paused; }
          `}</style>

          <h2
            id="testimonials-title"
            className="text-center font-display text-3xl font-extrabold tracking-tight text-[#142D4E] sm:text-4xl"
          >
            What our users say
          </h2>

          {scrolling ? (
            <>
              <div className="mx-auto mt-12 max-w-7xl space-y-6">
                <Row items={items.slice(0, half)} paused={paused} />
                <Row items={items.slice(half)} paused={paused} reverse />
              </div>
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E7EFF7] bg-white px-5 py-2.5 text-sm font-semibold text-[#142D4E] transition hover:border-[#18A999] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]"
                >
                  {paused ? (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  )}
                  {paused ? "Play" : "Pause"}
                </button>
              </div>
            </>
          ) : (
            <div className="mx-auto mt-12 flex max-w-7xl flex-wrap justify-center gap-6">
              {items.map((item) => (
                <Card
                  key={item.id}
                  item={item}
                  className={`w-full ${items.length === 1 ? "max-w-2xl" : "md:w-96"}`}
                />
              ))}
            </div>
          )}
        </motion.section>
      ) : null}
      {user && <MyTestimonialForm />}
    </>
  );
}
