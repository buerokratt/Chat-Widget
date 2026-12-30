# Parity suite

These Playwright specs record how the current widget behaves. The rebuilt widget must pass the same specs (see [docs/restructure](../../docs/restructure/README.md)).

Each spec checks three things:

1. **The user flow**, using only roles and the Estonian labels a user sees.
2. **The Ruuter contract**: everything the widget sent to Ruuter (method, path, query, body), compared with `contract/<flow>.json`.
3. **Screenshots** at key points, compared with `screenshots/<spec>/<name>-linux.png`.

## Running

By default the suite runs against the current widget, built into the repository's `dist/` folder. That build still uses npm, from the repository root:

```sh
npm ci --legacy-peer-deps
npm run webpack
```

Then, from `widget-restructure/`:

```sh
pnpm install
pnpm e2e                # run the suite
pnpm e2e:docker         # build the current widget and run the suite in the CI image (needed for screenshot checks)
```

To run the specs against another build, point `PARITY_BUNDLE_DIR` at its output folder. It must contain `widget_bundle.js`. The path is relative to `widget-restructure/`.

```sh
PARITY_BUNDLE_DIR=dist pnpm e2e
```

### Screenshots

Fonts render differently on each OS, so baselines are kept per platform:

- **Linux** baselines are committed. CI checks them, and `pnpm e2e:docker` produces the same pixels locally.
- **macOS and Windows** baselines are written on your first local run and ignored by git. They only catch changes on your own machine.

### Updating recordings

Locally, a missing contract or screenshot is recorded on the first run. In CI it fails the run. To rewrite existing recordings after an intended change:

```sh
pnpm e2e:docker --update-snapshots    # Linux screenshots and contracts
```

Review the diff of `contract/*.json` with care: it is the API the backend sees.

## How it works

Each test starts its own server (`support/mock-backend.ts`). It serves:

| Path | What |
|---|---|
| `/<page>.html` | a host page from `pages/`, with `window._env_` injected |
| `/widget_bundle.js`, chunks, `static/` | the bundle under test |
| `/backoffice/...` | a small stateful Ruuter mock. Every request is recorded. |
| `/public/v1/notifications/events` | the notifications SSE stream. The test pushes events with `backend.pushMessage()`. The bot's auto-reply waits until the chat's stream is open, so it always arrives the same way. |

The browser clock is frozen at `FIXED_NOW` (Tuesday 3 March 2026, 10:00 in Tallinn), so timestamps and holiday lists are the same on every run. Specs move it forward with `advanceClock()`, because the widget tells messages apart by their timestamp.

### The contract files

`support/contract.ts` builds the contract from the recorded requests:

- **`reads`**: GETs and the POSTs Ruuter uses for reading (`/chats/get`, `/chats/messages/all`, `/chats/estimated-waiting-time`). They are stored as a sorted set of distinct requests, because how often a read repeats is not part of the contract.
- **`writes`**: every other request, in order, duplicates kept. A message sent twice shows up as a difference.
- The test server's origin becomes `{{origin}}`, and `endUserOs` (browser name and version) becomes `{{user-agent}}`.

## Flows covered

| Spec | Flows | Contract files |
|---|---|---|
| `open.spec.ts` | launcher, open with greeting, minimise; hidden when Bürokratt is inactive or outside office hours | `open`, `inactive`, `outside-office-hours` |
| `send-and-receive.spec.ts` | first message starts the chat, bot reply, second message, CSA message over SSE | `send-and-receive` |
| `end-chat.spec.ts` | end-user closes the chat (feedback off) | `end-chat` |
| `feedback.spec.ts` | rating while closing; rating after a CSA ends the chat | `feedback-on-close`, `feedback-after-csa-end` |
| `reload.spec.ts` | reload with an active chat; stored chat that ended meanwhile | `reload-active-chat`, `reload-ended-chat` |
| `multi-widget.spec.ts` | two widgets with their own instance id, domain, chat and storage | `multi-widget` |
| `iframe.spec.ts` | cross-origin iframe: `postMessage({ isOpened, isFullScreen })` and the host resizing the frame | `iframe` |

## Current behaviour worth knowing

The specs record these as they are today. Some may be bugs; they are recorded so that any change is deliberate.

- **Text feedback can't be reached.** The widget-config reducer always sets `feedbackNoticeActive` to `false`, so no feedback text field is shown and `/chats/feedbacks/text` is never called.
- **Read receipts.** When a CSA message is shown, the widget posts a `message-read` event to `/chats/messages/add`.
- **`/tim/add-key`** is called after every `/chats/init` (from `src/store/middlewares/chatApiListener.ts` in the current widget).
- **Ended chats are restored.** A stored chat id whose chat has ended opens the window in its ended state: old messages, input disabled, only a close button.
- **Minimise after full screen** posts `{ isOpened: false, isFullScreen: true }` to the host page.
- **The notifications URL path is dropped.** The SDK resolves `/public/v1/notifications/events` against `NOTIFICATION_NODE_URL`, so any path in that URL is ignored.
- **The multi-widget page moves widget B with CSS** that targets the current widget's class names, as `public/multi-widget-test.html` does. The rebuilt widget needs its own way to do this before `multi-widget.spec.ts` can run against it.
