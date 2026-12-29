<div align="center">

# GitHub Desktop 简体中文汉化版

**GitHub-Desktop-CN** · 基于 [GitHub Desktop](https://github.com/desktop/desktop) 官方稳定版本 `release-4.0.1` 的简体中文本地化分支

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Base](https://img.shields.io/badge/based%20on-release--4.0.1-24292f.svg)](https://github.com/desktop/desktop/releases/tag/release-4.0.1)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078d4.svg)](#已知限制)

</div>

> ⚠️ 本项目是社区维护的非官方汉化分支，**不是 GitHub 官方发布**。GitHub、GitHub Desktop 等名称与标识归 GitHub, Inc. 所有。

## 这是什么

官方 GitHub Desktop 并没有国际化支持，界面文字全部硬编码为英文。本项目在官方开源代码（MIT 协议）的基础上加入了简体中文本地化，并附带两项实用改动：

- **简体中文界面**：源码层运行时词典（约 1900 条）+ 渲染层 DOM 翻译器，不改动业务逻辑；
- **登录回调修复**：修复以源码方式运行（`electron.exe out`）时 GitHub OAuth 登录回调报 “Unable to find Electron app” 的问题；
- **Watt Toolkit 加速联动**：启动客户端时自动请求 [Watt Toolkit（原 Steam++）](https://github.com/BeyondDimension/SteamTools) 开启 GitHub 加速，退出时自动关闭，缓解国内访问 GitHub 受限的问题。

所有改动集中在 `zh-cn-localization` 分支，共 3 个提交（见文末），可较容易地迁移到官方后续版本。

## 界面截图

| 欢迎并登录 | 配置 Git |
| --- | --- |
| ![欢迎页](docs/screenshots/01-welcome.png) | ![配置 Git](docs/screenshots/02-config-git.png) |

| 更改列表（全中文，文件名保持原文） | 历史记录 |
| --- | --- |
| ![更改列表](docs/screenshots/03-changes.png) | ![历史记录](docs/screenshots/04-history.png) |

## 汉化是怎么实现的

| 文件 | 作用 |
| --- | --- |
| `app/src/lib/zh-cn/dictionary.ts` | 中英词典（约 1900 条），键为英文原文、值为中文译文 |
| `app/src/lib/zh-cn/translate.ts` | `translate()` 查词与动态文案规则（数量、分支名等）；菜单模板与对话框选项翻译辅助 |
| `app/src/ui/lib/zh-cn-dom.ts` | 渲染层 DOM 翻译器：监听界面变化，只改写文本节点值和 `title/placeholder/aria-label/alt` 属性，不增删节点；`.file`、`.commit`、`.side-by-side-diff`、`.selectable` 等用户内容容器不参与翻译 |
| `app/src/ui/index.tsx` | 渲染入口调用 `installChineseTranslation()` |
| `app/src/main-process/menu/build-default-menu.ts` | 主菜单标签翻译（含 `&` 助记键，如 `文件(&F)`） |
| `app/src/main-process/menu/build-context-menu.ts` | 右键菜单标签翻译（含 Electron 内置编辑菜单项） |
| `app/src/main-process/app-window.ts` | 打开/保存对话框文字翻译；**禁用自动更新**，避免官方更新覆盖汉化 |
| `app/src/main-process/main.ts` | 原生消息框文字翻译；协议注册修复；Watt Toolkit 联动钩子 |
| `app/src/main-process/watt-toolkit.ts` | Watt Toolkit 探测与命令行联动 |
| `app/src/lib/format-relative.ts` | 相对时间改为中文格式（如“30分钟前”“刚刚”） |
| `app/src/ui/history/selected-commits.tsx` | “N 个文件已更改”整句输出（原文由多个文本节点拼接，词典无法整句匹配） |

详细设计、验证记录与逐文件改动说明见 [docs/汉化说明.md](docs/汉化说明.md) 与 [docs/汉化改动清单.md](docs/汉化改动清单.md)。

### 用户内容保护

文件列表、提交信息、分支/仓库/标签名、代码差异、可选择文本等容器不参与翻译；也可给元素加 `data-zh-skip` 属性排除。实测仓库中名为 `Open`、`Changes` 的文件与英文提交信息都原样保留。

## Watt Toolkit 加速联动

启动客户端时自动执行 `Steam++.exe -clt proxy -on`，退出（`will-quit`）时自动执行 `Steam++.exe -clt proxy -off`。使用前提：

1. 已自行安装 Watt Toolkit（安装版或微软商店版，主程序名 `Steam++.exe`）；
2. 已在 Watt Toolkit 中勾选 GitHub 加速服务、选择加速模式、按引导安装根证书并完成授权；
3. 若加速模式需要管理员权限，请在 Watt Toolkit 中启用对应的跳过 UAC 选项。

| 环境变量 | 作用 |
| --- | --- |
| `GITHUB_DESKTOP_WATT_TOOLKIT_PATH` | 手动指定 `Steam++.exe` 完整路径（优先于自动探测） |
| `GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT=1` | 完全禁用联动 |

可执行文件探测顺序（Windows）：环境变量 → 商店版执行别名 `%LOCALAPPDATA%\Microsoft\WindowsApps\Steam++.exe` → 常见安装目录 → 注册表 App Paths。未找到时静默跳过。**本项目不包含 Watt Toolkit 的任何代码或二进制**，只调用其官方命令行；详见 [docs/WattToolkit联动说明.md](docs/WattToolkit联动说明.md)。

## 构建与运行

环境要求：Windows 10/11 x64、Node **24.22.2**（见仓库 `.node-version`，高于或低于该版本可能编译失败）、Visual Studio 2022 C++ 构建工具、Python 3。

```powershell
# 1. 安装依赖（仓库要求 Node 24.22.2）
npm ci

# 2. 编译生产包（webpack，产物在 out/）
npm run compile:prod

# 3. 直接运行源码编译产物（免打包）
.\node_modules\electron\dist\electron.exe out
# 或打包到 dist\GitHubDesktop-win32-x64 后运行 GitHubDesktop.exe
npm run build:prod
```

注意事项（本机实测踩坑，详见 [docs/汉化说明.md](docs/汉化说明.md)）：

- `app/node_modules/registry-js` 1.16.0 的 C++ 源码与新版 MSVC 不兼容：需把 `Napi::Env&` 改为 `Napi::Env`、`CreateEntry` 的 `LPWSTR` 参数改为 `LPCWSTR` 后重新用 node-gyp（目标 Electron 44.11.2）编译，并补齐 keytar / fs-admin / desktop-trampoline / desktop-notifications / windows-argv-parser / dugite 的 Git / koffi / electron 二进制；
- 首次以源码方式运行后，如需登录 GitHub，应确认注册表协议命令已包含 `out` 目录（本分支已修复并会在启动时自动重写）；
- 官方 `script/package.ts` 生成安装包在本机未产出安装程序，本项目以 `dist` 便携目录或 `electron.exe out` 方式运行。

## 补充或修改翻译

1. 固定文案：编辑 `app/src/lib/zh-cn/dictionary.ts`，按 `"English": "中文",` 增加条目；
2. 带变量的句子：在 `app/src/lib/zh-cn/translate.ts` 的 `rules` 中添加正则规则；
3. 重新执行 `npm run compile:prod`（开发时也可 `npm run compile:dev && npm start`，但需先完成打包）；
4. 提交前可用 `docs/汉化改动清单.md` 中描述的提取脚本核对漏翻文案。

## 同步官方新版本

```powershell
git fetch upstream tag <新标签>
git checkout -b zh-cn-<版本> <新标签>
git cherry-pick f0ba994 97967c8 f54a116
```

若上游改动了相同文件需解冲突，重点核对 `app-window.ts` 的 `checkForUpdates`、`build-default-menu.ts` 的模板返回处与 `main.ts` 的协议注册函数。`upstream` 指向官方仓库 `https://github.com/desktop/desktop.git`。

## 已知限制

- 仅在 Windows x64 上构建与验证；macOS / Linux 专用文案虽多数收入词典，但未实测；
- 自动更新已禁用（主进程直接上报“无更新”），升级需手工移植本分支提交；
- 少数无障碍标签（如文件行的 `aria-label`）仍为英文，不影响可见界面；
- 教程、冲突解决、Copilot 等深层页面未逐一截图验收，可能仍有少量动态拼接句未译；
- 未随附预编译二进制，需按上文自行构建；不包含 Watt Toolkit。

## 许可证与致谢

- 本项目基于 [desktop/desktop](https://github.com/desktop/desktop)（MIT License），原始版权归 GitHub, Inc. 所有；本分支的修改同样以 [MIT License](LICENSE) 发布，仓库内保留上游 `LICENSE`。
- 感谢 GitHub Desktop 上游作者与开源社区。
- Watt Toolkit 联动仅通过其官方命令行实现，未包含其源码或程序；Watt Toolkit 采用 GPL-3.0 协议；其 GitHub 反代实现参考了 [FastGithub](https://github.com/dotnetcore/FastGithub)（MIT）。
- 本项目与 GitHub, Inc. 无关联，亦未获其背书。

> 为减小仓库体积，本仓库以快照提交 `1e98aa7` 导入官方 release-4.0.1 源码（不含上游历次提交历史，完整历史见官方仓库），其后的提交为本分支改动。

## 提交记录（zh-cn-localization）

| 提交 | 说明 |
| --- | --- |
| `f0ba994` | 汉化：加入简体中文界面本地化（基于官方 4.0.1） |
| `97967c8` | 修复源码运行登录回调并接入 Watt Toolkit 加速联动 |
| `f54a116` | 补充界面汉化词典：文件菜单、欢迎页教程按钮、右键菜单与错误提示 |
