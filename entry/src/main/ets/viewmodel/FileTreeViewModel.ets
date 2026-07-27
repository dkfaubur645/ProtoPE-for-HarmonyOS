import { fileUri, picker } from '@kit.CoreFileKit';
import { common, Want } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { formatFileTreeDisplayName, buildDisplayNameFromContent } from '../common/shared/ai/htmlPageNaming';
import {
  getFileKind,
  isValidCreateFileName,
  isValidFolderName,
  isValidUploadFileName,
  shouldHideInFileTree,
  shouldIgnoreEntry
} from '../common/shared/fileRules';
import {
  findManifestEntry,
  getManifestOrder,
  loadPageManifest,
  PageManifest
} from '../common/shared/generation/pageManifest';
import { PreviewService } from '../service/PreviewService';
import { FileTreeNode, FileTreeUiState } from '../model/FileTreeTypes';
import { ExportMode } from '../model/ProjectTypes';
import { FileService } from '../service/FileService';
import { FileWatchService } from '../service/FileWatchService';

const TAG: string = 'FileTreeViewModel';
const DOMAIN: number = 0x0000;

/**
 * 文件树 ViewModel：树结构、选中/展开、CRUD。
 * 树刷新仅由 FileWatchService 触发，CRUD 后不手动 refresh（spec §16.3）。
 */
export class FileTreeViewModel {
  private static instance: FileTreeViewModel | null = null;

  readonly uiState: FileTreeUiState = new FileTreeUiState();
  private selectedRelativePath: string = '';
  private projectRoot: string = '';
  private isRefreshing: boolean = false;
  private pendingRefresh: boolean = false;
  private autoRefreshEnabled: boolean = false;
  private pageManifest: PageManifest = new PageManifest();
  private uiListeners: Array<() => void> = [];

  static getInstance(): FileTreeViewModel {
    if (FileTreeViewModel.instance === null) {
      FileTreeViewModel.instance = new FileTreeViewModel();
    }
    return FileTreeViewModel.instance;
  }

  async start(projectRoot: string, exportMode: ExportMode): Promise<void> {
    this.projectRoot = projectRoot;
    this.uiState.isReadOnly = exportMode === 'preview';
    this.selectedRelativePath = '';
    if (this.uiState.expandedRelativePaths.length === 0) {
      this.uiState.expandedRelativePaths = [''];
    }
    this.autoRefreshEnabled = false;
    await this.reloadTreeFromDisk();
    FileWatchService.start(projectRoot, () => {
      this.reloadFromWatchIfAllowed();
    });
  }

  private reloadFromWatchIfAllowed(): void {
    if (!this.autoRefreshEnabled) {
      return;
    }
    this.reloadTreeFromDisk();
  }

  setAutoRefreshEnabled(enabled: boolean): void {
    this.autoRefreshEnabled = enabled;
  }

  stop(): void {
    FileWatchService.stop();
    this.autoRefreshEnabled = false;
    this.projectRoot = '';
    this.uiState.rootNode = new FileTreeNode();
    this.selectedRelativePath = '';
    this.uiState.expandedRelativePaths = [];
    this.uiState.treeRevision++;
    this.clearUiListeners();
  }

  onUiChanged(listener: () => void): void {
    this.uiListeners.push(listener);
  }

  clearUiListeners(): void {
    this.uiListeners = [];
  }

  private notifyUiChanged(): void {
    for (let i = 0; i < this.uiListeners.length; i++) {
      this.uiListeners[i]();
    }
  }

  toggleSidebar(): void {
    this.uiState.sidebarVisible = !this.uiState.sidebarVisible;
    this.notifyUiChanged();
  }

  setSidebarVisible(visible: boolean): void {
    if (this.uiState.sidebarVisible === visible) {
      return;
    }
    this.uiState.sidebarVisible = visible;
    this.notifyUiChanged();
  }

  getSelectedRelativePath(): string {
    return this.selectedRelativePath;
  }

  selectNode(relativePath: string): void {
    if (this.selectedRelativePath === relativePath) {
      return;
    }
    this.clearNodeSelection(this.uiState.rootNode);
    this.selectedRelativePath = relativePath;
    if (relativePath.length === 0) {
      return;
    }
    const target = this.findNodeByPath(this.uiState.rootNode, relativePath);
    if (target !== null) {
      target.isSelected = true;
    }
  }

  private clearNodeSelection(node: FileTreeNode): void {
    node.isSelected = false;
    for (let i = 0; i < node.children.length; i++) {
      this.clearNodeSelection(node.children[i]);
    }
  }

