import { useState } from "react";
import { Pause, Play, Quote } from "lucide-react";
import { TESTIMONIALS } from "@/data/Testimonial.js";

function Card({ item, className, hidden }) {
  return (
    <figure
      aria-hidden={hidden || undefined}
      className={`flex shrink-0 flex-col rounded-2xl border border-[#E7EFF7] bg-white p-6 ${className}`}
    >
      <Quote className="h-7 w-7 text-[#18A999]" />
      <blockquote className="mt-4 flex-1 text-base leading-relaxed text-[#243247]">
        {item.quote}
      </blockquote>
      <figcaption className="mt-6 flex items-center gap-3 border-t border-[#E7EFF7] pt-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#142D4E] text-sm font-bold text-white"
        >
          {item.name
            .split(" ")
            .map((part) => part[0])
            .join("")}
        </span>
        <span>
          <strong className="block text-sm text-[#142D4E]">{item.name}</strong>
          <span className="block text-xs text-slate-500">{item.role}</span>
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
    <div className="overflow-hidden">
      <div
        className="flex w-max py-1"
        style={{
          animation: `testimonial-scroll ${group.length * 7}s linear infinite`,
          animationDirection: reverse ? "reverse" : "normal",
          animationPlayState: paused ? "paused" : "running",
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

export default function Testimonials({ items = TESTIMONIALS }) {
  // Starts paused only for visitors who asked their device to reduce motion
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  if (items.length === 0) return null;

  const scrolling = items.length > 3;
  const half = Math.ceil(items.length / 2);

  return (
    <section
      aria-labelledby="testimonials-title"
      className="bg-[#F5F8FC] px-5 py-16 sm:px-8 lg:px-12 lg:py-24"
    >
      <style>{`
        @keyframes testimonial-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
      `}</style>

      <h2
        id="testimonials-title"
        className="text-center font-display text-3xl font-extrabold tracking-tight text-[#142D4E] sm:text-4xl"
      >
        What our users say
      </h2>

      {scrolling ? (
        <>
          <div className="mx-auto mt-10 max-w-7xl space-y-6">
            {/* Top row enters from the right, bottom row from the left */}
            <Row items={items.slice(0, half)} paused={paused} />
            <Row items={items.slice(half)} paused={paused} reverse />
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E7EFF7] bg-white px-5 py-2.5 text-sm font-semibold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#18A999]"
            >
              {paused ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
              {paused ? "Play" : "Stop"}
            </button>
          </div>
        </>
      ) : (
        // One to three testimonials stay still and centered
        <div className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-center gap-6 md:flex-row md:items-stretch">
          {items.map((item) => (
            <Card
              key={item.id}
              item={item}
              className={`w-full ${items.length === 1 ? "max-w-2xl" : "max-w-md md:flex-1"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
