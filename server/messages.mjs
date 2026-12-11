// Runtime validation of messages FROM the browser (Exercise 7, Demo 9).
// TypeScript types disappear at runtime, and anyone can open a WebSocket to
// this server and send anything — so every message is checked here before
// it can touch the shared state.

import { readFileSync } from "node:fs";

/** @typedef {import("../src/shared/protocol.ts").ClientMessage} ClientMessage */
/** @typedef {{ ok: true; message: ClientMessage } | { ok: false; error: string }} ParseResult */

/** The evidence ids that exist in the case data (read once at startup). */
export function loadEvidenceIds() {
  const file = new URL("../public/data/evidence.json", import.meta.url);
  /** @type {{ id: string }[]} */
  const items = JSON.parse(readFileSync(file, "utf8"));
  return new Set(items.map((item) => item.id));
}

/**
 * Parse and validate one incoming message.
 * Returns a clean ClientMessage (unknown extra fields are dropped) or an
 * error text for the client. Never throws.
 *
 * @param {string} text
 * @param {ReadonlySet<string>} validEvidenceIds
 * @returns {ParseResult}
 */
export function parseClientMessage(text, validEvidenceIds) {
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Message is not valid JSON." };
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { ok: false, error: "Message must be a JSON object." };
  }
  const msg = /** @type {Record<string, unknown>} */ (data);

  switch (msg.type) {
    case "request-state":
      return { ok: true, message: { type: "request-state" } };

    case "toggle-bookmark": {
      const id = msg.evidenceId;
      if (typeof id !== "string") {
        return {
          ok: false,
          error: "toggle-bookmark needs an evidenceId string."
        };
      }
      if (!validEvidenceIds.has(id)) {
        return { ok: false, error: `Unknown evidence id: ${id.slice(0, 40)}` };
      }
      return { ok: true, message: { type: "toggle-bookmark", evidenceId: id } };
    }

    default:
      return {
        ok: false,
        error: `Unknown message type: ${String(msg.type).slice(0, 40)}`
      };
  }
}
