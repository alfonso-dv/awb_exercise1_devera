# Exercise 7 — Step-by-step demo guide

A presentation script for all 10 demos. For each demo: **have open**, **steps** and **say**. The
full answers are in `CHANGES/CHANGES_EXERCISE_7.md`, and the data-flow diagram is in
`docs/realtime-flow.md`.

---

## 0. Preparation (before class)

1. Command Prompt in the project folder:
   ```
   git checkout main
   git pull
   npm ci
   ```
   `npm ci` is needed: `ws` (the WebSocket library) is a new dependency.
2. Start backend + frontend **in two terminals** (you will stop the backend live in Demo 8):
   - Terminal 1: `npm run api` → shows `Case-data API (dev only) on http://localhost:3001/api`
     and `WebSocket (dev only) on ws://localhost:3001/ws`. **Keep this terminal visible**: it logs every
     WebSocket event (`[ws] open`, `[ws] message`, `[ws] close`, `[ws] rejected`).
   - Terminal 2: `npm run dev`
3. Open **two browser windows side by side** (not just two tabs, so the class sees both at once):
   - Window A: `http://localhost:5173/react.html#/workspace`
   - Window B: `http://localhost:5173/react.html#/evidence`
4. In window A open DevTools (F12) → **Console**. Optional: **Network** → filter `WS` → click the
   `ws` row → **Messages** tab shows every frame in and out.
5. Useful URLs (all on `http://localhost:5173/`):

| URL | For |
|---|---|
| `react.html#/sandbox/websocket` | Demo 2 (WebSocket lab) |
| `react.html#/workspace` | presence, shared bookmark list |
| `react.html#/evidence` | stars |
| `react.html#/dashboard` | "Bookmarked" count |

**Before every demo run:** if old bookmarks are left from testing, restart `npm run api` (Ctrl+C,
then `npm run api` again) — the shared set lives in memory, so a restart empties it.

---

## Demo 1 — HTTP request-response vs. WebSockets

**Have open:** `CHANGES/CHANGES_EXERCISE_7.md` → the table under "DEMO 1". DevTools → Network.

**Steps**
1. Reload window A. In Network, filter `api`: show the 5 requests (`/api/case`, `/api/evidence`,
   …) — each one request → one response → finished.
2. Change the filter to `WS`: there is one `ws` row with status **101** that stays open
   ("pending"). Click it → **Messages**: welcome, workspace-state, presence-updated.
3. Show the comparison table.

**Say:** "With `fetch` only the browser can start a conversation, and every request is over after
the answer. The WebSocket stays open, and the server can push a change the moment it happens.
Case data still uses REST — it's read-only and the same for everybody. Only the shared live part
(bookmarks, who's online) uses the socket." Then answer the 4 questions from the notes (polling,
why REST stays, when polling is OK, when SSE).

---

## Demo 2 — Minimal WebSocket lifecycle

**Have open:** window A on `react.html#/sandbox/websocket`; `server/realtime.mjs`;
`src/react/sandbox/WebSocketLab.tsx`; Terminal 1 visible.

**Steps**
1. Click **Connect** → status "connecting" → "open"; log shows `open`. Terminal 1:
   `[ws] open Investigator-NN`.
2. Click **Send one message** → log shows the message sent and the server's reply (`message`).
   Terminal 1: `[ws] message …`.
3. Click **Close (deliberately)** → `close code=1000 wasClean=true`, status "closed".
4. Stop the backend (Ctrl+C in Terminal 1). Click **Connect** → `error` + `close code=1006` →
   status **"failed"** (it never opened).
5. Start `npm run api` again, **Connect**, then stop the backend while connected →
   `close code=1006 wasClean=false` (network failure, not deliberate). Start `npm run api` again.

**Say:** "A WebSocket starts as an HTTP request with `Upgrade: websocket`; the server answers 101
and the connection switches protocol — that's why it works through normal ports and our Vite
proxy. Closed means it was open before; failed means it never opened. Code 1000 + wasClean = we
closed it on purpose; 1006 = the connection was lost."

---

## Demo 3 — Client identity and presence

**Have open:** `server/workspaceSession.mjs` (`randomName` line 10, `join` line 44, `leave`
line 54); `src/react/features/workspace/components/PresencePanel.tsx`.

**Steps**
1. Window A on `#/workspace`: top panel says "You are **Investigator-NN**" and lists connected
   names.
