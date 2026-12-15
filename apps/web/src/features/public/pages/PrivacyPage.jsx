import LegalDocumentLayout from "../components/LegalDocumentLayout.jsx";

const PRIVACY_SECTIONS = [
  {
    heading: "1. Information We Collect",
    paragraphs: [
      "When you create an account, we collect your name, email address, role (Professional or Organization), and hashed authentication credentials.",
      "Professionals may provide clinical specialty, qualifications, years of experience, work preferences, compensation expectations, languages, and verification documents. Employers may provide institution name, location, facility type, and facility licensing documents.",
    ],
  },
  {
    heading: "2. How Your Data Is Used",
    paragraphs: [
      "We use profile and preference fields to rank and explain relevant healthcare job opportunities, power employer candidate matching, support job applications, and verify credentials.",
      "Verification documents uploaded by professionals and institutions are inspected only for credential review and trust badge issuance.",
    ],
  },
  {
    heading: "3. Privacy Boundaries and Data Visibility",
    paragraphs: [
      "Public visitors browsing open roles never receive private candidate records or internal employer metadata.",
      "Employers viewing unapplied candidate dossiers see professional qualifications and preferences only—direct email addresses, personal license numbers, and application cover letters are restricted and shared only when a candidate applies to that employer's job.",
    ],
  },
  {
    heading: "4. Data Security and Retention",
    paragraphs: [
      "Access to portal routes and APIs is guarded by authenticated tokens and role checks. We retain account, application, and verification records only as long as needed to operate recruitment workflows and meet regulatory obligations.",
    ],
  },
  {
    heading: "5. Your Rights and Contact",
    paragraphs: [
      "You may update your profile preferences or institution details from your portal at any time. To request data access, correction, or account deletion prior to full self-service tooling, contact our team at contact@tenawork.com.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocumentLayout
      title="Privacy Policy"
      subtitle="How TenaWork collects, protects, and restricts access to clinician and healthcare facility information."
      lastUpdated="Draft Pre-Launch Version"
      sections={PRIVACY_SECTIONS}
      siblingLink={{ label: "Read Terms of Service", to: "/terms" }}
    />
  );
}
