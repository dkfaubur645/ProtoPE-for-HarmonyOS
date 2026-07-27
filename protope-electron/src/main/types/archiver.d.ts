declare module 'archiver' {
  import { EventEmitter } from 'events'
  import { Readable } from 'stream'

  export class Archiver extends EventEmitter {
    append(source: string | Buffer | Readable, data?: { name?: string }): this
    file(filepath: string, data?: { name?: string }): this
    directory(dirpath: string, destpath: string | false): this
    finalize(): Promise<void>
    pipe<T extends NodeJS.WritableStream>(destination: T): T
    pointer(): number
  }

  export class ZipArchive extends Archiver {
    constructor(options?: { zlib?: { level?: number } })
  }
}
