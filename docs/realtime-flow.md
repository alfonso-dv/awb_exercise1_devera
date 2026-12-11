# Real-time flow: one bookmark change, end to end (Exercise 7)

Example: two tabs are open on `http://localhost:5173/react.html#/evidence` while `npm run api`
and `npm run dev` are running. **Tab A** clicks the star on **E05**. **Tab B** sees it without a
reload.

```text
button click
→ WebSocket message
→ server validation and in-memory set
→ broadcast
→ React state
→ updated bookmark UI
```

```mermaid
sequenceDiagram
  participant Btn as Tab A: BookmarkButton
  participant Prov as Tab A: BookmarksProvider
  participant HookA as Tab A: useWorkspaceSocket
  participant Proxy as Vite dev server<br/>(proxy /ws, ws: true)
  participant WS as server/realtime.mjs
  participant Val as server/messages.mjs<br/>parseClientMessage
  participant Sess as server/workspaceSession.mjs<br/>bookmarks Set + members Map
  participant HookB as Tab B: useWorkspaceSocket
  participant UIB as Tab B: stars, Workspace list, Dashboard count

  Btn->>Prov: toggleBookmark("E05")
  Prov->>HookA: send({ type: "toggle-bookmark", evidenceId: "E05" })
  Note over Prov: no local change (no optimistic update)
  HookA->>Proxy: text frame '{"type":"toggle-bookmark","evidenceId":"E05"}'
  Proxy->>WS: same frame (one long-lived connection)
  WS->>Val: parseClientMessage(text, validEvidenceIds)
  Val-->>WS: ok (JSON, known type, E05 exists in evidence.json)
  WS->>Sess: toggleBookmark("E05")
  Note over Sess: E05 not in the Set → add it
  Sess-->>HookA: bookmarks-updated { bookmarks: [..., "E05"] }
  Sess-->>HookB: bookmarks-updated { bookmarks: [..., "E05"] }
  HookA->>HookA: parseServerMessage → setBookmarks(...)
  HookB->>HookB: parseServerMessage → setBookmarks(...)
  HookB-->>UIB: re-render: RealtimeContext → BookmarksProvider → useBookmarks()
  Note over UIB: star filled, Workspace lists E05,<br/>Dashboard "Bookmarked" count +1
```

If validation fails (bad JSON, unknown type, id like `E99`), the server sends
`{ type: "error", message }` **only to the sender**, logs `[ws] rejected …`, and the shared set
is unchanged.

## Where each step lives

| Step | File | What happens |
|---|---|---|
| 1. Button click | `src/react/features/evidence/components/BookmarkButton.tsx` | `toggleBookmark(id)` from `useBookmarks()`; disabled while not Live |
| 2. Client message | `src/react/shared/state/BookmarksProvider.tsx` → `toggleShared` | `realtime.send({ type: "toggle-bookmark", evidenceId })` |
| | `src/react/shared/realtime/useWorkspaceSocket.ts` → `send` | `JSON.stringify` + `socket.send`, only when the socket is OPEN |
| 3. Validation | `server/messages.mjs` → `parseClientMessage` | JSON? object? known `type`? existing evidence id? |
| 4. In-memory set | `server/workspaceSession.mjs` → `toggleBookmark` | add/remove in `bookmarks` (a `Set`) |
| 5. Broadcast | `server/workspaceSession.mjs` → `broadcast` | the **whole** set to every socket in `members` |
| 6. React state | `useWorkspaceSocket.ts` → `"message"` listener | `parseServerMessage` → `setBookmarks` |
| 7. UI | `BookmarksProvider` → `useBookmarks()` | stars, Workspace list and Dashboard count all derive from this one array |

Shared types for every arrow: `src/shared/protocol.ts` (`ClientMessage`, `ServerMessage`), used by
the browser code (TypeScript) and the server code (JSDoc, checked by `tsconfig.server.json`).

## What breaks if one step silently stops

| Step stops | What you would see | How you would notice |
|---|---|---|
| Client never sends | Star click does nothing in any tab | Nothing in the server log (`[ws] message …` missing); DevTools → Network → `ws` → Messages shows no outgoing frame |
| Server validation rejects everything | Nothing changes; console warning "The server rejected a message" | `[ws] rejected …` lines in the API terminal |
| Set not updated | Broadcast keeps the old set → star "un-clicks" itself | Late-joining tab shows the old state |
| Broadcast skipped | **Sender's own star doesn't change either** (no optimistic update) | Obvious immediately — this is why the sender waits for the broadcast |
| Broadcast to sender only | Tab A updates, Tab B doesn't until reload | Only visible with two tabs: the two-tab test is the real test |
| React state not set | Server is correct, UI stale until reconnect | Frames visible in DevTools, but UI unchanged |

## Limitations of this exercise

- **One shared session** for everybody who connects (no rooms, no per-case workspaces).
- **Memory only**: restarting `npm run api` deletes every shared bookmark.
- **No sign-in**: names are random and only for display. Anyone who can reach port 3001/5173 can
  connect and toggle bookmarks. No authorization, no rate limiting, no `Origin` check.
- **Dev only**: GitHub Pages serves static files and has no WebSocket server, so the deployed app
  stays "Local only" and keeps bookmarks in `localStorage`.
- **One server process**: the session lives in that process. Two server instances would each
  have their own Set and their own members.
- **Reconnect is simple**: one automatic retry after 2 s, then a manual **Reconnect** button. No
  exponential backoff, no heartbeat, so a silently dead connection (laptop sleep, Wi-Fi drop)
  may still look "Live" until TCP notices.
- **Whole-set broadcast**: fine for 18 evidence items, wasteful for thousands.
- **No versions**: the server does not detect stale writes. Two quick toggles of the same item
  simply cancel out.
- **Only bookmarks are shared**: notes, review edits and the hypothesis draft stay per browser.
