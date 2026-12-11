import { useEffect, useRef, useState } from "react";
import type { ClientMessage } from "../../../shared/protocol.ts";
import { parseServerMessage } from "./parseServerMessage.ts";
import { workspaceSocketUrl } from "./socketUrl.ts";

/**
 * off          = real-time is not available here (static build, no server)
 * connecting   = first connection attempt in progress
 * live         = connected, receiving updates
 * disconnected = the connection is gone
 */
export type SocketStatus = "off" | "connecting" | "live" | "disconnected";

export interface WorkspaceSocket {
  status: SocketStatus;
  /** My display name, from the server's "welcome". */
  name: string | null;
  /** Everyone connected (presence), from the server. */
  names: readonly string[];
  /** The server's latest shared bookmark set; null until it has arrived. */
  bookmarks: readonly string[] | null;
  /** The last message the server rejected, if any. */
  lastError: string | null;
  /** Send a message; false if the socket isn't open. */
  send: (message: ClientMessage) => boolean;
}

/**
 * One WebSocket connection to the shared Workspace, open while the component
 * using it is mounted. Everything shown comes from what the server sends:
 * the browser keeps no bookmark state of its own here.
 */
export function useWorkspaceSocket(enabled: boolean): WorkspaceSocket {
  const [status, setStatus] = useState<SocketStatus>(
    enabled ? "connecting" : "off"
  );
  const [name, setName] = useState<string | null>(null);
  const [names, setNames] = useState<readonly string[]>([]);
  const [bookmarks, setBookmarks] = useState<readonly string[] | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;

    // Set by our cleanup: a close we caused is not a "disconnect".
    let closedByUs = false;
    const socket = new WebSocket(workspaceSocketUrl());
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      setStatus("live");
      const request: ClientMessage = { type: "request-state" };
      socket.send(JSON.stringify(request));
    });

    socket.addEventListener("message", (event: MessageEvent<unknown>) => {
      const message = parseServerMessage(event.data);
      if (!message) {
        console.warn("Ignoring an unknown message from the server", event.data);
        return;
      }
      switch (message.type) {
        case "welcome":
          setName(message.name);
          break;
        case "workspace-state":
        case "bookmarks-updated":
          setBookmarks(Object.freeze([...message.bookmarks]));
          break;
        case "presence-updated":
          setNames(message.names);
          break;
        case "error":
          console.warn("The server rejected a message:", message.message);
          setLastError(message.message);
          break;
      }
    });

    socket.addEventListener("close", () => {
      if (!closedByUs) setStatus("disconnected");
    });

    // Cleanup: close OUR socket when the app unmounts (and before
    // StrictMode's dev re-run), and don't treat that as a lost connection.
    return () => {
      closedByUs = true;
      socket.close(1000, "app closed");
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [enabled]);

  function send(message: ClientMessage): boolean {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }

  return { status, name, names, bookmarks, lastError, send };
}