2. Window B: open `#/workspace` too → a second name appears **in both windows**.
3. Open a third tab on `#/workspace` → three names. Close that tab → its name disappears in A and
   B. Terminal 1 shows `[ws] close …`.

**Say:** "The server gives every connection a random name and keeps the real list in the `members`
Map. When a connection closes, `leave` removes it and tells everyone. If a laptop just loses power
there's no close message, so the name would stay until TCP times out — a heartbeat would fix that."

---

## Demo 4 — Small typed message protocol

**Have open:** `src/shared/protocol.ts`; `tsconfig.server.json`; `server/workspaceSession.mjs`
line 6 (JSDoc import of `ServerMessage`).

**Steps**
1. Show `protocol.ts`: `ClientMessage` and `ServerMessage`, each with a `type` field.
2. Show that the browser imports it (`useWorkspaceSocket.ts`) and the server uses it via JSDoc
   (`workspaceSession.mjs` line 6), checked by `tsconfig.server.json`.
3. Live: in `workspaceSession.mjs` line 47 change `type: "welcome"` to `type: "welcom"` → run
   `npm run typecheck` → error **TS2820** ("Did you mean 'welcome'?"). Undo the change
   (Ctrl+Z) and save.

**Say:** "Every message has a `type`, so a `switch` knows exactly which fields exist. Both sides
use the same file, so a typo becomes a compile error instead of a silent bug. But types disappear
at runtime — that's why the server also validates (Demo 9)."

---

## Demo 5 — In-memory shared server state

**Have open:** `server/workspaceSession.mjs` (lines 18–41: `bookmarks` Set, `members` Map,
`send`, `broadcast`); `server/realtime.mjs` lines 46–54 (the handler only calls session methods).

**Steps**
1. Window A on `#/evidence`: bookmark E01 and E04.
2. Open a **new** tab on `#/workspace` → it immediately lists E01 and E04 (it received
   `workspace-state` after joining).
3. Restart the backend (Ctrl+C, `npm run api`). The tabs reconnect → the bookmark list is
   **empty**.

**Say:** "The server's Set is the single source of truth; a new tab gets it right after joining.
It's memory only, so a restart loses it — fine for this exercise, a real app would use a database.
All sending goes through the session object, so handlers never loop over sockets themselves."

---

## Demo 6 — Live bookmark updates

**Have open:** both windows side by side: A on `#/evidence`, B on `#/workspace`. Optional:
`docs/realtime-flow.md` (diagram).

**Steps**
1. In A click the star on **E05** → B's Workspace list shows E05 **instantly**, no reload.
2. In B click **Remove** on E05 → A's star empties.
3. Switch B to `#/dashboard` → toggle a star in A → the "Bookmarked" number in B changes.
4. Terminal 1 shows `[ws] message Investigator-NN: {"type":"toggle-bookmark","evidenceId":"E05"}`.
5. (Optional) DevTools → Network → WS → Messages in A: outgoing `toggle-bookmark`, incoming
   `bookmarks-updated` with the whole list.

**Say:** trace the toggle using the diagram: "click → `toggle-bookmark` message → server checks
it and updates the Set → broadcasts the **whole** set to everyone, including me → each tab's
`setBookmarks` → React re-renders. I don't update optimistically: my own star changes when the
server's broadcast arrives, so all tabs always show exactly the server state."

---

## Demo 7 — Why bookmarks are easy to synchronize

**Have open:** `src/react/shared/state/BookmarksProvider.tsx` lines 56–72 (`toggleShared` sends
only; `current = realtime.bookmarks`).

**Steps**
1. At the same time: A bookmarks **E02**, B bookmarks **E07** → both windows end with both.
2. Both click the star on **E03** quickly one after the other → whatever the final state is, both
   windows show the **same** state.
3. Show the code: the UI never changes bookmarks locally in shared mode; it always shows
   `realtime.bookmarks` from the server.

**Say:** "A bookmark is just 'in the set or not'. Two people bookmarking different items can't
conflict — adding E02 and E07 gives the same result in any order. A shared text note would be much
harder: overlapping edits to the same text need merging. If two people toggle the same item, the
server applies them one after another — they cancel out, but everyone sees the same result. With a
version number the server could detect stale writes."

---

## Demo 8 — Disconnect and reconnect

