# Exercise 7 — Change log & answers

WebSockets & multiuser. Several browser tabs now share **one Workspace**: bookmarks made in one
tab appear in every other open tab without a reload, each tab gets a random name
(`Investigator-42`), the Workspace shows who is connected, and the header shows **Live /
Reconnecting… / Disconnected**. The WebSocket server runs inside the Exercise 6 Node API and keeps
its state **in memory only**.

Step-by-step presentation instructions: **`CHANGES/EXERCISE_7_DEMO_GUIDE.md`**.
Data-flow diagram + limitations: **`docs/realtime-flow.md`**. Layers: **`docs/ARCHITECTURE.md`**.

## Commits (in order)

| Commit message | Demo |
|---|---|
| `Remove leftover Demo 8 live edit (conditional hook call)` | fix: a leftover line from the Exercise 6 presentation broke `npm run lint` on main |
| `EX7 DEMO 2: Minimal WebSocket server and client lifecycle` | 2 |
| `EX7 DEMO 3/4/5: Typed protocol, presence and in-memory shared bookmarks` | 3, 4, 5 |
| `EX7 DEMO 6/7: Live bookmark updates across tabs` | 6, 7 |
| `EX7 DEMO 8: Reconnect once automatically and re-request the state` | 8 |
| `EX7 DEMO 9: Validate every incoming WebSocket message on the server` | 9 |
| `EX7: Notes, data-flow diagram and demo guide` | 1, 10, docs |

## New and changed files

| File | Role |
|---|---|
| `server/realtime.mjs` | WebSocket server on the same HTTP server as the API, path `/ws`, 4 KB message limit; logs `open` / `message` / `close` / `error` |
| `server/workspaceSession.mjs` | The one shared session: `bookmarks` (Set), `members` (Map socket → name), `join`, `leave`, `toggleBookmark`, `broadcast` |
| `server/messages.mjs` | `parseClientMessage`: runtime validation of every incoming message |
| `src/shared/protocol.ts` | `ClientMessage` / `ServerMessage` discriminated unions, shared by browser and server |
| `tsconfig.server.json` | Type-checks the server `.mjs` files (JSDoc) against `protocol.ts`; part of `npm run typecheck` |
| `src/react/shared/realtime/useWorkspaceSocket.ts` | The client connection: status, name, presence, bookmarks, one auto-reconnect |
| `src/react/shared/realtime/parseServerMessage.ts` | Client-side check of server messages |
| `src/react/shared/realtime/RealtimeProvider.tsx`, `realtimeContext.ts` | One connection per tab, shared through Context |
| `src/react/shared/state/BookmarksProvider.tsx` | "shared" mode (server set) in dev, "local" mode (localStorage) without a backend |
| `src/react/app/layout/LiveStatus.tsx` | The status pill in the header (+ **Reconnect** button) |
| `src/react/features/workspace/components/PresencePanel.tsx` | "You are …" + connected names in the Workspace |
| `src/react/sandbox/WebSocketLab.tsx` | Demo 2 lab: `#/sandbox/websocket` |
| `vite.config.ts` | Proxy `/ws` → `ws://localhost:3001` (`ws: true`) |
| `package.json` | `ws` + `@types/ws` (dev dependencies) |

## How to run

```
npm ci               # new dependency: ws
npm run api          # terminal 1: API + WebSocket on :3001
npm run dev          # terminal 2: Vite on :5173 (proxies /api and /ws)
```

(`npm run dev:all` still starts both in one terminal, but for Demo 8 you need to stop the backend
on its own.)

Open `http://localhost:5173/react.html#/workspace` in **two tabs** (or two windows side by side).

## Verification (scripted browser + Node checks)

- **Lab** (`#/sandbox/websocket`): Connect → `open` → Send → reply → Close deliberately →
  `close code=1000 wasClean=true`. Backend stopped → Connect → `error` + `close 1006` ("failed").
  Backend killed while open → `close code=1006 wasClean=false`.
