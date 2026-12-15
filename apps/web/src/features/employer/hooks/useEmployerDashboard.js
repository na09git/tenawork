import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "@/services/apiClient.js";
import { getEmployerJobs } from "@/services/employerService.js";
import useEmployerProfile from "./useEmployerProfile.js";

const PAGE_LIMIT = 100;

export async function fetchAllEmployerJobs() {
  const firstPage = await getEmployerJobs({ page: 1, limit: PAGE_LIMIT });
  const firstJobs = Array.isArray(firstPage?.jobs) ? firstPage.jobs : [];
  const totalPages = Math.max(1, Number(firstPage?.pagination?.pages) || 1);
  const totalJobs =
    firstPage?.pagination?.total !== undefined
      ? Number(firstPage.pagination.total)
      : firstJobs.length;

  let allJobs = firstJobs;
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) =>
        getEmployerJobs({ page: index + 2, limit: PAGE_LIMIT }),
      ),
    );
    allJobs = [
      ...firstJobs,
      ...restPages.flatMap((pageRes) =>
        Array.isArray(pageRes?.jobs) ? pageRes.jobs : [],
      ),
    ];
  }

  const totalApplicants = allJobs.reduce(
    (sum, job) => sum + (Number(job?.applicant_count) || 0),
    0,
  );

  return {
    jobs: allJobs,
    totalJobs,
    totalApplicants,
  };
}

export default function useEmployerDashboard() {
  const {
    profile,
    loading: profileLoading,
    notFound: profileNotFound,
    error: profileError,
    refresh: refreshProfile,
  } = useEmployerProfile();

  const [jobsState, setJobsState] = useState({
    jobs: [],
    totalJobs: 0,
    totalApplicants: 0,
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setJobsState((prev) => ({ ...prev, loading: true, error: null }));

    fetchAllEmployerJobs()
      .then((summary) => {
        if (!active) return;
        setJobsState({
          ...summary,
          loading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setJobsState({
          jobs: [],
          totalJobs: 0,
          totalApplicants: 0,
          loading: false,
          error: getErrorMessage(err) || "Could not load your active jobs.",
        });
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  const retryJobs = useCallback(() => {
    setAttempt((n) => n + 1);
    refreshProfile();
  }, [refreshProfile]);

  return {
    ...jobsState,
    profile,
    profileLoading,
    profileNotFound,
    profileError,
    retryJobs,
  };
}
