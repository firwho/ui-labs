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
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return "react-vendor";
            }
            if (id.includes("framer-motion") || id.includes("motion-dom")) {
              return "motion-vendor";
            }
            if (
              id.includes("@radix-ui") ||
              id.includes("lucide-react") ||
              id.includes("sonner") ||
              id.includes("zustand")
            ) {
              return "ui-vendor";
            }
            return undefined;
          },
        },
      },
    },
  };
});
