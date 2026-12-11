const quotes = [
  {
    quote: "I could tell why the ICU role fit before I opened the posting.",
    name: "Selam Tesfaye",
    role: "Registered nurse · Addis Ababa",
  },
  {
    quote:
      "Seeing a candidate’s shift preferences upfront made the first conversation more useful.",
    name: "Hana Bekele",
    role: "Recruitment lead · Birhan Medical Center",
  },
];

export default function Testimonials() {
  return (
    <section className="bg-white px-5 py-14 sm:px-8 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-[1270px]">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-800">
          Example testimonials
        </p>
        <h2 className="mt-2 text-[30px] font-extrabold leading-tight text-brand-navy sm:text-[38px]">
          A better experience on both sides
        </h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {quotes.map((quote) => (
            <figure
              key={quote.name}
              className="rounded-xl border border-[#d4e2f1] bg-[#f4f8fc] p-5"
            >
              <blockquote className="text-base font-bold leading-6 text-brand-navy">
                “{quote.quote}”
              </blockquote>
              <figcaption className="mt-4 text-sm font-extrabold text-brand-navy">
                {quote.name}
                <span className="mt-1.5 block text-xs font-medium text-slate-500">
                  {quote.role}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
