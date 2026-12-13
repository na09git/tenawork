import { useCallback, useEffect, useState } from "react";
import { getApplications } from "@/services/applicationService";

// Accepts an axios response, the { success, data } body, or the list itself
const toList = (res) =>
  [res?.data?.data, res?.data, res].find(Array.isArray) ?? [];

// Maps backend application_status enum values to UI labels
const STATUS_LABELS = {
  pending: "Applied",
  reviewing: "Under Review",
  shortlisted: "Shortlisted",
  accepted: "Accepted",
  rejected: "Rejected",
};

function normalize(row) {
  const key = String(row.status ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return {
    id: row.id,
    jobId: row.jobId,
    role: row.jobTitle,
    hospital: row.institution,
    location: row.location,
    dateApplied: row.dateApplied,
    status: STATUS_LABELS[key] ?? row.status,
    closed: key === "rejected" || key === "accepted",
    rejected: key === "rejected",
  };
}

export function useApplications() {
  const [state, setState] = useState({
    applications: [],
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    getApplications()
      .then((res) => {
        const applications = toList(res)
          .map(normalize)
          .sort((a, b) => new Date(b.dateApplied) - new Date(a.dateApplied));
        if (active) setState({ applications, loading: false, error: null });
      })
      .catch(() => {
        if (active) {
          setState({
            applications: [],
            loading: false,
            error: "Could not load your applications.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}

export default useApplications;
