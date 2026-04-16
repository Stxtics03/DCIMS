import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabaseClient";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";

/**
 * useSupabaseRealtime
 * Subscribe to Supabase Realtime events on a table.
 * In mock mode (VITE_MOCK_AUTH=true) this is a no-op.
 *
 * @param {string}   table     - Table name (e.g. 'capacity_metrics')
 * @param {function} onInsert  - Callback for INSERT events
 * @param {function} onUpdate  - Callback for UPDATE events
 * @param {object}   filter    - Optional Supabase filter { column, value }
 */
export function useSupabaseRealtime({ table, onInsert, onUpdate, onDelete, filter }) {
  const channelRef = useRef(null);

  useEffect(() => {
    // Skip realtime subscriptions in mock mode — no live Supabase project
    if (MOCK_MODE || !table) return;

    // Use a unique channel name per mount to avoid "already subscribed" errors
    const channelName = `dcims-${table}-${filter ? `${filter.column}-${filter.value}` : "all"}-${Date.now()}`;

    const config = {
      event: "*",
      schema: "public",
      table,
      ...(filter ? { filter: `${filter.column}=eq.${filter.value}` } : {}),
    };

    const subscription = supabase
      .channel(channelName)
      .on("postgres_changes", config, (payload) => {
        if (payload.eventType === "INSERT" && onInsert) onInsert(payload);
        if (payload.eventType === "UPDATE" && onUpdate) onUpdate(payload);
        if (payload.eventType === "DELETE" && onDelete) onDelete(payload);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.debug(`[Realtime] Subscribed to ${channelName}`);
        }
      });

    channelRef.current = subscription;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [table, filter?.column, filter?.value]);
}

/**
 * useSupabaseBroadcast
 * Subscribe to a custom broadcast channel (for P1 incident alerts).
 * In mock mode this is a no-op.
 *
 * @param {string}   channel  - Channel name (e.g. 'incidents')
 * @param {string}   event    - Event name (e.g. 'P1_INCIDENT')
 * @param {function} onEvent  - Callback
 */
export function useSupabaseBroadcast({ channel, event, onEvent }) {
  const channelRef = useRef(null);

  useEffect(() => {
    // Skip in mock mode
    if (MOCK_MODE || !channel) return;

    const sub = supabase
      .channel(channel)
      .on("broadcast", { event }, (payload) => {
        if (onEvent) onEvent(payload);
      })
      .subscribe();

    channelRef.current = sub;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [channel, event]);
}
