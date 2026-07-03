import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  base: "/cool/",
  plugins: [vue()],
  build: {
    outDir: "../public/cool",
    emptyOutDir: true
  }
});
