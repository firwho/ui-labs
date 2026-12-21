import { existsSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => {
  // The local previews are served directly from src, outside the asset graph.
  const folder = new URL("./src/assets/catalog/creators/", import.meta.url);
  const files =
    command === "serve" && existsSync(folder)
      ? readdirSync(folder).filter((name) => /\.(png|jpg|webp)$/i.test(name))
      : [];
  return {
    plugins: [react()],
    define: { __LOCAL_CREATOR_IMAGES__: JSON.stringify(files) },
    server: { host: files.length ? "127.0.0.1" : "0.0.0.0" },
  };
});
