// WebSocket endpoint for the shared Workspace — DEVELOPMENT ONLY, like the API.
// Runs on the same HTTP server (port 3001) at the path /ws. Vite proxies /ws
// in dev, so the browser connects to ws://localhost:5173/ws.

import { WebSocketServer } from "ws";

/**
 * Attach the WebSocket server to an existing HTTP server.
 * @param {import("node:http").Server} httpServer
 */
export function attachRealtime(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (socket, request) => {
    console.log(`[ws] open    from ${request.socket.remoteAddress}`);

    socket.on("message", (data) => {
      const text = data.toString();
      console.log(`[ws] message ${text}`);
      // Minimal lifecycle (Demo 2): answer every message once.
      socket.send(JSON.stringify({ type: "reply", received: text }));
    });

    socket.on("close", (code, reason) => {
      console.log(
        `[ws] close   code=${code} reason=${reason.toString() || "-"}`
      );
    });

    socket.on("error", (error) => {
      console.error("[ws] error  ", error.message);
    });
  });

  return wss;
}
