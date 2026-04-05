import { defineConfig } from "vite";
import { saveStubPlugin } from "./saveStubPlugin.js";

export default defineConfig({
  root: ".",
  plugins: [saveStubPlugin()],
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});
