import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // The payment modules import "server-only" so the build fails if they are
      // ever pulled into a client bundle. Under React's "react-server" condition
      // that package resolves to a harmless empty module, but Vitest externalises
      // node_modules and lets Node resolve them, where the condition does not
      // apply and the throwing entry wins. Aliasing straight to the package's own
      // empty stub is what allows the real server modules — rather than a
      // reimplementation of them — to be exercised in plain Node.
      "server-only": path.resolve(__dirname, "node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
