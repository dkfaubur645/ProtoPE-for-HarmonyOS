/** 模板元数据，对齐 spec §14.2 manifest.template / meta/template.json */
export class ProtopeTemplateMetadata {
  name: string = '';
  description: string = '';
  styleSummary: string = '';
  createdAt: string = '';

  toJson(): string {
    const record = new ProtopeTemplateMetadataRecord();
    record.name = this.name;
    if (this.description.length > 0) {
      record.description = this.description;
    }
    record.styleSummary = this.styleSummary;
    record.createdAt = this.createdAt;
    return JSON.stringify(record);
  }

  static fromJson(raw: string): ProtopeTemplateMetadata {
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const metadata = new ProtopeTemplateMetadata();
    metadata.name = (obj['name'] as string) ?? '';
    const description = obj['description'] as string;
    metadata.description = description !== undefined && description !== null ? description : '';
    metadata.styleSummary = (obj['styleSummary'] as string) ?? '';
    metadata.createdAt = (obj['createdAt'] as string) ?? '';
    return metadata;
  }
}

class ProtopeTemplateMetadataRecord {
  name: string = '';
  description?: string = '';
  styleSummary: string = '';
  createdAt: string = '';
}

/** 模板库索引条目 */
export class TemplateLibraryItem {
  id: string = '';
  fileName: string = '';
  filePath: string = '';
  sourcePath: string = '';
  name: string = '';
  description: string = '';
  styleSummary: string = '';
  createdAt: string = '';
  updatedAt: string = '';
  fileCount: number = 0;
}
