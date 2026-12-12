// Mock data for layout testing only. Replace with real, approved testimonials.
const NAMES = [
  "Hana",
  "Dawit",
  "Meron",
  "Samuel",
  "Liya",
  "Yonas",
  "Sara",
  "Abel",
  "Ruth",
  "Nahom",
];
const SURNAMES = ["Tesfaye", "Bekele", "Alemu", "Girma", "Haile", "Mohammed"];

const PROFESSIONAL = {
  roles: [
    "ICU Nurse",
    "General Practitioner",
    "Midwife",
    "Pharmacist",
    "Lab Technologist",
  ],
  openers: [
    "I found roles that fit my experience.",
    "Creating my profile was straightforward.",
    "The match score helped me choose.",
    "Searching by location saved me time.",
    "Applying took only a few steps.",
  ],
};
const EMPLOYER = {
  roles: [
    "HR Manager",
    "Medical Director",
    "Head of Nursing",
    "Clinic Administrator",
    "Recruitment Lead",
  ],
  openers: [
    "We reached suitable candidates sooner.",
    "Posting a role was simple.",
    "Seeing match factors helped our shortlist.",
    "All our applications are in one place.",
    "Registering our organization was clear.",
  ],
};
const ENDINGS = [
  "The process felt organized.",
  "I would recommend TenaWork.",
  "Each step was easy to follow.",
  "It made a real difference.",
  "I plan to use it again.",
  "Everything I needed was there.",
];

export const TESTIMONIALS = Array.from({ length: 60 }, (_, i) => {
  const group = i % 2 === 0 ? PROFESSIONAL : EMPLOYER;
  const n = Math.floor(i / 2) % 5;
  return {
    id: i + 1,
    name: `${NAMES[i % 10]} ${SURNAMES[Math.floor(i / 10)]}`,
    role: group.roles[n],
    quote: `${group.openers[n]} ${ENDINGS[Math.floor(i / 10)]}`,
  };
});
