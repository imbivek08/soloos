import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
  },
  resolve: {
    alias: [{ find: "@", replacement: "./src" }],
  },
  plugins: [tsconfigPaths()],
});