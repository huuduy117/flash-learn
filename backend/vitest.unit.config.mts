import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "tests/shared-schemas.test.ts",
      "tests/srs.service.test.ts",
      "tests/content.service.test.ts",
      "tests/ai-helpers.test.ts",
      "tests/m1-auth-lifecycle.test.ts",
      "tests/m3-retention-analytics.test.ts",
    ],
    setupFiles: ["./tests/setup/env.ts"],
  },
});
