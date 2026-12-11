import type { ServerMessage } from "../../../shared/protocol.ts";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

/**
 * Turns raw WebSocket text into a ServerMessage, or null if it isn't one.
 * The protocol types only exist at compile time, so even messages from our
 * own server are checked at runtime before the app relies on them.
 */
export function parseServerMessage(raw: unknown): ServerMessage | null {
  if (typeof raw !== "string") return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const msg = data as Record<string, unknown>;

  switch (msg.type) {
    case "welcome":
      return typeof msg.name === "string"
        ? { type: "welcome", name: msg.name }
        : null;
    case "workspace-state":
    case "bookmarks-updated":
      return isStringArray(msg.bookmarks)
        ? { type: msg.type, bookmarks: msg.bookmarks }
        : null;
    case "presence-updated":
      return isStringArray(msg.names)
        ? { type: "presence-updated", names: msg.names }
        : null;
    case "error":
      return typeof msg.message === "string"
        ? { type: "error", message: msg.message }
        : null;
    default:
      return null;
  }
}
