import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
} from "@/services/announcementService.js";

export function useAnnouncements({ q = "", days = 0, sort = "newest" } = {}) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [debouncedQ, setDebouncedQ] = useState(q);
  const requestId = useRef(0);

  useEffect(() => {
    requestId.current += 1;
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    requestId.current += 1;
  }, [days, sort]);

  const load = useCallback(async ({ showLoading = false } = {}) => {
    const id = ++requestId.current;
    if (showLoading) setLoading(true);
    try {
      const result = await listAnnouncements({ q: debouncedQ, days, sort });
      if (id === requestId.current) {
        setItems(result.items);
        setTotal(result.total);
        setError("");
      }
    } catch (err) {
      if (id === requestId.current) setError(getErrorMessage(err) || "Could not load announcements. Refresh to try again.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [debouncedQ, days, sort]);

  useEffect(() => {
    load({ showLoading: items.length === 0 && loading });
  }, [load]);

  async function save(payload, id) {
    setError("");
    try {
      if (id) await updateAnnouncement(id, payload);
      else await createAnnouncement(payload);
      await load();
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    }
  }

  async function remove(id) {
    setError("");
    try {
      await deleteAnnouncement(id);
      await load();
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    }
  }

  return {
    items, total, loading, error,
    save,
    remove,
  };
}
