# Editor and bundled view releases

Antemeridiem installs `@markwhen/editor` as a library and its three views as
build-time asset packages. The view packages have no runtime dependencies: their
frameworks and parser are already bundled into `dist/index.html`. Each view also
ships its `mw.json` metadata and supporting static files from `dist`.
The existing `dist/index.html` package subpaths remain available for CLI,
VS Code, and Obsidian consumers, alongside the new `index.html` entrypoints.

The initial published dependency versions are:

| Package | Version | Published payload |
| --- | --- | --- |
| `@markwhen/editor` | `0.1.0` | ESM library and declarations in `dist` |
| `@markwhen/timeline` | `1.4.6` | Built view, metadata, and static assets in `dist` |
| `@markwhen/calendar` | `1.3.7` | Built view, metadata, and static assets in `dist` |
| `@markwhen/resume` | `1.1.1` | Built view, metadata, and static assets in `dist` |

The initial tarballs were published and their registry SHA-512 hashes were
verified against the Ante Meridiem lockfile. A fresh standalone export also
passed registry installation, asset preparation, type checks, unit and Electron
tests, and the production web build. These are recorded release results, not a
claim that later revisions or all platform packaging checks have passed.
For future releases, increment the affected version and use the candidate
workflow below; never republish an existing version.

Each package's `prepack` script builds and checks the source. Install its
development dependencies with `npm ci` before packing. The editor's CodeMirror
dependencies remain peers so consumers share the same editor state types.

## Prepare and verify before publishing

From Antemeridiem in the development checkout, after installing dependencies in
the four sibling source packages:

```sh
npm run prepare:dependency-releases -- /tmp/antemeridiem-releases
npm run lock:dependency-releases -- /tmp/antemeridiem-releases
npm run verify:dependency-releases -- /tmp/antemeridiem-releases
```

Preparation writes four tarballs and `releases.json` with package versions,
file lists, and integrity hashes. It does not publish anything. An optional
second argument selects the parent directory containing the four source repos.
Lock generation resolves those tarballs in a temporary workspace and records
their registry URLs and integrity hashes without modifying application manifests.

Verification exports only Antemeridiem, checks candidate hashes against the
application lockfile, and redirects the disposable lockfile to those tarballs.
It runs a clean install, asset preparation, type checks, unit and Electron tests,
and the local production build. The exported checkout is retained at the printed
path for browser and packaged desktop testing. No sibling sources are exported.

The committed lockfile points at published registry tarballs and their integrity
hashes. Normal `npm ci` installs those versions. During a future release, update
and verify the lockfile against new candidate bytes before publishing them.

The document-host and Electron CI jobs install source candidates through
`.github/actions/install-antemeridiem` before installing connected dependencies.
The Electron release workflow builds the candidates once on Linux and passes
the same tarballs to the macOS and Windows jobs as an artifact. Windows consumes
that artifact without rebuilding the public view sources. Release jobs use the
installer's `--strict` mode to require the committed hashes. These jobs do not
require candidate versions to be published. Standalone source verification
also requires candidates to match the committed release hashes.

For local development without altering the release manifests:

```sh
npm run use:dependency-releases -- /tmp/antemeridiem-releases
npm run prepare:assets:local
```

Local overrides verify each tarball against `releases.json`, then temporarily use
that candidate's hash even if its contents differ from the committed release.
Package names and versions must still match the application manifests. The
release lockfile is restored after installation, including on failure. Release
verification remains strict and rejects hashes that differ from that lockfile.

Repack and reinstall candidates after source changes; no lock update is needed
for a local override. Return to released
dependencies with `npm ci`. Never replace an already-published version; bump the
affected package, update the consuming version, and prepare a new candidate.

## Publish the reviewed bytes

For a future release, publish the newly versioned tarballs that passed
verification, rather than rebuilding from a directory. The following commands
are historical examples from the initial release; those versions are already
published and must not be republished:

```sh
npm publish /tmp/antemeridiem-releases/markwhen-editor-0.1.0.tgz --access public
npm publish /tmp/antemeridiem-releases/markwhen-timeline-1.4.6.tgz --access public
npm publish /tmp/antemeridiem-releases/markwhen-calendar-1.3.7.tgz --access public
npm publish /tmp/antemeridiem-releases/markwhen-resume-1.1.1.tgz --access public
```

Then verify a fresh standalone export with the committed lockfile and normal
`npm ci`. A public Antemeridiem release needs only that repository and npm; the
monorepo's candidate checks additionally validate changes to dependency sources.
