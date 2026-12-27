# tjb-clean

极简版淘金币快捷指令配置（无 Base64、无混淆、无 JS 注入、无推广）。

## 推荐文件：`tasks.json`

直接填写明文 `https://` 链接，不需要手动 URL 编码或 Base64：

```text
https://raw.githubusercontent.com/2478641181/tjb-clean/main/tasks.json
```

后续增删任务只需编辑 `tasks` 数组即可。

## 极简 iOS 快捷指令（共 8 步，从 229 步精简）

1. **获取 URL 内容**：`https://raw.githubusercontent.com/2478641181/tjb-clean/main/tasks.json`
2. **从输入获取词典**：输入为第 1 步结果
3. **获取词典值**：键 `tasks`
4. **重复每个项目**（`重复项目`）：
   - 4.1 **获取词典值**：从 `重复项目` 获取键 `url`
   - 4.2 **对 URL 进行编码**：编码 4.1 的结果
   - 4.3 **打开 URL**：`taobao://m.taobao.com/tbopen/index.html?h5Url=[编码后的URL]`
   - 4.4 **获取词典值**：从 `重复项目` 获取键 `wait`
   - 4.5 **等待**：`wait` 秒
   - 4.6 **打开 App**：`快捷指令`
5. **显示通知**：`淘金币任务完成`

> 仓库内保留的 `tjb.json` 与 `tb.js` 仅为兼容旧版快捷指令结构；新搭的极简版只需要 `tasks.json`。
