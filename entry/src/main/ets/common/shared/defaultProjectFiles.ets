import { DefaultProjectFile } from '../../model/ProjectTypes';

/** 返回新建空白项目的默认文件列表（不再预置欢迎页 HTML/CSS/JS，由原生预览空状态承接） */
export function getDefaultProjectFiles(): DefaultProjectFile[] {
  return [];
}
