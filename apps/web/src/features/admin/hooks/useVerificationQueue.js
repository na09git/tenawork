import { useCallback, useEffect, useMemo, useState } from "react";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  claimVerification,
  expireOverdueVerifications,
  getAdminVerifications,
  releaseVerification,
  reviewVerification,
} from "@/services/verificationService.js";

export const FALLBACK_REASON_CODES = [
  {
    code: "BLURRY_OR_UNREADABLE",
    label: "Blurry or unreadable scan",
    message:
      "The uploaded document is blurry, cropped, or difficult to read. Please upload a clear, full-page scan or photo.",
  },
  {
    code: "EXPIRED_LICENSE",
    label: "License is expired",
    message:
      "The submitted practicing or operating license has passed its expiration date. Please upload a valid renewed license.",
  },
  {
    code: "NAME_MISMATCH",
    label: "Name does not match profile",
    message:
      "The name shown on your credential document does not match your TenaWork profile name.",
  },
  {
    code: "LICENSE_NUMBER_MISMATCH",
    label: "License number mismatch",
    message:
      "The license number entered in your submission does not match the number visible on the uploaded document.",
  },
  {
    code: "MISSING_STAMP_OR_SIGNATURE",
    label: "Missing authority stamp or signature",
    message:
      "The uploaded document is missing an official EFDA or Regional Health Bureau stamp, seal, or authorized signature.",
  },
  {
    code: "WRONG_DOCUMENT_TYPE",
    label: "Wrong document uploaded",
    message:
      "The uploaded file does not match the requested practicing or facility operating license document.",
  },
  {
    code: "INCOMPLETE_DEGREE",
    label: "Degree or qualification incomplete",
    message:
      "Your supporting clinical degree or qualification document is incomplete or missing required pages.",
  },
  {
    code: "OTHER",
    label: "Other compliance issue",
    message:
      "Your verification submission needs attention based on reviewer compliance notes.",
  },
];

export const DEFAULT_QUEUE_FILTERS = {
  status: "open",
  role: "ALL",
  licenseType: "",
  region: "",
  age: "",
  q: "",
};

export function useVerificationQueue(initialFilters = {}) {
  const [filters, setFilters] = useState({
    ...DEFAULT_QUEUE_FILTERS,
    ...initialFilters,
  });
  const [items, setItems] = useState([]);
  const [reasonCodes, setReasonCodes] = useState(FALLBACK_REASON_CODES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionKey, setActionKey] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchQueue = useCallback(async (activeFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const params = {
        status: activeFilters.status || "open",
        role: activeFilters.role || "ALL",
      };
      if (activeFilters.licenseType?.trim()) {
        params.licenseType = activeFilters.licenseType.trim();
      }
      if (activeFilters.region?.trim()) {
        params.region = activeFilters.region.trim();
      }
      if (activeFilters.age) {
        params.age = activeFilters.age;
      }
      if (activeFilters.q?.trim()) {
        params.q = activeFilters.q.trim();
      }

      const result = await getAdminVerifications(params);
      setItems(Array.isArray(result.items) ? result.items : []);
      if (Array.isArray(result.reasonCodes) && result.reasonCodes.length > 0) {
        setReasonCodes(result.reasonCodes);
      }
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load verification queue.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchQueue(filters);
  }, [filters, fetchQueue]);

  function setFilter(name, value) {
    setActionError("");
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function resetFilters() {
    setActionError("");
    setFilters(DEFAULT_QUEUE_FILTERS);
  }

  const runMutation = useCallback(
    async (key, fn) => {
      if (actionKey) return null;
      setActionKey(key);
      setActionError("");
      try {
        const res = await fn();
        await fetchQueue(filters);
        return res;
      } catch (err) {
        const msg = getErrorMessage(err) || "Verification action failed.";
        setActionError(msg);
        throw err;
      } finally {
        setActionKey("");
      }
    },
    [actionKey, filters, fetchQueue],
  );

  const claimItem = useCallback(
    (item) =>
      runMutation(`${item.role}-${item.profileId}-claim`, () =>
        claimVerification(item.role, item.profileId),
      ),
    [runMutation],
  );

  const releaseItem = useCallback(
    (item, reason) =>
      runMutation(`${item.role}-${item.profileId}-release`, () =>
        releaseVerification(item.role, item.profileId, reason),
      ),
    [runMutation],
  );

  const reviewItem = useCallback(
    (item, payload) =>
      runMutation(`${item.role}-${item.profileId}-review`, () =>
        reviewVerification(item.role, item.profileId, payload),
      ),
    [runMutation],
  );

  const runExpirySweep = useCallback(
    () => runMutation("expiry-sweep", () => expireOverdueVerifications()),
    [runMutation],
  );

  const stats = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        if (item.slaBreached) acc.slaBreached += 1;
        if (item.verificationStatus === "in_review") acc.inReview += 1;
        if (item.isExpiringSoon || item.isExpired) acc.expiring += 1;
        return acc;
      },
      { total: items.length, slaBreached: 0, inReview: 0, expiring: 0 },
    );
  }, [items]);

  return {
    items,
    stats,
    reasonCodes,
    filters,
    setFilter,
    resetFilters,
    loading,
    error,
    actionKey,
    actionError,
    clearActionError: () => setActionError(""),
    refresh: () => fetchQueue(filters),
    claimItem,
    releaseItem,
    reviewItem,
    runExpirySweep,
  };
}
