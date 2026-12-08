# 回声接力

本地启动使用 `npm ci` 与 `npm run dev`。

容器启动使用 `docker compose up --build`，浏览器打开 `http://localhost:8067`。

## 三步时间管

中继站西侧新增三步时间管（接收口 `(1,2)` 与信标基座同位，入口 `(3,2)`，回送跨度 3 拍）：
持信标站在入口按 `E` 寄送，接收拍 = 寄送拍 − 3；同一演出只有一枚信标、最多一次寄送，
寄送必须实际持有并站在入口。

页面底部「时间管校验台」内置三条录制：

- `recordings/tube/01-paradox-early-receipt.json`：提早接收导致原持有者在第 8 拍错过寄送的矛盾录制（起因第 5 拍）；
- `recordings/tube/02-selfconsistent-handoff.json`：第 6 拍寄送 ↔ 第 3 拍接收的自洽录制；
- `recordings/tube/03-ambiguous-two-outcomes.json`：同一输入的两套自洽交接，可逐拍对照并选定（选定结果见 `selected-ambiguous.json`）。

校验与冒烟：

```bash
npm run verify            # 引擎断言 + 逐拍台账（Node 直接运行 TS）
npm run smoke             # React SSR 渲染冒烟（esbuild 打包）
npm run dom-smoke         # jsdom 真实点击：页签切换与双解选定
npm run export-selection  # 重新导出双解选定结果
npm run typecheck && npm run build
```

详细的逐拍对照与矛盾标注见 `recordings/tube/REPORT.md`。
