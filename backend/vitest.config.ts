import { defineConfig } from "vitest/config";
// Unit tests never connect. Integration tests run only when TEST_DATABASE_URL points at a throwaway database.
export default defineConfig({ test: { testTimeout: 20000, env: { NODE_ENV: "test", DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://unused", JWT_SECRET: "test-secret-test-secret-test-secret-0000" } } });
