/**
 * URL of the Workspace WebSocket endpoint on the page's own host
 * (ws://localhost:5173/ws in dev — Vite proxies it to the Node server).
 * wss:// when the page itself is served over https.
 */
export function workspaceSocketUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}
