/* eslint-disable no-console --
   This lab logs every WebSocket event to the console on purpose. */
import { useEffect, useRef, useState } from "react";
import { Panel } from "../shared/components/Panel.tsx";
import { useDocumentTitle } from "../shared/hooks/useDocumentTitle.ts";
import { workspaceSocketUrl } from "../shared/realtime/socketUrl.ts";

/**
 * Exercise 7, Demo 2 — the minimal WebSocket lifecycle, by hand.
 * Route: #/sandbox/websocket (not in the navigation). Needs `npm run api`.
 */

type LabStatus = "not connected" | "connecting" | "open" | "closed" | "failed";

export function WebSocketLab() {
  useDocumentTitle("WebSocket lab");
  const socketRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<LabStatus>("not connected");
  const [log, setLog] = useState<string[]>([]);

  function add(line: string): void {
    const time = new Date().toLocaleTimeString();
    console.log(`[ws-lab] ${line}`);
    setLog((prev) => [...prev, `${time}  ${line}`]);
  }

  function connect(): void {
    socketRef.current?.close();
    setStatus("connecting");
    add(`connecting to ${workspaceSocketUrl()} …`);

    const socket = new WebSocket(workspaceSocketUrl());
    socketRef.current = socket;
    let opened = false;

    socket.addEventListener("open", () => {
      opened = true;
      setStatus("open");
      add("open");
    });
    socket.addEventListener("message", (event: MessageEvent<string>) => {
      add(`message  ${event.data}`);
    });
    socket.addEventListener("error", () => {
      // The browser gives no details here on purpose (security); the close
      // event that always follows has the code.
      add("error");
    });
    socket.addEventListener("close", (event) => {
      add(
        `close    code=${event.code} wasClean=${event.wasClean} reason="${event.reason}"`
      );
      // Never opened = the connection attempt itself failed.
      setStatus(opened ? "closed" : "failed");
    });
  }

  function sendOne(): void {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) {
      add("not sent — the socket is not open");
      return;
    }
    const message = JSON.stringify({ type: "request-state" });
    socket.send(message);
    add(`sent     ${message}`);
  }

  function closeDeliberately(): void {
    // 1000 = normal closure, chosen by us.
    socketRef.current?.close(1000, "closed by the user");
  }

  // Close the socket if the page is left while it's open.
  useEffect(() => () => socketRef.current?.close(1000, "lab page left"), []);

  return (
    <section className="view active">
      <h2>Sandbox: WebSocket lab</h2>
      <div className="detail-stack">
        <Panel title={`Status: ${status}`}>
          <p>
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={connect}
            >
              Connect
            </button>{" "}
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={sendOne}
            >
              Send one message
            </button>{" "}
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={closeDeliberately}
            >
              Close (deliberately)
            </button>
          </p>
          <p className="hint-text">
            Try: Connect → Send → Close. Then stop the backend (Ctrl+C on npm
            run api) while connected, or click Connect while it is stopped, and
            compare the close codes.
          </p>
        </Panel>
        <Panel title="Event log">
          {log.length === 0 ? (
            <p className="hint-text">No events yet.</p>
          ) : (
            <pre className="evidence-detail-content">{log.join("\n")}</pre>
          )}
        </Panel>
      </div>
    </section>
  );
}
