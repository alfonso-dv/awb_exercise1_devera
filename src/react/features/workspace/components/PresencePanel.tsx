import { useRealtime } from "../../../shared/realtime/realtimeContext.ts";

/** Who am I, and who else is in the shared Workspace right now. */
export function PresencePanel() {
  const { status, name, names, reconnect } = useRealtime();

  if (status === "off") {
    return (
      <div className="presence-panel">
        <p className="hint-text">
          Shared workspace is not available here (no server) — bookmarks are
          saved in this browser only.
        </p>
      </div>
    );
  }

  if (status === "reconnecting" || status === "disconnected") {
    return (
      <div className="presence-panel presence-offline">
        <p>
          <strong>
            {status === "reconnecting"
              ? "Connection lost — reconnecting…"
              : "Disconnected from the shared workspace."}
          </strong>
        </p>
        <p className="hint-text">
          Showing the last bookmarks received. Bookmarks can&apos;t be changed
          until the connection is back, so no click gets lost.
        </p>
        {status === "disconnected" && (
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={reconnect}
          >
            Reconnect
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="presence-panel">
      <p>
        You are <strong>{name ?? "…"}</strong>
      </p>
      <p className="hint-text">
        Connected now ({names.length}):{" "}
        {names.length === 0
          ? "—"
          : names.map((n, i) => (
              <span key={n}>
                {i > 0 && ", "}
                {n === name ? <strong>{n} (you)</strong> : n}
              </span>
            ))}
      </p>
    </div>
  );
}
