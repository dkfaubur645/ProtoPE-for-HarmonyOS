import { FileKind } from '../common/shared/fileRules';

/** 文件树节点（对齐 M03 FileTreeViewModel） */
@Observed
export class FileTreeNode {
  name: string = '';
  relativePath: string = '';
  absolutePath: string = '';
  isDirectory: boolean = false;
  kind: FileKind = 'unknown';
  /** 资源管理器展示名（HTML 中文 title 等；空则回退 name） */
  displayName: string = '';
  children: FileTreeNode[] = [];
  isSelected: boolean = false;
}

/** 文件树 UI 状态 */
@Observed
export class FileTreeUiState {
  rootNode: FileTreeNode = new FileTreeNode();
  expandedRelativePaths: string[] = [];
  sidebarVisible: boolean = true;
  isReadOnly: boolean = false;
  treeRevision: number = 0;
  isLoading: boolean = false;
}
