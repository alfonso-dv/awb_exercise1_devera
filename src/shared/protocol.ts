// The WebSocket message protocol of the shared Workspace (Exercise 7).
//
// Shared by BOTH sides: the React app imports these types directly, and the
// Node server (plain JavaScript) imports them through JSDoc
// (`@typedef {import("../src/shared/protocol.ts").ClientMessage}`) and is
// type-checked against them by `npm run typecheck` (tsconfig.server.json).
// Types only — nothing here exists at runtime, so the server still has to
// validate every incoming message itself (server/messages.mjs).

/** Messages the browser sends to the server. */
export type ClientMessage =
  { type: "toggle-bookmark"; evidenceId: string } | { type: "request-state" };

/** Messages the server sends to the browser. */
export type ServerMessage =
  /** Sent once, right after connecting: your display name. */
  | { type: "welcome"; name: string }
  /** The full shared bookmark set, sent to ONE client (on join / on request). */
  | { type: "workspace-state"; bookmarks: string[] }
  /** The full shared bookmark set after a change, broadcast to EVERY client. */
  | { type: "bookmarks-updated"; bookmarks: string[] }
  /** Everyone currently connected, broadcast when someone joins or leaves. */
  | { type: "presence-updated"; names: string[] }
  /** A message from this client was rejected (added without changing the others). */
  | { type: "error"; message: string };

export type ClientMessageType = ClientMessage["type"];
export type ServerMessageType = ServerMessage["type"];