**Have open:** both windows on `#/workspace`; `src/react/shared/realtime/useWorkspaceSocket.ts`
(line 17 `RECONNECT_DELAY_MS`, lines 65–72 `open` → `request-state`, lines 101–111 `close` →
one retry); `src/react/app/layout/LiveStatus.tsx`.

**Steps**
1. Point at the header pill: **Live** (green).
2. **Quick restart**: Ctrl+C in Terminal 1 and immediately `npm run api` again → pill shows
   **Reconnecting…** → **Live** again (one automatic retry after 2 s).
3. **Longer outage**: Ctrl+C and wait ~5 s → **Reconnecting…** → **Disconnected** with a
   **Reconnect** button. The Workspace shows a warning; stars and "Remove" are greyed out (hover:
   tooltip).
4. Start `npm run api`. Click **Reconnect** in window A only → Live.
5. **Missed changes**: while A is still disconnected (repeat step 3, then start the API and click
   Reconnect only in **B**), bookmark **E03** in B. Then click **Reconnect** in A → E03 appears in
   A, because A asks for the current state (`request-state`) on every connect.

**Say:** "After reconnecting we can't assume we missed nothing — broadcasts only go to open
connections. So the client always asks for the current state. While disconnected, clicks are
disabled on purpose: a local-only bookmark would be a lie that nobody else sees. A heartbeat would
also detect connections that die silently, e.g. a sleeping laptop."

---

## Demo 9 — Validation and security boundaries

**Have open:** `server/messages.mjs` (`parseClientMessage`, lines 28–66); Terminal 1; window A
Console.

**Steps**
1. In window A's Console paste (one line at a time):
   ```js
   const ws = new WebSocket("ws://localhost:5173/ws"); ws.onmessage = (e) => console.log(e.data);
   ```
   (If Chrome warns about pasting, type `allow pasting` first.)
2. Send bad messages, one by one:
   ```js
   ws.send("{bad json")
   ws.send(JSON.stringify({ type: "delete-everything" }))
   ws.send(JSON.stringify({ type: "toggle-bookmark", evidenceId: "E99" }))
   ws.send(JSON.stringify({ type: "toggle-bookmark", evidenceId: "<script>alert(1)</script>" }))
   ws.send("null")
   ```
   Each answers `{"type":"error","message":"…"}`; Terminal 1 shows `[ws] rejected …`; window B
   doesn't change; **the server keeps running**.
3. A valid one works: `ws.send(JSON.stringify({ type: "toggle-bookmark", evidenceId: "E01" }))`
   → E01 toggles in **both** windows.
4. Too big: `ws.send("x".repeat(10000))` → this console socket closes (code 1009); the app tabs
   stay Live.
5. `ws.close()`.

**Say:** "TypeScript types don't exist at runtime, and anyone can open a socket from the console,
so the server checks everything: valid JSON, a known type, an evidence id that really exists.
Before this fix, `null` crashed the whole server and `<script>` was stored and sent to everyone.
Validation protects the data and keeps the server up — but it's not login: anyone can still
connect, and a display name proves nothing."

---

## Demo 10 — Data flow and limitations

**Have open:** `docs/realtime-flow.md` (in VS Code: right-click → *Open Preview* to see the
Mermaid diagram, or view it on GitHub).

**Steps**
1. Walk through the diagram: button click → WebSocket message → validation + Set → broadcast →
   React state → UI, using the "Where each step lives" table.
2. Pick one step, e.g. **broadcast**, and read the "what breaks" row.
3. Read the limitations list.

**Say:** "If the broadcast silently stopped, not even my own star would change, because I wait for
the server — easy to notice. If it only reached the sender, only a second tab would reveal it —
that's why I always test with two tabs. For production we'd need login, rooms, a database, Redis
for multiple servers, heartbeats and backoff, and rate limiting. The protocol, server-side
validation, server as source of truth and request-state on reconnect can stay."

---

## If something goes wrong

| Problem | Fix |
|---|---|
| Pill says **Local only** | You opened the production build or Live Server. Use `npm run dev` and `http://localhost:5173/react.html`. |
| Pill stays **Disconnected** | Terminal 1 isn't running → `npm run api`, then click **Reconnect**. |
| `Cannot find module 'ws'` | Run `npm ci`. |
| Port 3001 in use | Another `npm run api` / `npm run dev:all` is still running — close that terminal. |
| Old bookmarks from testing | Restart `npm run api` (memory is cleared). |
