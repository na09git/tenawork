import { useCallback, useEffect, useState } from "react";
// Adjust this import to match your service file
import { getApplications } from "@/services/applicationService";

// Accepts an axios response, the { success, data } body, or the list itself
const toList = (res) => [res?.data?.data, res?.data, res].find(Array.isArray) ?? [];

// Maps backend status values to the four timeline steps
const STEPS = {
    applied: "Applied",
    pending: "Applied",
    under_review: "Under Review",
    reviewing: "Under Review",
    interview: "Interview",
    offer: "Offer",
    accepted: "Offer",
};

function normalize(row) {
    const key = String(row.status ?? "").toLowerCase().replace(/[\s-]+/g, "_");
    return {
        id: row.id,
        role: row.jobTitle,
        hospital: row.institution,
        dateApplied: row.dateApplied,
        interviewDate: row.interviewDate,
        status: STEPS[key] ?? row.status,
        closed: ["rejected", "withdrawn", "declined"].includes(key),
    };
}

export default function useApplications() {
    const [state, setState] = useState({ applications: [], loading: true, error: null });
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
                if (active) setState({ applications: [], loading: false, error: "Could not load your applications." });
            });
        return () => {
            active = false;
        };
    }, [attempt]);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);
    return { ...state, retry };
}