import { useCallback, useEffect, useState } from "react";
import { getApplications } from "@/services/applicationService";
import { useAuthStore } from "@/store/useAuthStore";
import { APPLICATION_STATUS_LABELS } from "../constants/applicationStatus";

// Accepts an axios response, the { success, data } body, or the list itself
const toList = (res) =>
  [res?.data?.data, res?.data, res].find(Array.isArray) ?? [];

function normalize(row) {
  const key = String(row.status ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return {
    id: row.id,
    jobId: row.jobId,
    role: row.jobTitle,
    hospital: row.institution || "Healthcare employer",
    city: row.city || null,
    location: row.location || null,
    isActive: row.isActive !== false,
    coverLetter: typeof row.coverLetter === "string" ? row.coverLetter : "",
    dateApplied: row.dateApplied,
    updatedAt: row.updatedAt || row.dateApplied || null,
    statusHistory: Array.isArray(row.statusHistory) ? row.statusHistory : [],
    status: APPLICATION_STATUS_LABELS[key] ?? row.status,
    closed: key === "rejected" || key === "accepted",
    rejected: key === "rejected",
  };
}

export function useApplications() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isEmployee = Boolean(user && token && user.role === "EMPLOYEE");
  const userId = isEmployee ? user.id : null;

  const [state, setState] = useState(() => ({
    applications: [],
    loading: isEmployee,
    error: null,
  }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) {
      setState({ applications: [], loading: false, error: null });
      return;
    }

    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    getApplications()
      .then((res) => {
        if (useAuthStore.getState().user?.id !== userId) return;
        const applications = toList(res)
          .map(normalize)
          .sort((a, b) => new Date(b.dateApplied) - new Date(a.dateApplied));
        if (active) setState({ applications, loading: false, error: null });
      })
      .catch((err) => {
        if (!active) return;
        if (
          err?.response?.status === 401 ||
          useAuthStore.getState().user?.id !== userId
        ) {
          setState({ applications: [], loading: false, error: null });
          return;
        }
        setState({
          applications: [],
          loading: false,
          error: "Could not load your applications.",
        });
      });
    return () => {
      active = false;
    };
  }, [attempt, userId]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}

export default useApplications;