- **Presence**: three tabs get three different names; closing one removes it from the others'
  list.
- **Live bookmarks**: star in tab A → filled in tab B; Workspace list and Dashboard "Bookmarked"
  count update without reload; works in both directions; a tab opened later gets the current set.
- **Reconnect**: backend restarted quickly → "Reconnecting…" → "Live". Backend down → after one
  retry "Disconnected" + **Reconnect** button; stars and "Remove" are disabled. Tab B bookmarks
  E03 while tab A is disconnected → tab A Reconnect → E03 shows up.
- **Validation**: before the fix, `{"type":"toggle-bookmark","evidenceId":null}`, `42` and
  `"HACKED-<script>"` went into the shared set and were broadcast to everyone, and the message
  `null` **crashed the server**. After: all rejected with an `error` message to the sender only,
  only real ids toggle, a 10 KB message closes that one socket with code 1009, the server stays
  up.
- **Production build** (`npm run build` + `npm run preview`, no backend): pill "Local only",
  bookmarks in `localStorage` as before, no WebSocket requests, no errors.
- `npm run lint`, `npm run format:check`, `npm run typecheck` clean. All Exercise 3–6 checks still
  pass. Vanilla app unchanged.

---

# DEMO 1 — HTTP request-response vs. WebSockets

| | Exercise 6 `fetch()` (`shared/api/http.ts`) | Exercise 7 WebSocket (`useWorkspaceSocket.ts`) |
|---|---|---|
| **Who can send** | Only the client asks; the server can only answer | Both sides, any time, after the connection is open |
| **How long it lives** | One request → one response → done | Opened once, stays open until a tab closes, the server stops or the network breaks |
| **How the client learns about a server change** | It doesn't — it has to ask again (reload, Try again, polling) | The server **pushes** it (`bookmarks-updated`) the moment it happens |
| **Message format** | HTTP request + response with status code and headers | Small text frames (our JSON messages), no status code per message |
| **Errors** | HTTP status (404, 500) or network `TypeError` | `error` / `close` events (code 1000, 1006, 1009 …) + our own `{ type: "error" }` message |
| **Used here for** | Case data: case, people, locations, evidence, timeline | Shared live state: bookmarks + presence |

**Why polling is worse for live bookmarks.** With polling every tab would ask "anything new?"
e.g. every 2 s. Almost all answers would be "no" (wasted requests and server work, times every
open tab), and a change still shows up only at the next poll (up to 2 s late). Faster polling =
more waste; slower polling = more delay. A WebSocket sends one message only when something really
changed, and it arrives immediately.

**Why REST is still needed for case data.** The case data is read-only, loaded once and the same
for everybody. HTTP is the right tool for that: simple GET, status codes, caching, it works on
GitHub Pages as static files, and each request can be retried or cancelled on its own. The
WebSocket only carries the small part that is **shared and changes while you watch**
(bookmarks, presence). Pushing 18 evidence records through the socket would re-invent HTTP badly.

**When polling is reasonable.** When changes are rare and a delay doesn't matter (e.g. "check for
a new report every 5 minutes"), when only a few clients exist, when the infrastructure doesn't
support WebSockets (some proxies/hosting, e.g. GitHub Pages has no server at all), or for a quick
prototype — polling is just normal `fetch` and needs no extra server code.

**When Server-Sent Events fit better.** When data flows **only from server to client**: live
notifications, a news ticker, progress of a long job, a log stream. SSE is plain HTTP, reconnects
automatically and is easier to run behind proxies. For our bookmarks the client also sends
(toggles), so a WebSocket fits; SSE + normal `POST` requests for the toggles would also work.

---

# DEMO 2 — Minimal WebSocket lifecycle

Server: `server/realtime.mjs` (logs `[ws] open / message / close / error` in the API terminal).
Client: `src/react/sandbox/WebSocketLab.tsx`, route `#/sandbox/websocket` (logs every event on the
page and in the console as `[ws-lab]`). Status: not connected → connecting → open → closed /
failed.