  private findNodeByPath(node: FileTreeNode, relativePath: string): FileTreeNode | null {
    if (node.relativePath === relativePath) {
      return node;
    }
    for (let i = 0; i < node.children.length; i++) {
      const found = this.findNodeByPath(node.children[i], relativePath);
      if (found !== null) {
        return found;
      }
    }
    return null;
  }

  private syncSelectionHighlight(): void {
    this.clearNodeSelection(this.uiState.rootNode);
    if (this.selectedRelativePath.length === 0) {
      return;
    }
    const target = this.findNodeByPath(this.uiState.rootNode, this.selectedRelativePath);
    if (target !== null) {
      target.isSelected = true;
    }
  }

  toggleExpand(relativePath: string): void {
    const paths = this.uiState.expandedRelativePaths;
    let foundIndex = -1;
    for (let i = 0; i < paths.length; i++) {
      if (paths[i] === relativePath) {
        foundIndex = i;
        break;
      }
    }
    if (foundIndex >= 0) {
      const next: string[] = [];
      for (let i = 0; i < paths.length; i++) {
        if (i !== foundIndex) {
          next.push(paths[i]);
        }
      }
      this.uiState.expandedRelativePaths = next;
    } else {
      const next: string[] = [];
      for (let i = 0; i < paths.length; i++) {
        next.push(paths[i]);
      }
      next.push(relativePath);
      this.uiState.expandedRelativePaths = next;
    }
  }

  isExpanded(relativePath: string): boolean {
    const paths = this.uiState.expandedRelativePaths;
    for (let i = 0; i < paths.length; i++) {
      if (paths[i] === relativePath) {
        return true;
      }
    }
    return false;
  }

