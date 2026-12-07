import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

/**
 * Menjalankan endpoint `/api/*` secara lokal selama `vite dev` agar selaras
 * dengan perilaku Vercel Serverless Functions tanpa memerlukan `vercel dev`.
 */
function localApiMiddleware(mode) {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0]
        if (!pathname.startsWith('/api/')) return next()

        const relPath = pathname.replace(/^\/+/, '')
        // Blokir akses langsung ke modul helper internal (_*.js) maupun path traversal
        if (relPath.split('/').some((seg) => seg.startsWith('_') || seg === '..')) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'Endpoint API tidak ditemukan.' }))
          return
        }

        const apiRoot = path.resolve(process.cwd(), 'api')
        const targetFile = path.resolve(process.cwd(), `${relPath}.js`)
        if (!targetFile.startsWith(apiRoot + path.sep) || !fs.existsSync(targetFile)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'Endpoint API tidak ditemukan.' }))
          return
        }

        try {
          const env = loadEnv(mode, process.cwd(), '')
          for (const [k, v] of Object.entries(env)) {
            process.env[k] = v
          }

          let rawBody = ''
          for await (const chunk of req) {
            rawBody += chunk
          }
          try {
            req.body = rawBody ? JSON.parse(rawBody) : {}
          } catch {
            req.body = {}
          }

          res.status = (code) => {
            res.statusCode = code
            return res
          }
          res.json = (payload) => {
            if (!res.headersSent) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
            }
            res.end(JSON.stringify(payload))
            return res
          }

          const modUrl = `${pathToFileURL(targetFile).href}?t=${fs.statSync(targetFile).mtimeMs}`
          const mod = await import(modUrl)
          await mod.default(req, res)
        } catch (err) {
          console.error('[local-api]', err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: err?.message || 'Internal server error' }))
          }
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiMiddleware(mode)],
}))
