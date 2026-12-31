import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  createTestimonial,
  deleteTestimonial,
  getMyTestimonial,
  getTestimonialEligibility,
  listAdminTestimonials,
  listApprovedTestimonials,
  reviewTestimonial,
  updateMyTestimonial,
  withdrawMyTestimonial,
} from "@/services/testimonialService.js";

export function useTestimonials({ view = "public", status = "all" } = {}) {
  const [items, setItems] = useState([]);
  const [testimonial, setTestimonial] = useState(null);
  const [eligible, setEligible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      if (view === "mine") {
        const [result, eligibility] = await Promise.all([
          getMyTestimonial(),
          getTestimonialEligibility(),
        ]);
        if (id === requestId.current) {
          setTestimonial(result);
          setEligible(eligibility?.eligible === true);
        }
      } else {
        const result = view === "admin"
          ? await listAdminTestimonials(status)
          : await listApprovedTestimonials();
        if (id === requestId.current) setItems(result);
      }
    } catch (err) {
      if (id === requestId.current) {
        setError(getErrorMessage(err) || "Could not load testimonials.");
        if (view === "mine") setTestimonial(null);
        if (view === "mine") setEligible(false);
        else setItems([]);
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [status, view]);

  useEffect(() => {
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const save = async (payload) => {
    setSaving(true);
    setError("");
    try {
      if (testimonial) await updateMyTestimonial(payload);
      else await createTestimonial(payload);
      await load();
      return true;
    } catch (err) {
      setError(getErrorMessage(err) || "Could not save your testimonial.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    setSaving(true);
    setError("");
    try {
      await withdrawMyTestimonial();
      setTestimonial(null);
      return true;
    } catch (err) {
      setError(getErrorMessage(err) || "Could not withdraw your testimonial.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const review = async (id, nextStatus) => {
    setSaving(true);
    setError("");
    try {
      await reviewTestimonial(id, nextStatus);
      await load();
      return true;
    } catch (err) {
      setError(getErrorMessage(err) || "Could not update testimonial status.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    setSaving(true);
    setError("");
    try {
      await deleteTestimonial(id);
      await load();
      return true;
    } catch (err) {
      setError(getErrorMessage(err) || "Could not delete testimonial.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { items, testimonial, eligible, loading, saving, error, reload: load, save, withdraw, review, remove };
}
