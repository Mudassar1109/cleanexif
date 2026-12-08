import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("/scheduler/")) return "vendor-react";
          if (id.includes("/lucide-react/")) return "vendor-icons";
          if (id.includes("/@supabase/")) return "vendor-supabase";
          if (id.includes("/@ffmpeg/")) return "vendor-ffmpeg";
          if (id.includes("/exifr/")) return "vendor-exifr";
          if (id.includes("/jszip/")) return "vendor-jszip";
        }
      }
    }
  }
});