**Why an HTTP handshake?** The browser opens a normal HTTP request with `Upgrade: websocket`; the
server answers `101 Switching Protocols`, and from then on the same TCP connection speaks the
WebSocket protocol. Starting as HTTP means it uses the normal ports (80/443), passes through
proxies and firewalls that already allow HTTP, can carry cookies/headers (for auth later), and
the server can refuse it like any HTTP request (wrong path → 400/404). That's also why our Vite
proxy can forward it (`ws: true`) and why it can share the port with the Express API.

**Open vs. closed vs. failed.**
- **Open**: `open` fired, `readyState === OPEN`, both sides can send.
- **Closed**: it *was* open, then `close` fired (with a code: 1000 = normal, 1006 = connection
  lost).
- **Failed attempt**: it was never open: the browser fires `error` and then `close` (code 1006)
  without an `open` before. In the lab this is "failed" (backend not running).

**Deliberate close vs. network failure.** A deliberate close sends a close frame with a code →
`close` event with `code 1000` and `wasClean === true` (lab: "Close deliberately"; app: cleanup
calls `close(1000, "app closed")`). A network failure has no close frame → `code 1006`,
`wasClean === false`. In the app we additionally set our own flag `closedByUs` in the effect
cleanup, so our own close is never shown as "disconnected".

---

# DEMO 3 — Client identity and presence

`workspaceSession.join()` gives each connection a random unused name (`randomName`), sends it
`welcome { name }` and broadcasts `presence-updated { names }`. The Workspace page shows it in
`PresencePanel.tsx`: "You are **Investigator-42**" + the list of everybody connected.

**Where does the authoritative list live?** On the server: the `members` Map in
`server/workspaceSession.mjs` (socket → name). Browsers only display the copy they were sent.

**What happens on close?** The `close` handler in `realtime.mjs` calls `session.leave(socket)`,
which removes the entry and broadcasts the new `presence-updated` list to everyone left.

