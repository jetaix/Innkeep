import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { sync } from "../api/mutations";

/** How often a page left open asks again; the server only imports dates more than ten minutes old. */
const EVERY_MS = 5 * 60_000;

/**
 * Keeps the dashboard current without the host doing anything: when the app
 * is opened, its tab comes back into view, or every five minutes while it
 * stays in view, stale calendars are imported again and the pages read their data again (which also picks up details the
 * browser extension just sent from another tab).
 */
export function KeepFresh() {
  const client = useQueryClient();
  const { mutateAsync } = useMutation(sync);

  useEffect(() => {
    let running = false;
    async function freshen() {
      if (document.visibilityState !== "visible" || running) return;
      running = true;
      try {
        // An import refreshes every page on its own; without one, read again anyway.
        const { synced } = await mutateAsync(true);
        if (!synced) await client.invalidateQueries();
      } catch {
        // Offline, or the server is restarting: the next return to the tab tries again.
      } finally {
        running = false;
      }
    }

    const onReturn = () => void freshen();
    mutateAsync(true).catch(() => {});
    document.addEventListener("visibilitychange", onReturn);
    const timer = setInterval(onReturn, EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      clearInterval(timer);
    };
  }, [client, mutateAsync]);

  return null;
}