  /** 仅由文件监听回调调用，重建树 */
  async reloadTreeFromDisk(): Promise<void> {
    if (this.projectRoot.length === 0) {
      return;
    }
    if (this.isRefreshing) {
      this.pendingRefresh = true;
      return;
    }
    this.isRefreshing = true;
    this.uiState.isLoading = true;
    try {
      this.pageManifest = await loadPageManifest(this.projectRoot);
      FileTreeViewModel.instanceManifest = this.pageManifest;
      const root = await FileTreeViewModel.buildTree(this.projectRoot, '');
      root.name = FileService.getBaseName(this.projectRoot);
      root.relativePath = '';
      root.absolutePath = this.projectRoot;
      root.isDirectory = true;
      root.kind = getFileKind(root.name, true);
      await FileTreeViewModel.applyDisplayNames(root, this.pageManifest);
      this.uiState.rootNode = root;
      this.syncSelectionHighlight();
      this.uiState.treeRevision++;
      this.notifyUiChanged();
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'reloadTree failed: %{public}d', err.code);
    } finally {
      this.uiState.isLoading = false;
      this.isRefreshing = false;
      if (this.pendingRefresh) {
        this.pendingRefresh = false;
        await this.reloadTreeFromDisk();
      }
    }
  }

  private static async buildTree(absPath: string, relPath: string): Promise<FileTreeNode> {
    const node = new FileTreeNode();
    node.relativePath = relPath;
    node.absolutePath = absPath;
    node.name = relPath.length === 0 ? '' : FileService.getBaseName(absPath);
    node.isDirectory = await FileService.isDirectory(absPath);
    node.kind = getFileKind(node.name.length > 0 ? node.name : 'folder', node.isDirectory);

    if (!node.isDirectory) {
      node.children = [];
      return node;
    }

    const names: string[] = await FileService.listDir(absPath);
    await FileTreeViewModel.sortEntryNames(names, absPath);
    const children: FileTreeNode[] = [];
    for (let i = 0; i < names.length; i++) {
      const name: string = names[i];
      if (shouldIgnoreEntry(name)) {
        continue;
      }
      const childAbs: string = FileService.joinPath(absPath, name);
      const childRel: string = relPath.length === 0 ? name : FileService.joinPath(relPath, name);
      const isDir: boolean = await FileService.isDirectory(childAbs);
      const kind = getFileKind(name, isDir);
      if (shouldHideInFileTree(name, kind)) {
        continue;
      }
      const childNode = await FileTreeViewModel.buildTree(childAbs, childRel);
      childNode.name = name;
      children.push(childNode);
    }
    node.children = children;
    FileTreeViewModel.sortChildrenByManifest(node.children, FileTreeViewModel.instanceManifest);
    return node;
  }

  private static instanceManifest: PageManifest = new PageManifest();

  private static sortChildrenByManifest(children: FileTreeNode[], manifest: PageManifest): void {
    if (manifest.pages.length === 0) {
      return;
    }
    children.sort((a: FileTreeNode, b: FileTreeNode) => {
      if (a.isDirectory !== b.isDirectory) {
        return a.isDirectory ? -1 : 1;
      }
      if (a.kind === 'html' && b.kind === 'html') {
        const orderA = getManifestOrder(manifest, a.relativePath);
        const orderB = getManifestOrder(manifest, b.relativePath);
        if (orderA !== orderB) {
          return orderA - orderB;
        }
      }
      return a.name.localeCompare(b.name);
    });
  }

  private static async applyDisplayNames(node: FileTreeNode, manifest: PageManifest): Promise<void> {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (!child.isDirectory) {
        if (child.kind === 'html') {
          try {
            const content = await FileService.readText(child.absolutePath);
            const manifestEntry = findManifestEntry(manifest, child.relativePath);
            const override = buildDisplayNameFromContent(child.relativePath, content);
            const manifestOrder = manifestEntry !== null ? manifestEntry.order : undefined;
            const titleOverride = manifestEntry !== null && manifestEntry.title.length > 0 ?
              manifestEntry.title : (override ?? undefined);
            child.displayName = formatFileTreeDisplayName(
              child.name,
              child.kind,
              titleOverride,
              manifestOrder
            );
          } catch (_error) {
            const manifestEntry = findManifestEntry(manifest, child.relativePath);
            child.displayName = formatFileTreeDisplayName(
              child.name,
              child.kind,
              undefined,
              manifestEntry !== null ? manifestEntry.order : undefined
            );
          }
        } else {
          child.displayName = formatFileTreeDisplayName(child.name, child.kind);
        }
      } else {
        child.displayName = child.name;
      }
      await FileTreeViewModel.applyDisplayNames(child, manifest);
    }
  }

  private static async sortEntryNames(names: string[], parentPath: string): Promise<void> {
    const dirFlags: boolean[] = [];
    for (let i = 0; i < names.length; i++) {
      dirFlags.push(await FileService.isDirectory(FileService.joinPath(parentPath, names[i])));
    }
    for (let i = 0; i < names.length - 1; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const aIsDir = dirFlags[i];
        const bIsDir = dirFlags[j];
        if (aIsDir !== bIsDir) {
          if (!aIsDir && bIsDir) {
            const tmpName = names[i];
            names[i] = names[j];
            names[j] = tmpName;
            const tmpFlag = dirFlags[i];
            dirFlags[i] = dirFlags[j];
            dirFlags[j] = tmpFlag;
          }
          continue;
        }
        if (names[i].localeCompare(names[j]) > 0) {
          const tmpName = names[i];
          names[i] = names[j];
          names[j] = tmpName;
          const tmpFlag = dirFlags[i];
          dirFlags[i] = dirFlags[j];
          dirFlags[j] = tmpFlag;
        }
      }
    }
  }

  private ensureWritable(): void {
    if (this.uiState.isReadOnly) {
      throw new Error('预览模式下不可修改文件');
    }
  }

  async resolveUploadDirectory(): Promise<string> {
    const selected = this.selectedRelativePath;
    if (selected.length === 0) {
      return this.projectRoot;
    }
    const abs: string = FileService.joinPath(this.projectRoot, selected);
    const isDir: boolean = await FileService.isDirectory(abs);
    if (isDir) {
      return abs;
    }
    const lastSlash = selected.lastIndexOf('/');
    if (lastSlash < 0) {
      return this.projectRoot;
    }
    return FileService.joinPath(this.projectRoot, selected.substring(0, lastSlash));
  }

  async createFile(fileName: string): Promise<void> {
    this.ensureWritable();
    if (!isValidCreateFileName(fileName)) {
      throw new Error('文件名无效或扩展名不在白名单内');
    }
    const parentDir: string = await this.resolveUploadDirectory();
    const destPath: string = FileService.joinPath(parentDir, fileName);
    const isFile: boolean = await FileService.isFile(destPath);
    if (isFile) {
      const size: number = await FileService.getFileSize(destPath);
      if (size > 0) {
        throw new Error('文件已存在');
      }
      await FileService.removeRecursive(destPath);
    }
    await FileService.createEmptyFile(destPath);
  }

  async createFolder(folderName: string): Promise<void> {
    this.ensureWritable();
    if (!isValidFolderName(folderName)) {
      throw new Error('文件夹名无效');
    }
    const parentDir: string = await this.resolveUploadDirectory();
    const destPath: string = FileService.joinPath(parentDir, folderName);
    const exists: boolean = await FileService.exists(destPath);
    if (exists) {
      throw new Error('文件夹已存在');
    }
    await FileService.mkdir(destPath, true);
  }

  async renameSelected(newName: string): Promise<void> {
    this.ensureWritable();
    const selected = this.selectedRelativePath;
    if (selected.length === 0) {
      throw new Error('请先选择要重命名的文件或文件夹');
    }
    const oldAbs: string = FileService.joinPath(this.projectRoot, selected);
    const isDir: boolean = await FileService.isDirectory(oldAbs);
    if (isDir) {
      if (!isValidFolderName(newName)) {
        throw new Error('文件夹名无效');
      }
    } else {
      if (!isValidCreateFileName(newName) && !isValidUploadFileName(newName)) {
        throw new Error('文件名无效或扩展名不在白名单内');
      }
    }
    const lastSlash = selected.lastIndexOf('/');
    const parentRel: string = lastSlash >= 0 ? selected.substring(0, lastSlash) : '';
    const newRel: string = parentRel.length === 0 ? newName : FileService.joinPath(parentRel, newName);
    const newAbs: string = FileService.joinPath(this.projectRoot, newRel);
    if (FileService.isSamePath(newAbs, oldAbs)) {
      return;
    }
    const exists: boolean = await FileService.exists(newAbs);
    if (exists) {
      throw new Error('目标名称已存在');
    }
    await FileService.renamePath(oldAbs, newAbs);
    this.selectedRelativePath = newRel;
  }

  async deleteSelected(): Promise<void> {
    this.ensureWritable();
    const selected = this.selectedRelativePath;
    if (selected.length === 0) {
      throw new Error('请先选择要删除的文件或文件夹');
    }
    const abs: string = FileService.joinPath(this.projectRoot, selected);
    await FileService.removeRecursive(abs);
    this.selectedRelativePath = '';
  }

  getSelectedName(): string {
    const selected = this.selectedRelativePath;
    if (selected.length === 0) {
      return '';
    }
    return FileService.getBaseName(selected);
  }

  /** 使用系统默认应用打开文件（HTML 等） */
  async openInDefaultBrowser(relativePath: string, context: common.UIAbilityContext): Promise<void> {
    if (relativePath.length === 0 || this.projectRoot.length === 0) {
      throw new Error('请先选择文件');
    }
    const absPath: string = FileService.joinPath(this.projectRoot, relativePath);
    const isFile: boolean = await FileService.isFile(absPath);
    if (!isFile) {
      throw new Error('只能打开文件');
    }
    const uri: string = fileUri.getUriFromPath(absPath);
    const want: Want = {
      action: 'ohos.want.action.viewData',
      uri: uri,
      type: PreviewService.isPreviewableHtml(relativePath) ? 'text/html' : '*/*'
    };
    await context.startAbility(want);
  }

  async renamePath(relativePath: string, newName: string): Promise<void> {
    const previous = this.selectedRelativePath;
    this.selectedRelativePath = relativePath;
    try {
      await this.renameSelected(newName);
    } catch (error) {
      this.selectedRelativePath = previous;
      const message = error instanceof Error && error.message.length > 0 ? error.message : '重命名失败';
      throw new Error(message);
    }
  }

  deletePath(relativePath: string): Promise<void> {
    this.selectedRelativePath = relativePath;
    return this.deleteSelected();
  }

  async uploadFiles(): Promise<number> {
    this.ensureWritable();
    const destDir: string = await this.resolveUploadDirectory();
    const documentPicker = new picker.DocumentViewPicker();
    const uris: string[] = await documentPicker.select({
      maxSelectNumber: 20
    });
    if (uris.length === 0) {
      return 0;
    }
    let copied = 0;
    for (let i = 0; i < uris.length; i++) {
      const uri: string = uris[i];
      const fileUriObject = new fileUri.FileUri(uri);
      let srcName: string = fileUriObject.name;
      if (srcName.length === 0) {
        srcName = FileService.getBaseName(fileUriObject.path);
      }
      if (srcName.length === 0) {
        srcName = FileService.getBaseName(uri);
      }
      if (!isValidUploadFileName(srcName)) {
        hilog.warn(DOMAIN, TAG, 'skip upload, invalid name: %{public}s', srcName);
        continue;
      }
      const destPath: string = FileService.joinPath(destDir, srcName);
      await FileService.copyFromUri(uri, destPath);
      copied++;
    }
    if (copied === 0) {
      throw new Error('没有符合白名单的文件被上传');
    }
    return copied;
  }
}
