import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import fs from 'fs'
import path from 'path'

function sharedDbPlugin(): Plugin {
  const getDbPaths = () => {
    const appData = process.env.APPDATA || process.env.USERPROFILE || process.env.HOME || ''
    const appDataDir = path.join(appData, 'HospitalOS')
    if (appData && !fs.existsSync(appDataDir)) {
      try { fs.mkdirSync(appDataDir, { recursive: true }) } catch {}
    }
    const primaryPath = path.join(appDataDir, 'hospitalos_shared_db.json')

    const workspaceDataDir = path.join(__dirname, 'data')
    if (!fs.existsSync(workspaceDataDir)) {
      try { fs.mkdirSync(workspaceDataDir, { recursive: true }) } catch {}
    }
    const secondaryPath = path.join(workspaceDataDir, 'hospitalos_shared_db.json')

    return { primaryPath, secondaryPath }
  }

  const attachMiddleware = (middlewares: any) => {
    middlewares.use('/api/shared-db', (req: any, res: any) => {
      const { primaryPath, secondaryPath } = getDbPaths()
      if (req.method === 'GET') {
        let content = ''
        let primaryTime = 0
        let secondaryTime = 0
        try { if (fs.existsSync(primaryPath)) primaryTime = fs.statSync(primaryPath).mtimeMs } catch {}
        try { if (fs.existsSync(secondaryPath)) secondaryTime = fs.statSync(secondaryPath).mtimeMs } catch {}

        if (secondaryTime >= primaryTime && secondaryTime > 0) {
          content = fs.readFileSync(secondaryPath, 'utf-8')
        } else if (primaryTime > 0) {
          content = fs.readFileSync(primaryPath, 'utf-8')
        } else if (fs.existsSync(secondaryPath)) {
          content = fs.readFileSync(secondaryPath, 'utf-8')
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(content || JSON.stringify({ hospitals: null, credentials: null }))
      } else if (req.method === 'POST') {
        let body = ''
        req.on('data', (chunk: any) => { body += chunk })
        req.on('end', () => {
          try {
            if (primaryPath) {
              try { fs.writeFileSync(primaryPath, body, 'utf-8') } catch {}
            }
            if (secondaryPath) {
              try { fs.writeFileSync(secondaryPath, body, 'utf-8') } catch {}
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ success: true }))
          } catch (err: any) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err?.message || 'Error writing database' }))
          }
        })
      }
    })
  }

  return {
    name: 'shared-db-middleware',
    configureServer(server) {
      attachMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares)
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), sharedDbPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html')
      },
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'icons-vendor': ['lucide-react']
        }
      }
    }
  },
  server: {
    port: 3000,
    open: false,
    host: true,
    watch: {
      ignored: ['**/release/**', '**/dist/**', '**/.git/**']
    }
  }
})

