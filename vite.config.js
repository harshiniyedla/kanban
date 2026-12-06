import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const proxyBase = process.env.VITE_BASE_PATH
const plugins = [react(), tailwindcss()]

if (proxyBase) {
  plugins.push({
    name: 'code-server-proxy-base',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url && !request.url.startsWith(proxyBase)) {
          request.url = `${proxyBase}${request.url.replace(/^\//, '')}`
        }
        next()
      })
    },
  })
}

export default defineConfig({
  base: proxyBase || '/',
  plugins,
  server: {
    allowedHosts: ['team-35-tech-titans-2.devcompiler.t4e.in'],
  },
})
