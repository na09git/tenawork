import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    question: "Who can use TenaWork?",
    answer:
      "Healthcare professionals looking for clinical roles, and hospitals or clinics looking to hire them.",
  },
  {
    question: "How does my organization register?",
    answer:
      "Create an organization account, add your license and contact details, and submit it for verification. Once approved, you can post roles.",
  },
  {
    question: "How do I apply for a role?",
    answer:
      "Create your profile, search open roles, and apply to the ones that suit you. You can follow the status of each application from your account.",
  },
  {
    question: "What does the match score mean?",
    answer:
      "It shows how well a role and a professional fit each other, based on factors such as experience, shift, location and salary preference.",
  },
  {
    question: "Does the matching system decide who gets hired?",
    answer:
      "No. It recommends and explains. Professionals decide where to apply, and organizations decide whom to hire.",
  },
  {
    question: "How can organizations manage applications?",
    answer:
      "Review applicant profiles, shortlist candidates, schedule interviews, and accept or decline applications in one place.",
  },
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState(null);

  return (
    <section
      aria-labelledby="faq-title"
      className="bg-white px-5 py-16 sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-3xl">
        <h2
          id="faq-title"
          className="mb-10 text-center font-display text-3xl font-extrabold tracking-tight text-[#142D4E] sm:text-4xl"
        >
          Frequently asked questions
        </h2>

        <div className="divide-y divide-[#E7EFF7] border-y border-[#E7EFF7]">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={faq.question}>
                <h3>
                  <button
                    type="button"
                    id={`faq-button-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${index}`}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left font-display text-base font-bold text-[#142D4E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#18A999] sm:text-lg"
                  >
                    {faq.question}
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${
                        isOpen
                          ? "rotate-180 bg-[#18A999] text-white"
                          : "bg-[#E6F7F5] text-[#18A999]"
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                </h3>

                {/* Animating grid rows from 0fr to 1fr gives a smooth height change */}
                <div
                  id={`faq-panel-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  className={`grid transition-all duration-300 ease-in-out motion-reduce:transition-none ${
                    isOpen
                      ? "visible grid-rows-[1fr] opacity-100"
                      : "invisible grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pb-6 text-sm leading-relaxed text-[#243247]/80 sm:text-base">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
