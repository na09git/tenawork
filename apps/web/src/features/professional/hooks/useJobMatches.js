import { useCallback, useEffect, useState } from "react";
import { getEmployeeMatches } from "@/services/matchingService.js";
import { getErrorMessage } from "@/services/apiClient.js";

export default function useJobMatches(filters = {}) {
  const [state, setState] = useState({
    matches: [],
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    getEmployeeMatches(filters, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          const matches = Array.isArray(data)
            ? data
            : Array.isArray(data?.matches)
              ? data.matches
              : [];
          setState({ matches, loading: false, error: null });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState({
            matches: [],
            loading: false,
            error: getErrorMessage(err) || "Could not load your job matches.",
          });
        }
      });

    return () => controller.abort();
  }, [attempt, JSON.stringify(filters)]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
