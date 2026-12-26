import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { HASHES } from "@electron/windows-sign/dist/esm/types";
import type { HASHES as SquirrelHashes } from "@electron/windows-sign/dist/cjs/types";
import { createForgeConfig } from "./forge.shared.config";

const root = fileURLToPath(new URL(".", import.meta.url));
const { version } = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
) as { version: string };

const appleId = process.env.APPLE_ID || process.env.appleid;
const appleIdPassword =
  process.env.APPLE_ID_PASSWORD || process.env.appleIdPassword;
const teamId =
  process.env.APPLE_TEAM_ID || process.env.TEAM_ID || process.env.teamid;
const signMac =
  process.env.SKIP_MAC_SIGNING !== "true" &&
  Boolean(appleId && appleIdPassword && teamId);

const dlib = process.env.AZURE_TRUSTED_SIGNING_DLIB_PATH;
const metadata = process.env.AZURE_TRUSTED_SIGNING_METADATA_PATH;
const windowsSigning =
  dlib && metadata
    ? {
        automaticallySelectCertificate: false,
        debug: true,
        description: "Ante Meridiem desktop app",
        signWithParams: ["/dlib", dlib, "/dmdf", metadata],
        timestampServer: "http://timestamp.acs.microsoft.com",
        website: "https://github.com/mark-when/antemeridiem",
      }
    : undefined;

export default createForgeConfig({
  local: true,
  iconsDirectory: ".local-assets/icons",
  main: "products/local/electron/main.ts",
  preload: "products/local/electron/preload.ts",
  renderer: "vite.renderer.local.config.ts",
  cli: {
    enabled: true,
    appName: "Ante Meridiem",
  },
  signing: {
    ...(windowsSigning
      ? { windowsSign: { ...windowsSigning, hashes: ["sha256" as HASHES] } }
      : {}),
    ...(signMac
      ? {
          osxSign: {},
          osxNotarize: {
            appleId: appleId!,
            appleIdPassword: appleIdPassword!,
            teamId: teamId!,
          },
        }
      : {}),
  },
  squirrel: (arch) => ({
    name: "antemeridiem",
    authors: "Markwhen",
    description: "Ante Meridiem desktop app",
    setupExe: `AnteMeridiem-${version}-win32-${arch}-Setup.exe`,
    noDelta: true,
    noMsi: true,
    setupIcon: path.join(root, ".local-assets/icons/icon.ico"),
    ...(windowsSigning
      ? {
          windowsSign: {
            ...windowsSigning,
            hashes: ["sha256" as SquirrelHashes],
          },
        }
      : {}),
  }),
});
