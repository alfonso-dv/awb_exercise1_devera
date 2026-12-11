import { useEffect, useState, type ReactNode } from "react";
import type { EvidenceId } from "../../../types.ts";
import { readStoredBookmarks, writeStoredBookmarks } from "../../../storage.ts";
import { STORAGE_KEY_BOOKMARKS } from "../../../state.ts";
import { useRealtime } from "../realtime/realtimeContext.ts";
import { frozenBookmarks, toggleBookmarkId } from "./bookmarks.ts";
import { BookmarksContext, type BookmarksValue } from "./bookmarksContext.ts";

interface BookmarksProviderProps {
  children: ReactNode;
}

/**
 * Makes the bookmark state (plus the toggle function) available to every
 * component below it via useBookmarks(). Placed in AppLayout.
 *
 * Two modes:
 * - shared (Exercise 7, dev backend running): the bookmarks ARE the server's
 *   latest set, received over the WebSocket. A toggle is only sent to the
 *   server; the UI changes when the server's broadcast comes back — for this
 *   tab and every other tab at the same time.
 * - local (static build, no server): this browser's localStorage, as before.
 */
export function BookmarksProvider({ children }: BookmarksProviderProps) {
  // Lazy initialiser: localStorage is read once, on the first render only.
  const [bookmarks, setBookmarks] = useState<readonly EvidenceId[]>(() =>
    frozenBookmarks(readStoredBookmarks())
  );

  // Subscription: when ANOTHER tab (e.g. the vanilla app, or a second React
  // tab) changes the bookmarks in localStorage, the browser fires a "storage"
  // event in this tab. Re-read and update, so this tab never shows a stale
  // bookmark list. The cleanup removes the listener when the provider
  // unmounts (and before StrictMode's dev re-run), so there is never more
  // than one listener.
  useEffect(() => {
    function handleStorage(event: StorageEvent): void {
      if (event.key === STORAGE_KEY_BOOKMARKS || event.key === null) {
        setBookmarks(frozenBookmarks(readStoredBookmarks()));
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const realtime = useRealtime();
  const shared = realtime.status !== "off";

  function toggleLocal(id: EvidenceId): void {
    const next = toggleBookmarkId(bookmarks, id);
    setBookmarks(next);
    writeStoredBookmarks(next);
  }

  function toggleShared(id: EvidenceId): void {
    // No local change: wait for the server's "bookmarks-updated" broadcast.
    realtime.send({ type: "toggle-bookmark", evidenceId: id });
  }

  const current: readonly EvidenceId[] = shared
    ? (realtime.bookmarks ?? [])
    : bookmarks;

  const value: BookmarksValue = {
    bookmarks: current,
    isBookmarked: (id) => current.includes(id),
    toggleBookmark: shared ? toggleShared : toggleLocal,
    mode: shared ? "shared" : "local",
    canToggle:
      !shared || (realtime.status === "live" && realtime.bookmarks !== null)
  };

  return <BookmarksContext value={value}>{children}</BookmarksContext>;
}
