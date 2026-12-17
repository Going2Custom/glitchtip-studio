import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { handleProxy } from './server/proxy.mjs'

const gtProxy = (): Plugin => ({
  name: 'glitchtip-proxy',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!(await handleProxy(req, res))) next()
    })
  },
  configurePreviewServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!(await handleProxy(req, res))) next()
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), gtProxy()],
  server: { port: 5190 },
  preview: { port: 5190 },
})
