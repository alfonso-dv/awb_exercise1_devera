import { useRealtime } from "../../shared/realtime/realtimeContext.ts";
import type { SocketStatus } from "../../shared/realtime/useWorkspaceSocket.ts";

const LABEL: Record<SocketStatus, string> = {
  off: "Local only",
  connecting: "Connecting…",
  live: "Live",
  reconnecting: "Reconnecting…",
  disconnected: "Disconnected"
};

const HINT: Record<SocketStatus, string> = {
  off: "No server: bookmarks are saved in this browser only.",
  connecting: "Connecting to the shared workspace…",
  live: "Connected: bookmark changes are shared live with every open tab.",
  reconnecting: "Connection lost — trying again in a moment…",
  disconnected:
    "Not connected: bookmarks can't be changed until the connection is back."
};

/** Small status pill in the header, visible on every page. */
export function LiveStatus() {
  const { status, reconnect } = useRealtime();
  return (
    <span
      className={`live-status live-status-${status}`}
      title={HINT[status]}
      role="status"
    >
      <span className="live-dot" aria-hidden="true" />
      {LABEL[status]}
      {status === "disconnected" && (
        <button type="button" className="live-reconnect" onClick={reconnect}>
          Reconnect
        </button>
      )}
    </span>
  );
}
