import { app } from "electron";
import path from "node:path";
import { startDesktop } from "../../../electron/desktop";
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;

// Local builds never reuse connected account, sync, or browser storage.
app.setName("Ante Meridiem");
app.setPath(
  "userData",
  process.env.MERIDIEM_LOCAL_USER_DATA ||
    path.join(
      app.getPath("appData"),
      "Meridiem Local",
      ...(MAIN_WINDOW_VITE_DEV_SERVER_URL ? ["dev"] : []),
    ),
);
startDesktop({
  deepLinkScheme: "meridiem-local",
  dockIconProfileName: "Meridiem Local",
});
