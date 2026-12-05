// Direct shared-application startup is local. Connected startup is owned by
// products/connected/main.ts, selected by that product's build configuration.
import { startApplication } from "./App/startApplication";

startApplication();
