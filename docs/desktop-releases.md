# Desktop releases

macOS (`arm64`, `x64`) and Windows (`x64`, `arm64`) desktop binaries for **Ante Meridiem** (`com.markwhen.antemeridiem`) are built and published to GitHub Releases by [`.github/workflows/release.yml`](../.github/workflows/release.yml).

## Signing & notarization

- **macOS (official releases):** Signed with an Apple Developer ID certificate and notarized via `forge.local.config.ts` when `APPLE_ID`, `APPLE_ID_PASSWORD`, and `APPLE_TEAM_ID` are set. Official releases on `mark-when/antemeridiem` require these six repository/org secrets:
  - `APPLE_SIGNING_CERTIFICATE_BASE64`
  - `APPLE_SIGNING_CERTIFICATE_PASSWORD`
  - `KEYCHAIN_PASSWORD`
  - `APPLE_ID`
  - `APPLE_ID_PASSWORD`
  - `TEAM_ID`
- **macOS (local/contributor builds & forks):** No signing certificates or secrets are required. Unsigned local builds are ad-hoc re-signed after packaging so their bundle signature stays valid.
- **Windows:** Builds unsigned by default; automatically signs with Azure Trusted Signing if the `AZURE_*` repository variables (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_ARTIFACT_SIGNING_ENDPOINT`, `AZURE_ARTIFACT_SIGNING_ACCOUNT_NAME`, `AZURE_ARTIFACT_SIGNING_CERTIFICATE_PROFILE_NAME`) are configured.
- **Auto-updates:** In-app auto-updates (`update-electron-app` / Squirrel.Mac) are not bundled for Ante Meridiem; releases are distributed directly via GitHub Releases.

## Cutting a release

1. Update `"version"` in `package.json` (and `package-lock.json`) to match the target Meridiem version (e.g., `1.0.38`) and merge to `main`.
2. Push tag `v<version>` (e.g., `git tag v1.0.38 && git push origin v1.0.38`) or run **Release desktop binaries** manually via `workflow_dispatch` on `main`.

The workflow publishes four release assets:

- `Ante Meridiem-darwin-arm64-<version>.zip`
- `Ante Meridiem-darwin-x64-<version>.zip`
- `AnteMeridiem-<version>-win32-x64-Setup.exe`
- `AnteMeridiem-<version>-win32-arm64-Setup.exe`
