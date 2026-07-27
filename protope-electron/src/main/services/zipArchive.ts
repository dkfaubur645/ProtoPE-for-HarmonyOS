import { PassThrough } from 'stream'
import { ZipArchive } from 'archiver'

export interface ZipTextEntry {
  name: string
  content: string
}

export function createZipBufferFromTextEntries(entries: ZipTextEntry[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 9 } })
    const stream = new PassThrough()
    const chunks: Buffer[] = []

    stream.on('data', (chunk: Buffer) => chunks.push(chunk))
    stream.on('end', () => resolve(Buffer.concat(chunks)))
    stream.on('error', reject)
    archive.on('error', reject)
    archive.pipe(stream)

    for (const entry of entries) {
      archive.append(entry.content, { name: entry.name })
    }

    void archive.finalize()
  })
}
