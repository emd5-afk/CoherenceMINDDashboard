import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import { readFileSync } from "node:fs"
import tailwindcss from "@tailwindcss/vite"

const postpartumDemo = path.resolve(__dirname, "../postpartum-demo/index.html")

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "postpartum-demo",
      configureServer(server) {
        server.middlewares.use(`${server.config.base}postpartum-demo/index.html`, (_req, res) => {
          res.setHeader("Content-Type", "text/html; charset=utf-8")
          res.end(readFileSync(postpartumDemo))
        })
      },
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "postpartum-demo/index.html",
          source: readFileSync(postpartumDemo),
        })
      },
    },
  ],
  base: process.env.VITE_BASE ?? "/MIND/",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
