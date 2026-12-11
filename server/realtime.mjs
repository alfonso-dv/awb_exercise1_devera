// WebSocket endpoint for the shared Workspace — DEVELOPMENT ONLY, like the API.
// Runs on the same HTTP server (port 3001) at the path /ws. Vite proxies /ws
// in dev, so the browser connects to ws://localhost:5173/ws.

import { WebSocketServer } from "ws";
import { loadEvidenceIds, parseClientMessage } from "./messages.mjs";
import { createWorkspaceSession } from "./workspaceSession.mjs";

/** Largest message accepted; bigger ones close the connection (code 1009). */
const MAX_MESSAGE_BYTES = 4 * 1024;

/**
 * Attach the WebSocket server to an existing HTTP server.
 * @param {import("node:http").Server} httpServer
 */
export function attachRealtime(httpServer) {
  const wss = new WebSocketServer({
    server: httpServer,
    path: "/ws",
    maxPayload: MAX_MESSAGE_BYTES
  });
  // One shared Workspace for everybody (the exercise needs only one).
  const session = createWorkspaceSession();
  const validEvidenceIds = loadEvidenceIds();

  wss.on("connection", (socket, request) => {
    const name = session.join(socket);
    console.log(`[ws] open    ${name} (${request.socket.remoteAddress})`);

    socket.on("message", (data) => {
      const text = data.toString();
      console.log(
        `[ws] message ${session.nameOf(socket)}: ${text.slice(0, 200)}`
      );

      try {
        const result = parseClientMessage(text, validEvidenceIds);
        if (!result.ok) {
          console.warn(
            `[ws] rejected ${session.nameOf(socket)}: ${result.error}`
          );
          session.sendError(socket, result.error);
          return;
        }

        const message = result.message;
        switch (message.type) {
          case "request-state":
            session.sendState(socket);
            break;
          case "toggle-bookmark":
            session.toggleBookmark(message.evidenceId);
            break;
        }
      } catch (error) {
        // Safety net: a bug in a handler must not take the whole server down.
        console.error("[ws] handler failed:", error);
        session.sendError(socket, "The server could not process that message.");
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
