import { createContext, useContext } from "react";
import type { WorkspaceSocket } from "./useWorkspaceSocket.ts";

export const RealtimeContext = createContext<WorkspaceSocket | null>(null);

/** The shared-Workspace connection (status, name, presence, server bookmarks). */
export function useRealtime(): WorkspaceSocket {
  const value = useContext(RealtimeContext);
  if (!value)
    throw new Error("useRealtime() must be used inside <RealtimeProvider>");
  return value;
}
