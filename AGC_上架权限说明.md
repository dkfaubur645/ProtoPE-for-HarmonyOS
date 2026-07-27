# AGC 上架权限说明（Picker 方案）

ProtoPE 外部文件访问均通过系统 `DocumentViewPicker` 完成，HAP 包内 **仅声明** `ohos.permission.INTERNET`，无 user_grant 存储权限。

## AGC 后台需删除的权限声明

在 **版本信息 → 隐私声明 / 隐私标签** 及 **协议服务 → 隐私政策正文** 中，移除以下全部项：

- `ohos.permission.READ_WRITE_DESKTOP_DIRECTORY`
- `ohos.permission.READ_WRITE_DOCUMENTS_DIRECTORY`
- `ohos.permission.READ_WRITE_DOWNLOAD_DIRECTORY`
- `ohos.permission.READ_MEDIA`（API 22 起已废弃，AGC 列表可能已无此项）
- `ohos.permission.WRITE_MEDIA`（同上）

## 保留的权限说明

| 权限 | 类型 | 用途 |
|------|------|------|
| `ohos.permission.INTERNET` | normal | 连接大模型 API 与联网搜索 |

## 隐私政策可补充说明（可选）

> 本软件通过系统文件选择器让用户选择或保存文件，不申请媒体库或公共目录读写权限；项目工作文件默认保存在应用沙箱内。

## 提交前自检

- 包内 `module.json5` 的 `requestPermissions` 仅含 `INTERNET`
- AGC user_grant 权限列表为空（或与包内完全一致）
- 隐私政策正文不含上述已删除权限
- 重新上传 release 包后提交审核

## 建议回归测试

打开 `.protope`、保存项目、导出 ZIP、文件树上传、需求附件、专家 Markdown 导出。
