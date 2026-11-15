import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["./tests/setup/global-setup.ts"],
    setupFiles: ["./tests/setup/env.ts"],
    // The tests share one database; running files in parallel would make
    // TRUNCATE/id sequences flaky.
    fileParallelism: false,
    pool: "forks",
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
