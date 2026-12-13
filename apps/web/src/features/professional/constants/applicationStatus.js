export const APPLICATION_STATUS_LABELS = {
  pending: "Applied",
  reviewing: "Under Review",
  shortlisted: "Shortlisted",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const APPLICATION_STATUS_ORDER = [
  "All",
  "Applied",
  "Under Review",
  "Shortlisted",
  "Accepted",
  "Rejected",
];

export const APPLICATION_STATUS_STYLES = {
  Applied: "bg-[#E8F0F7] text-[#142D4E]",
  "Under Review": "bg-[#E8F0F7] text-[#142D4E]",
  Shortlisted: "bg-[#DDF5F0] text-[#0F6E64]",
  Accepted: "bg-[#DDF5F0] text-[#0F6E64]",
  Rejected: "bg-red-50 text-red-700",
};

export function formatShortDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
