# Local browser tests

See the [local E2E backlog](../../docs/e2e-local-todo.md) for verified scenarios,
menu/dialog coverage, and the next-up queue. The [testing index](../../docs/e2e-testing-todo.md)
defines shared completion rules and links the separate connected backlog.

Run from the `web` package:

```sh
npm test
npm run test:local
npm run test:local -- tests/local/editor.spec.ts
npm run test:local -- tests/local/timeline.spec.ts
npm run test:local -- tests/local/editor-sequences.spec.ts
```

Both `npm test` and `test:local` select only `tests/local`. The configuration
builds and serves the local product. No accounts or API
servers are needed. Install Chromium with `npx playwright install chromium`,
or use an installed Chrome with `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome`.

Import `test` and `expect` from `./fixtures`. The automatic fixture rejects
unexpected hosted requests and uncaught browser errors. Each test gets an
isolated browser context; no documents or settings carry over between tests.

`editor.spec.ts` covers document switching and undo isolation, splitting while
edits are unsaved, bidirectional pane synchronization, and restoration after
reload. Helpers in `fixtures.ts` create and switch documents through the UI and
read persisted draft text through the page references used during restoration.
Use keyboard input for editing behavior and `fill` to set up initial text.

`timeline.spec.ts` exercises the real bundled timeline iframe: typing and
changing an event updates its rendered label and dates; moving and resizing
an event updates the source. Exact persisted text checks protect unrelated
events, notes, and whitespace, followed by reload checks. Pointer distances
are calibrated against two known event dates rather than fixed pixels.
The pane-restoration regression checks both editor/timeline and reversed
timeline/editor layouts after reload, without manually reopening either view.

`editor-sequences.spec.ts` runs three seeded sequences, each starting with
unsaved document switches and a split, then exploring combinations of typing,
creating documents, switching tabs, saving, and reloading. A small independent
model checks visible text after every action and all persisted documents when
saving. Time stays paused between saves. Each sequence ends by reopening every
tab after a reload to check documents that were hidden during exploration.

Replay a seed or explore a new one:

```sh
EDITOR_SEQUENCE_SEED=documents-2 npm run test:local -- tests/local/editor-sequences.spec.ts
EDITOR_SEQUENCE_SEED=my-new-seed npm run test:local -- tests/local/editor-sequences.spec.ts
```

The seed, attempted actions, and expected model are attached as
`editor-sequence.json`; every action is also a named Playwright step. These are
bounded generated sequences, without automatic shrinking. Keep a minimal
deterministic regression test when a generated sequence uncovers a bug.

For autosave races, install the Playwright clock before navigation, let startup
and the initial save complete, then pause it before editing. Assert that durable
text is still unchanged before advancing the clock to flush autosave. Avoid
fixed sleeps or relying on UI actions to finish before the debounce expires.

Local fixtures must not import connected support or credentials. Connected UI
fixtures belong to `tests/connected-product`; real-service journeys belong to
`tests/connected` and run only through their explicit commands.

Failure traces are retained in `test-results/local/`. Open one with
`npx playwright show-trace <path-to-trace.zip>`.
