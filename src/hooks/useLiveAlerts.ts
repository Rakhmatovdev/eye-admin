import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { alertsApi, type Alert } from '../api/alerts';

// Sibling of useLiveThreatFeed — same WS endpoint, but only cares about
// {type:"alerts_changed"} invalidations. Alert content is fetched over REST.
// Kept separate (rather than teaching the threat feed
// hook a second frame type) so each hook stays a single-purpose subscriber;
// both connections share the same backend `/ws` endpoint and coexist fine.
//
// Auth is via the access_token cookie, which the browser attaches to the
// upgrade handshake automatically — no `?token=` needed (and no way to add
// one anymore, since the cookie is HttpOnly and invisible to JS by design).
// VITE_WS_URL overrides the target entirely for prod; otherwise falls back to
// the same host on port 8080, using wss:// when the page itself is HTTPS — a
// plain ws:// upgrade from an HTTPS page won't carry a Secure cookie, so the
// scheme must match.
const resolveWsUrl = () => {
  const envUrl = (import.meta as any).env?.VITE_WS_URL as string | undefined;
  if (envUrl) return envUrl;
  const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const scheme = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${host}:8080/ws`;
};

const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;

export type AlertLinkStatus = 'connecting' | 'live' | 'offline';

/**
 * Refreshes the clearance-filtered REST page on socket invalidations and
 * reconnect. Frames never supply alert content. Concurrent invalidations are
 * coalesced into one follow-up fetch so the final update is not lost.
 */
export function useLiveAlerts(maxItems = 10) {
  const qc = useQueryClient();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [status, setStatus] = useState<AlertLinkStatus>('connecting');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let fetching = false;
    let refreshAgain = false;
    const refresh = async () => {
      if (cancelled) return;
      if (fetching) { refreshAgain = true; return; }
      fetching = true;
      do {
        refreshAgain = false;
        void qc.invalidateQueries({ queryKey: ['ac-alerts'] });
        void qc.invalidateQueries({ queryKey: ['dash-alerts'] });
        try {
          const page = await alertsApi.list({ limit: maxItems });
          if (!cancelled) { setAlerts(page.items); setError(false); if (ws?.readyState === WebSocket.OPEN) setStatus('live'); }
        } catch {
          if (!cancelled) { setAlerts([]); setError(true); setStatus('offline'); }
        } finally {
          if (!cancelled) setLoading(false);
        }
      } while (refreshAgain && !cancelled);
      fetching = false;
    };
    let ws: WebSocket | null = null;
    let connectTimeout: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let backoff = BASE_BACKOFF_MS;

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer) return;
      const delay = backoff;
      backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = () => {
      if (cancelled) return;

      try {
        ws = new WebSocket(resolveWsUrl());
      } catch {
        setStatus('offline');
        scheduleReconnect();
        return;
      }

      connectTimeout = setTimeout(() => {
        if (ws && ws.readyState !== WebSocket.OPEN) ws.close();
      }, 2500);

      ws.onopen = () => {
        if (cancelled) return;
        if (connectTimeout) {
          clearTimeout(connectTimeout);
          connectTimeout = null;
        }
        backoff = BASE_BACKOFF_MS;
        setStatus('live');
        void refresh();
      };

      ws.onmessage = (ev) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(ev.data);
          if (msg?.type === 'alerts_changed') {
            void refresh();
          }
          // threat / monitoring frame types are ignored on this feed
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!cancelled) ws?.close();
      };

      ws.onclose = () => {
        if (cancelled) return;
        if (connectTimeout) {
          clearTimeout(connectTimeout);
          connectTimeout = null;
        }
        setStatus('offline');
        scheduleReconnect();
      };
    };

    // Load even when WebSocket is unavailable, and reconcile missed events.
    void refresh();
    const poll = setInterval(() => { void refresh(); }, 30_000);
    connect();

    return () => {
      cancelled = true;
      clearInterval(poll);
      if (connectTimeout) clearTimeout(connectTimeout);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [maxItems, qc]);

  return { alerts, status, error, loading };
}
