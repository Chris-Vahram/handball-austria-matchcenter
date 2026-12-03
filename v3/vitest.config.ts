import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
  },
  test: {
    include: ["src/**/*.test.ts"],
    // Frozen data (HLA Challenge West + Landesliga OÖ, import 2026-11-05) so live imports never change unit-test expectations.
    env: { MATCHCENTER_DATA_DIR: "src/test-data" }
  }
});
