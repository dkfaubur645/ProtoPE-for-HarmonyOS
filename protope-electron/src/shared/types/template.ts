export interface ProtopeTemplateMetadata {
  name: string
  description?: string
  styleSummary: string
  createdAt: string
}

export interface TemplateLibraryItem extends ProtopeTemplateMetadata {
  id: string
  fileName: string
  filePath: string
  sourcePath?: string
  updatedAt: string
}

import type { AIProvider } from './ai'

export interface TemplateStyleSummaryRequest {
  templateName: string
  description?: string
  provider: AIProvider
  model: string
  apiKey: string
  baseURL?: string
  projectFiles: Array<{ path: string; content: string }>
}

export interface TemplateStyleSummaryResult {
  styleSummary: string
}
