import { useRealtime } from "../../../shared/realtime/realtimeContext.ts";

/** Who am I, and who else is in the shared Workspace right now. */
export function PresencePanel() {
  const { status, name, names } = useRealtime();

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
