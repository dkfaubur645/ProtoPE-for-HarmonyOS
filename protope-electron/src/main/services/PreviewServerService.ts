import http from 'node:http'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { PreviewServerInfo } from '@shared/types/previewServer'
import { prepareRawHtmlForHttpPreview, ensurePreviewPageSync } from '@shared/preview/preparePreviewHttpPage'
import { IGNORED_NAMES } from '@shared/constants'

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
}

function mimeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

function normalizeRelativePath(relativePath: string): string {
  return relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
}

function resolveProjectFile(projectRoot: string, requestPath: string): string | null {
  const decoded = decodeURIComponent(requestPath.split('?')[0].split('#')[0])
  const relative = normalizeRelativePath(decoded)
  if (!relative || relative.includes('..')) return null

  const resolved = path.resolve(projectRoot, relative)
  const rootWithSep = projectRoot.endsWith(path.sep) ? projectRoot : `${projectRoot}${path.sep}`
  if (!resolved.startsWith(rootWithSep) && resolved !== projectRoot) return null

  const baseName = path.basename(resolved)
  if (IGNORED_NAMES.has(baseName)) return null

  return resolved
}

class PreviewServerService {
  private server: http.Server | null = null
  private port: number | null = null
  private projectRoot: string | null = null
  private overrides = new Map<string, string>()

  getInfo(): PreviewServerInfo | null {
    if (!this.server || !this.port || !this.projectRoot) return null
    return {
      baseUrl: `http://127.0.0.1:${this.port}`,
      port: this.port,
      projectRoot: this.projectRoot
    }
  }

  async start(projectRoot: string): Promise<PreviewServerInfo> {
    const normalizedRoot = path.resolve(projectRoot)
    if (this.projectRoot === normalizedRoot && this.server && this.port) {
      return this.getInfo()!
    }

    await this.stop()
    this.projectRoot = normalizedRoot
    this.overrides.clear()

    await new Promise<void>((resolve, reject) => {
      const server = http.createServer((req, res) => {
        void this.handleRequest(req, res)
      })

      server.on('error', reject)
      server.listen(0, '127.0.0.1', () => {
        const address = server.address()
        if (!address || typeof address === 'string') {
          reject(new Error('Failed to bind preview server'))
          return
        }
        this.server = server
        this.port = address.port
        resolve()
      })
    })

    return this.getInfo()!
  }

  async stop(): Promise<void> {
    this.overrides.clear()
    this.projectRoot = null
    this.port = null

    if (!this.server) return

    const server = this.server
    this.server = null
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  }

  setOverride(relativePath: string, content: string | null): void {
    const key = normalizeRelativePath(relativePath)
    if (!key) return
    if (content === null) {
      this.overrides.delete(key)
      return
    }
    this.overrides.set(key, content)
  }

  clearOverrides(): void {
    this.overrides.clear()
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    try {
      if (!this.projectRoot) {
        res.writeHead(503)
        res.end('Preview server not ready')
        return
      }

      const url = new URL(req.url ?? '/', `http://127.0.0.1:${this.port ?? 0}`)
      let pathname = url.pathname
      if (pathname === '/') pathname = '/index.html'

      const relative = normalizeRelativePath(pathname)
      const override = this.overrides.get(relative)

      if (override !== undefined) {
        let body = override
        if (relative.toLowerCase().endsWith('.html') || relative.toLowerCase().endsWith('.htm')) {
          if (override.includes('data-protope-preview-runtime')) {
            body = ensurePreviewPageSync(override)
          } else {
            body = prepareRawHtmlForHttpPreview(override)
          }
        }
        res.writeHead(200, {
          'Content-Type': mimeFor(relative),
          'Cache-Control': 'no-store'
        })
        res.end(body)
        return
      }

      const filePath = resolveProjectFile(this.projectRoot, pathname)
      if (!filePath) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }

      let stat
      try {
        stat = await fs.stat(filePath)
      } catch {
        res.writeHead(404)
        res.end('Not found')
        return
      }

      if (stat.isDirectory()) {
        const indexPath = path.join(filePath, 'index.html')
        try {
          await fs.access(indexPath)
          res.writeHead(302, { Location: `${pathname.replace(/\/?$/, '')}/index.html` })
          res.end()
          return
        } catch {
          res.writeHead(404)
          res.end('Not found')
          return
        }
      }

      const ext = path.extname(filePath).toLowerCase()
      if (ext === '.html' || ext === '.htm') {
        const raw = await fs.readFile(filePath, 'utf8')
        const body = prepareRawHtmlForHttpPreview(raw)
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        })
        res.end(body)
        return
      }

      const data = await fs.readFile(filePath)
      res.writeHead(200, {
        'Content-Type': mimeFor(filePath),
        'Cache-Control': 'no-store'
      })
      res.end(data)
    } catch (error) {
      res.writeHead(500)
      res.end(error instanceof Error ? error.message : 'Preview server error')
    }
  }
}

export const previewServerService = new PreviewServerService()

export async function startPreviewServerForProject(projectRoot: string): Promise<PreviewServerInfo> {
  return previewServerService.start(projectRoot)
}

export async function stopPreviewServer(): Promise<void> {
  await previewServerService.stop()
}

/** Build a preview URL for a project HTML file. */
export function buildPreviewPageUrl(baseUrl: string, projectRoot: string, htmlPath: string): string {
  const relative = normalizeRelativePath(
    path.relative(projectRoot, htmlPath).replace(/\\/g, '/')
  )
  const encoded = relative.split('/').map(encodeURIComponent).join('/')
  return `${baseUrl.replace(/\/$/, '')}/${encoded}`
}
