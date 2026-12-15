import LegalDocumentLayout from "../components/LegalDocumentLayout.jsx";

const TERMS_SECTIONS = [
  {
    heading: "1. Accounts and Eligibility",
    paragraphs: [
      "TenaWork connects licensed healthcare professionals (Employee accounts) with verified healthcare institutions and clinics (Employer accounts) across Ethiopia.",
      "You must register using accurate contact information, select the account type that reflects your role, and keep your login credentials confidential.",
    ],
  },
  {
    heading: "2. Credential and Facility Verification",
    paragraphs: [
      "Professionals and healthcare facilities may submit EFDA / Regional Health Bureau licenses, degree certificates, facility operating licenses, and TIN records for administrative review.",
      "Submitting falsified, expired, or unauthorized documents is prohibited and may result in immediate rejection or account suspension.",
    ],
  },
  {
    heading: "3. Job Postings, Applications, and Messaging",
    paragraphs: [
      "Employers are responsible for ensuring that published clinical roles, compensation ranges, work types, and work modes accurately represent legitimate openings.",
      "Messaging is limited to recruitment communication tied to healthcare job postings and candidate dossiers. Harassment, spam, or off-platform solicitation is strictly prohibited.",
    ],
  },
  {
    heading: "4. AI Match Recommendations",
    paragraphs: [
      "TenaWork provides score breakdowns and match recommendations to help candidates and facilities evaluate role fit. Match scores are informational aids only; all application and hiring decisions remain solely with the candidates and hiring institutions.",
    ],
  },
  {
    heading: "5. Limitation of Liability & Platform Changes",
    paragraphs: [
      "TenaWork (operated by Nile Technology Solutions) does not act as an employer or licensing authority and is not a party to employment contracts formed between professionals and healthcare organizations.",
      "These draft Terms of Service are provided as a structured pre-launch baseline and will be finalized upon legal review.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      title="Terms of Service"
      subtitle="Platform terms governing healthcare professionals and recruiting institutions on TenaWork."
      lastUpdated="Draft Pre-Launch Version"
      sections={TERMS_SECTIONS}
      siblingLink={{ label: "Read Privacy Policy", to: "/privacy" }}
    />
  );
}
