// WebSocket endpoint for the shared Workspace — DEVELOPMENT ONLY, like the API.
// Runs on the same HTTP server (port 3001) at the path /ws. Vite proxies /ws
// in dev, so the browser connects to ws://localhost:5173/ws.

import { WebSocketServer } from "ws";
import { createWorkspaceSession } from "./workspaceSession.mjs";

/** @typedef {import("../src/shared/protocol.ts").ClientMessage} ClientMessage */

/**
 * Attach the WebSocket server to an existing HTTP server.
 * @param {import("node:http").Server} httpServer
 */
export function attachRealtime(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  // One shared Workspace for everybody (the exercise needs only one).
  const session = createWorkspaceSession();

  wss.on("connection", (socket, request) => {
    const name = session.join(socket);
    console.log(`[ws] open    ${name} (${request.socket.remoteAddress})`);

    socket.on("message", (data) => {
      const text = data.toString();
      console.log(`[ws] message ${session.nameOf(socket)}: ${text}`);

      /** @type {ClientMessage} */
      let message;
      try {
        message = JSON.parse(text);
      } catch {
        session.sendError(socket, "Message is not valid JSON.");
        return;
      }

      switch (message.type) {
        case "request-state":
          session.sendState(socket);
          break;
        case "toggle-bookmark":
          session.toggleBookmark(message.evidenceId);
          break;
      }
    });

    socket.on("close", (code, reason) => {
      console.log(
        `[ws] close   ${session.nameOf(socket)} code=${code} reason=${reason.toString() || "-"}`
      );
      session.leave(socket);
    });

    socket.on("error", (error) => {
      console.error(`[ws] error   ${session.nameOf(socket)}:`, error.message);
    });
  });

  return wss;
}
