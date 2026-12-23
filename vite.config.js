import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import express from 'express'
import { defineConfig } from 'vite'
import { createApiRouter } from './server/app.js'

function windooleApiPlugin() {
  const apiApp = express()
  apiApp.use('/api', createApiRouter())

  return {
    name: 'windoole-api-middleware',
    configureServer(server) {
      server.middlewares.use(apiApp)
    },
    configurePreviewServer(server) {
      server.middlewares.use(apiApp)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), windooleApiPlugin()],
})
