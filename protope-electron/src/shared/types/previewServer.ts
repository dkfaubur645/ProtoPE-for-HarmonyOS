export interface PreviewServerInfo {
  baseUrl: string
  port: number
  projectRoot: string
}

export interface PreviewServerSetOverridePayload {
  relativePath: string
  content: string | null
}
