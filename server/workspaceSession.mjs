// The ONE shared Workspace session (Exercise 7): who is connected and which
// evidence items are bookmarked. State lives in server memory only — a server
// restart resets it. Every send and broadcast goes through this object, so
// message handlers never loop over sockets themselves.

/** @typedef {import("../src/shared/protocol.ts").ServerMessage} ServerMessage */
/** @typedef {import("ws").WebSocket} WebSocket */

/** A random display name like "Investigator-42", not already taken. */
function randomName(/** @type {Set<string>} */ taken) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const name = `Investigator-${10 + Math.floor(Math.random() * 90)}`;
    if (!taken.has(name)) return name;
  }
  return `Investigator-${Date.now()}`;
}

export function createWorkspaceSession() {
  /** Source of truth for the shared bookmarks (evidence ids). */
  const bookmarks = new Set(/** @type {string[]} */ ([]));
  /** Connected sockets and their display names. */
  const members = new Map(/** @type {[WebSocket, string][]} */ ([]));

  /** @param {WebSocket} socket @param {ServerMessage} message */
  function send(socket, message) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  /** @param {ServerMessage} message */
  function broadcast(message) {
    for (const socket of members.keys()) send(socket, message);
  }

  function names() {
    return [...members.values()].sort();
  }

  function bookmarkList() {
    return [...bookmarks];
  }

  return {
    /** A new connection: give it a name, tell it the state, update presence. */
    join(/** @type {WebSocket} */ socket) {
      const name = randomName(new Set(members.values()));
      members.set(socket, name);
      send(socket, { type: "welcome", name });
      send(socket, { type: "workspace-state", bookmarks: bookmarkList() });
      broadcast({ type: "presence-updated", names: names() });
      return name;
    },

    /** A closed connection: remove it from presence and tell the others. */
    leave(/** @type {WebSocket} */ socket) {
      if (members.delete(socket)) {
        broadcast({ type: "presence-updated", names: names() });
      }
    },

    nameOf(/** @type {WebSocket} */ socket) {
      return members.get(socket) ?? "unknown";
    },

    /** Add or remove one evidence id, then send the WHOLE set to everyone. */
    toggleBookmark(/** @type {string} */ evidenceId) {
      if (bookmarks.has(evidenceId)) bookmarks.delete(evidenceId);
      else bookmarks.add(evidenceId);
      broadcast({ type: "bookmarks-updated", bookmarks: bookmarkList() });
    },

    sendState(/** @type {WebSocket} */ socket) {
      send(socket, { type: "workspace-state", bookmarks: bookmarkList() });
    },

    sendError(/** @type {WebSocket} */ socket, /** @type {string} */ message) {
      send(socket, { type: "error", message });
    }
  };
}
