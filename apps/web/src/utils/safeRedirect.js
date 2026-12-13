const DISALLOWED_PATHS = ["/login", "/register"];

function hasUnsafeControlChars(str) {
  return /[\u0000-\u001f\u007f]/.test(str);
}

function isAuthRoute(pathname) {
  return DISALLOWED_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export function getSafeInternalPath(rawPath, fallback = "/") {
  if (typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed || hasUnsafeControlChars(trimmed)) return fallback;

  // Reject backslashes and obvious protocol-relative or external paths before and after decoding
  let decoded = trimmed;
  for (let i = 0; i < 3; i++) {
    if (
      decoded.includes("\\") ||
      !decoded.startsWith("/") ||
      decoded.startsWith("//")
    ) {
      return fallback;
    }
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return fallback;
    }
  }

  if (
    decoded.includes("\\") ||
    !decoded.startsWith("/") ||
    decoded.startsWith("//")
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://tenawork.local");
    if (parsed.origin !== "http://tenawork.local") return fallback;
    const decodedParsed = new URL(decoded, "http://tenawork.local");
    if (decodedParsed.origin !== "http://tenawork.local") return fallback;

    if (isAuthRoute(parsed.pathname) || isAuthRoute(decodedParsed.pathname)) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  return trimmed;
}

export function buildAuthRedirectPath({ hasSignedIn = false, returnTo = "" } = {}) {
  const safeNext = getSafeInternalPath(returnTo, "");
  const params = new URLSearchParams();
  if (!hasSignedIn) {
    params.set("role", "EMPLOYEE");
  }
  if (safeNext) {
    params.set("next", safeNext);
  }
  const base = hasSignedIn ? "/login" : "/register";
  const qs = params.toString();
  return `${base}${qs ? `?${qs}` : ""}`;
}
