import { Hono } from 'hono'
import { serveStatic } from 'hono/bun'
import { mkdir } from 'node:fs/promises'
import { watch } from 'node:fs'
import api from './routes/api'
import { DBOS } from '@dbos-inc/dbos-sdk'

const app = new Hono()

// Mount API routes
app.route('/api', api)

// Build frontend on startup
const buildDir = './.build'
await mkdir(buildDir, { recursive: true })

async function buildFrontend() {
  console.log('Building frontend...')
  const build = await Bun.build({
    entrypoints: ['./frontend/index.html'],
    outdir: buildDir,
    minify: false,
    sourcemap: 'inline',
  })

  if (!build.success) {
    console.error('Build failed:', build.logs)
    return false
  }

  console.log('Frontend built successfully')
  return true
}

await buildFrontend()

// Watch frontend directory for changes
if (process.env.NODE_ENV !== 'production') {
  let buildTimeout: Timer | null = null
  
  watch('./frontend', { recursive: true }, (event, filename) => {
    if (filename && !filename.includes('node_modules')) {
      if (buildTimeout) clearTimeout(buildTimeout)
      buildTimeout = setTimeout(() => buildFrontend(), 100)
    }
  })
  
  console.log('👀 Watching frontend directory for changes...')
}

// Serve static assets from frontend/public
app.use('/public/*', serveStatic({ root: './frontend' }))

// Serve built files (must be last to act as fallback)
app.use('/*', serveStatic({ root: buildDir }))

// Initialize DBOS
DBOS.setConfig({
  name: "outline-workflows",
  systemDatabaseUrl: process.env.DBOS_SYSTEM_DATABASE_URL,
});
await DBOS.launch();

export default app
