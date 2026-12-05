import { defineConfig } from "vite";
import local from "./products/local/package.json";
import { createProductViteConfig } from "./vite.shared.config";

// The shared application is local by default, with no private-source aliases.
export default defineConfig(() => createProductViteConfig(local.meridiem));
