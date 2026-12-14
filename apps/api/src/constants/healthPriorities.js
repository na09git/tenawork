const HEALTH_PRIORITIES = [
  "Primary Care",
  "Critical Care",
  "Mental Health",
  "Maternal Health",
  "Infectious Diseases",
  "Surgery",
  "Pediatrics",
  "Specialty Care",
];

const matchesCaseInsensitive = (list, value) =>
  list.some(
    (opt) => opt.toLowerCase() === String(value ?? "").trim().toLowerCase(),
  );

// Keeps only recognized options (without modifying stored DB rows)
const filterKnownHealthPriorities = (values) => {
  if (!Array.isArray(values)) return [];
  return values
    .map((item) =>
      HEALTH_PRIORITIES.find(
        (opt) => opt.toLowerCase() === String(item ?? "").trim().toLowerCase(),
      ),
    )
    .filter(Boolean);
};

module.exports = {
  HEALTH_PRIORITIES,
  matchesCaseInsensitive,
  filterKnownHealthPriorities,
};
