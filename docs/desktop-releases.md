# Desktop releases

Unsigned macOS (`arm64`, `x64`) and Windows (`x64`, `arm64`) desktop binaries for **Ante Meridiem** (`com.markwhen.antemeridiem`) are built and published directly to GitHub Releases by [`.github/workflows/release.yml`](../.github/workflows/release.yml). No signing certificates or external secrets are required.

Because macOS builds are unsigned, in-app auto-updates (`update-electron-app` / Squirrel.Mac, which require code-signed macOS apps) are not bundled.

## Cutting a release

1. Update `"version"` in `package.json` (and `package-lock.json`) to match the target Meridiem version (e.g., `1.0.37`) and merge to `main`.
2. Push tag `v<version>` (e.g., `git tag v1.0.37 && git push origin v1.0.37`) or run **Release desktop binaries** manually via `workflow_dispatch` on `main`.

The workflow publishes four release assets:

- `Ante Meridiem-darwin-arm64-<version>.zip`
- `Ante Meridiem-darwin-x64-<version>.zip`
- `AnteMeridiem-<version>-win32-x64-Setup.exe`
- `AnteMeridiem-<version>-win32-arm64-Setup.exe`
