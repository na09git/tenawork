export function resolveProfilePhotoUrl(photo, version) {
  if (!photo) return null;

  const pageOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";
  const apiOrigin = new URL(
    import.meta.env.VITE_API_URL || "/api/v1",
    pageOrigin,
  ).origin;
  const photoUrl = new URL(photo, `${apiOrigin}/`);

  if (version) photoUrl.searchParams.set("v", String(version));
  return photoUrl.toString();
}
