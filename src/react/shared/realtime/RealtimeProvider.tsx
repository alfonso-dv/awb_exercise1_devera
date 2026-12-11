import type { ReactNode } from "react";
import { DATA_SOURCE } from "../api/http.ts";
import { RealtimeContext } from "./realtimeContext.ts";
import { useWorkspaceSocket } from "./useWorkspaceSocket.ts";

/**
 * Opens the ONE WebSocket connection for the whole app (in AppLayout) and
 * shares it via context. Only when the dev backend is used — the static build
 * on GitHub Pages has no server, so real-time is off there.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const socket = useWorkspaceSocket(DATA_SOURCE === "api");
  return <RealtimeContext value={socket}>{children}</RealtimeContext>;
}