**Tab crash / laptop loses power.** Then no close frame is sent. The server only notices when TCP
gives up (a write fails or the OS times out the connection), which can take a long time. Until
then the name stays in the list ("ghost user"). A heartbeat (ping/pong every ~30 s, drop sockets
that don't answer) would fix that.

**Showing which evidence someone views.** A new client message, e.g.
`{ type: "viewing"; evidenceId: string | null }`, sent when the route `/evidence/:id` changes; the
server stores `viewing` per member (Map socket → `{ name, viewing }`) and presence becomes
`{ type: "presence-updated"; members: { name: string; viewing: string | null }[] }`.

---

# DEMO 4 — Small typed message protocol

`src/shared/protocol.ts` defines exactly the required unions (plus `error { message }` for
Demo 9). The browser imports it directly. The server `.mjs` files import it as JSDoc types and are
checked by `tsconfig.server.json` (part of `npm run typecheck`, so CI checks it too). Test: write
`type: "welcom"` in `workspaceSession.mjs` → typecheck fails with TS2820.

**Why a `type` discriminator?** With one object full of optional fields
(`{ name?, bookmarks?, names? }`) you can't tell what a message *is*, every field could be missing,
and nonsense combinations type-check. With `type`, a `switch (message.type)` narrows the type:
inside `case "welcome"` TypeScript knows `name` is a string, and it warns if a case is missing.
Each message is one clear, documented shape.

**How are they shared, what does it prevent?** One file, `src/shared/protocol.ts`, used by both
sides (browser via import, server via JSDoc `import(...)` + checkJs). It prevents the two sides
from drifting apart: a renamed or misspelled type or field (`evidenceID` vs `evidenceId`) becomes a
compile error instead of a message that is silently ignored at runtime.

**Adding a note update without touching bookmarks.** Add new union members:
`{ type: "update-note"; evidenceId: string; text: string }` (client) and
`{ type: "note-updated"; evidenceId: string; text: string; by: string }` (server). Existing
messages keep their shape; old code just doesn't handle the new `type`. Add the matching `case` in
the server validator and in `parseServerMessage`.

**Where should runtime validation go?** Wherever data crosses a trust boundary, i.e. where JSON
arrives: on the **server** for every client message (`server/messages.mjs`, the important one) and
in the browser for server messages (`parseServerMessage.ts`). Types disappear at runtime; only
these checks really run.

---

# DEMO 5 — In-memory shared server state

`server/workspaceSession.mjs` holds the state (`bookmarks` Set) and the connections (`members`
Map). Every `send` and `broadcast` goes through that object; the message handler in
`realtime.mjs` only calls `session.join / leave / toggleBookmark / sendState`, never loops over
sockets. A new client gets `welcome` + `workspace-state` right after joining.

**Why the server is the source of truth.** Each browser only knows what it was told and may be
out of date (offline, a missed message, an old tab, a bug, or a manipulated client). If every
browser trusted its own copy, the tabs would drift apart and there'd be no answer to "what is
bookmarked?". One place decides; everyone else shows its copy.

**What is lost on restart, why OK?** All shared bookmarks and the presence list (they're just a
`Set` and a `Map` in the Node process). Clients reconnect and get the empty set. Fine here: the
exercise is about the real-time flow, the data is a demo, and it keeps the server tiny (no DB).

**Two isolated sessions.** Keep several sessions in a `Map<sessionId, session>` (each with its own
Set + members). The client says which one it joins (URL `/ws?session=case-7`, or a
`join-session` message); the server stores socket → session and broadcasts only within that
session. `createWorkspaceSession()` is already a factory, so this is mainly a lookup.

**Why a database/session store in production?** To survive restarts and deployments, to share
state between several server instances (e.g. Redis + pub/sub for broadcasts), for history /
audit ("who bookmarked what when"), and because memory is limited.

---

# DEMO 6 — Live bookmark updates

**Trace of one toggle** (full diagram: `docs/realtime-flow.md`):
1. Tab A: click the star → `BookmarkButton` → `toggleBookmark("E05")` from `useBookmarks()`.
2. `BookmarksProvider.toggleShared` → `realtime.send({ type: "toggle-bookmark", evidenceId: "E05" })`
   → `useWorkspaceSocket.send` → `socket.send(JSON.stringify(...))`.
3. Server `realtime.mjs` `message` handler → `parseClientMessage` (valid) →
   `session.toggleBookmark("E05")` → adds E05 to the Set.
4. `broadcast({ type: "bookmarks-updated", bookmarks: [...] })` to **every** member, tab A included.
5. Each tab: `message` listener → `parseServerMessage` → `setBookmarks(...)` (React state in
   `useWorkspaceSocket`) → `RealtimeContext` → `BookmarksProvider` → `useBookmarks()`.
6. React re-renders: star filled, Workspace list shows E05, Dashboard count goes up.

**Why the whole set instead of operations?** The set is tiny (≤ 18 ids). Sending all of it makes
every message self-contained: the client just replaces its state, no "apply add/remove in order",
no "did I miss an operation?" — a missed or duplicate message fixes itself with the next one. The
same message type also works for the initial state. With operations you'd need ordering, gaps
detection and a way to re-sync.

**Sender: own broadcast or optimistic?** We chose: **wait for the broadcast** (no optimistic
update). Over a local connection the round trip takes a few ms, so it feels instant, and the UI
always shows exactly what the server has — no "my tab says bookmarked, the server says not" after
a rejected or lost message. Optimistic updates are better when latency is high; then you must
roll back or reconcile when the server's answer differs.

**If the state got very large.** Send only changes (`bookmark-added { id }` / `bookmark-removed`)
with a version number, so a client can detect gaps and then ask for the full state again
(`request-state`). Also: only send to clients in the same session/room, compress
(permessage-deflate), or send ids only and let clients fetch details via REST.

---

# DEMO 7 — Why bookmarks are easy to synchronize

A bookmark is set-like: each evidence id is **in** the set or **not** — no order, no content, no
partial state. The UI derives everything (star, Workspace list, Dashboard count) from the latest
server set (`realtime.bookmarks` in `BookmarksProvider`), never from a local copy. Demo: bookmark
E02 in tab A and E07 in tab B at the same time → both tabs end up with both.

**Which conflict is avoided?** Two users bookmarking **different** items touch different set
members, so there is no "lost update": adding E02 and adding E07 commute (the order doesn't
matter, the result is the same). Nobody overwrites anybody.

**Why a set is simpler than a shared text note.** A set has two states per id. A note is ordered
text: two people editing at once change overlapping positions; "last write wins" deletes one
person's typing, and merging needs algorithms (OT / CRDTs), cursors, and per-character history.

**Two users toggle the same item at nearly the same time.** The server handles messages one after
another (Node is single-threaded). E.g. E05 unbookmarked: A's toggle adds it, B's toggle removes
it again → final state "not bookmarked", and both tabs show that after the second broadcast. The
result is consistent everywhere, but one user's intent got undone. That's the weakness of
"toggle"; explicit `add` / `remove` messages would make both end up "bookmarked".

**Version numbers for stale writes.** The server keeps `version` (a counter, +1 on each change)
and sends it with every `workspace-state` / `bookmarks-updated`. The client sends the version it
last saw with each change (`{ type: "toggle-bookmark", evidenceId, baseVersion: 12 }`). If the
server is already at 13, the write was based on stale state: reject it or warn, and send the
current state.

---

# DEMO 8 — Disconnect and reconnect

Header pill `LiveStatus.tsx`: **Live** (green) / **Connecting…** / **Reconnecting…** (orange) /
**Disconnected** (red, with a **Reconnect** button) / **Local only** (no backend in production).
`useWorkspaceSocket.ts`: on an unexpected `close` it waits 2 s and tries **once**
(`RECONNECT_DELAY_MS`); if that fails → "Disconnected". On every `open` it sends `request-state`.
While not Live, stars and "Remove" are disabled with a tooltip, and the Workspace shows a warning.

**Why request the state after reconnecting?** While disconnected, other tabs may have changed
bookmarks, and those broadcasts were sent to *open* connections only — ours wasn't one, so they're
gone. Also, the server may have restarted (empty set). Only asking for the current state makes
sure the tab shows the truth.

**What the user sees while disconnected and why clicks are handled deliberately.** A clear
"Disconnected" status and a message that bookmarks can't be changed. Clicks are disabled because
a message can't be sent anyway; silently changing only the local UI would show a bookmark that
nobody else sees and that disappears (or conflicts) after reconnecting. Alternatives would be a
visible queue ("will be sent when back online") — but that needs conflict handling.

**What a heartbeat detects.** A connection that is dead without anybody saying so: laptop sleep,
Wi-Fi switch, a router or proxy dropping an idle connection, the other side crashing. TCP may not
report that for minutes, so no `close`/`error` fires and the app keeps showing "Live". A
ping/pong every few seconds with a timeout notices it quickly (both server: remove ghost users;
and client: show "Reconnecting…").

---

# DEMO 9 — Validation and security boundaries

`server/messages.mjs` → `parseClientMessage(text, validEvidenceIds)` checks: valid JSON → a JSON
object (not `null`, number, array) → a known `type` → for `toggle-bookmark` a string `evidenceId`
that exists in `public/data/evidence.json`. Rejected → `{ type: "error", message }` to the sender
only + `[ws] rejected …` in the log; state unchanged. `maxPayload: 4 KB` closes sockets that send
huge messages (code 1009). A `try/catch` around the handler is the last safety net.

**Why not trust TypeScript or the UI?** TypeScript types are removed when compiling; at runtime
the server receives just text. And anyone can send anything: browser DevTools console
(`new WebSocket(...)`), a script, an old or modified client. The UI only limits what *honest*
users click. Before the fix, `null` as a message crashed the whole server and `"HACKED-<script>"`
was stored and broadcast to everyone.

**What validation provides without sign-in — and what not.** It provides **integrity and
availability**: the shared state only ever contains real evidence ids, malformed input can't crash
the server or reach other users, oversized messages are dropped. It does **not** provide
**authentication** (who are you?), **authorization** (are you allowed to change this?), protection
against valid-but-unwanted actions (someone un-bookmarking everything), rate limiting / flooding,
or an `Origin` check against other websites connecting.

**Impersonating a display name.** Names are assigned by the server, so a client can't send "I am
Investigator-17". But there is no proof behind a name: a malicious client can open many
connections until it gets the name it wants, or wait until a user disconnects and grab their name
(names are reused). Others can't tell the difference. And since nothing is tied to a person, every
toggle is anonymous. Fix: real login, names from the account, server-side IDs.

---

# DEMO 10 — Data flow and limitations

Diagram, step table, "what breaks" table and limitations: **`docs/realtime-flow.md`**.

**One step that silently stops: the broadcast.** If `session.toggleBookmark` updated the Set but
never broadcast, *no tab* would change — not even the one that clicked, because the sender waits
for the broadcast (no optimistic update). You'd notice immediately: click a star, nothing happens,
but the API log shows `[ws] message … toggle-bookmark`, and a reload/reconnect suddenly shows the
bookmark. If it only broadcast to the sender, that's sneakier: tab A looks perfect and only the
**second tab** shows the bug — which is why the demo always uses two tabs.

**Production: what changes, what can stay.**
- **Must change**: authentication + authorization (real users, `Origin` check, `wss://`), sessions
  / rooms per case, persistence in a database, a shared store + pub/sub (e.g. Redis) when there's
  more than one server instance, heartbeats + exponential backoff with jitter, rate limiting,
  versioned state / stale-write detection, monitoring, and a WebSocket-capable host (GitHub Pages
  isn't).
- **Can stay**: the discriminated-union protocol in one shared file, server-side validation of
  every message, the server as the single source of truth, "request-state on every (re)connect",
  set-like bookmarks with whole-state snapshots (while the data stays small), the session object
  that owns all sends/broadcasts, the React side (one connection hook in a provider, UI derived
  from server state, a visible connection status), and REST for read-only case data.

---

# Optional extension questions (short answers)

**Live notes with an editing indicator, no merge algorithm.** Treat a note as owned while someone
edits it: `start-editing { evidenceId }` / `stop-editing` messages; the server broadcasts
"Investigator-42 is editing E05" and other tabs show the note read-only until it's released
(with a timeout in case the editor disappears). Saving sends the whole text. One writer at a time,
so nothing to merge.

**Last-write-wins with a warning.** Each note has a version; a save sends the version it started
from. If the server has a newer one, it still saves (last write wins) but tells the user "Someone
else changed this note since you opened it" (and maybe shows the other text). Fine for short
notes. Bad for long documents: two people editing different paragraphs for 20 minutes — one save
throws away the other person's whole work.

**Optimistic UI with reconciliation.** Update the local state at once and remember the change as
"pending" (with an id). When the server's broadcast arrives, replace the local state with the
server's (it's the truth) and drop the pending change; if the server answers with an error,
roll back and show a message. Changes still pending are re-applied on top of the newest server
state until confirmed.

**Duplicates / stale messages across reconnects.** TCP only guarantees order *within one*
connection. A reconnect is a new connection: a message sent just before the drop may or may not
have arrived — the client doesn't know, retries, and the server applies it twice (a toggle would
undo itself). Broadcasts sent while you were gone are lost; your state is stale until
`request-state`. And an answer from the old connection can arrive after newer state from the new
one. Fix with message ids (dedupe), versions (ignore older state), and idempotent operations
(`add`/`remove` instead of `toggle`).
