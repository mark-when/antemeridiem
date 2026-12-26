import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["cli/**/*.{spec,test}.ts"],
  },
});
