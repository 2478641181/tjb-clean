# tjb-clean

纯净版淘金币快捷指令配置与脚本（零推广、零短链、零外部接口）。

## 文件说明

- `tjb.json`：任务配置文件，后续只需在 `taskData.赚金币.task.item` 中增删有效的 `deliveryId implId`
- `tb.js`：任务队列生成脚本，统一使用 `tbopen/index.html?h5Url=` + `encodeURIComponent` 包装，保留 `succes: "ok"` 以兼容原快捷指令

## 快捷指令修改步骤

1. **顶部字典（原 Action `[1]`）**：将 `URL` 和 `fuc.url` 改为：
   ```text
   https://raw.githubusercontent.com/2478641181/tjb-clean/main/tjb.json
   ```
   （若保留 Base64 解码动作，请填入该 URL 的 Base64 编码。）
2. **删除红包短码请求（原 Action `[43]`–`[46]`）**：移除请求 `ctt1818.com/tjb/get_tjb_b.php` 的动作。
3. **清理内嵌 HTML（原 Action `[201]`）**：删掉 `__HB__` 注入及覆盖 `双十一超级红包入口` 的代码，仅保留 `DATA`、`runNum`、`inject` 和 `document.write(run())`。
