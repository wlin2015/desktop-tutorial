# Watt Toolkit（GitHub 加速）自动联动说明

> 功能：启动 GitHub Desktop（汉化版）时自动请求 Watt Toolkit 开启 GitHub 加速；正常退出时自动请求关闭。
> 改动位于本地分支 `zh-cn-localization` 的工作区，尚未提交。

## 一、实现方式（源码内自动拉起）

| 项目 | 说明 |
| --- | --- |
| 新增模块 | `desktop/app/src/main-process/watt-toolkit.ts` |
| 启动钩子 | `desktop/app/src/main-process/main.ts`：`app.on('ready')` 中 `createWindow()` 之后调用 `startWattToolkitAcceleration()` |
| 退出钩子 | `desktop/app/src/main-process/main.ts`：`app.on('will-quit')` 调用 `stopWattToolkitAcceleration()` |
| 调用的命令 | 开启：`Steam++.exe -clt proxy -on`；关闭：`Steam++.exe -clt proxy -off`（Watt Toolkit 官方命令行，`Startup.Commands.cs` 中的 `proxy` 子命令） |

行为细节：

- 启动时异步 `spawn`（`detached + stdio:'ignore' + windowsHide`），不阻塞界面；失败只写日志，不影响客户端启动。
- 仅当本次会话成功发起了开启请求，退出时才发送关闭请求；未安装 / 已禁用时不做任何事。
- Watt Toolkit 已在后台运行时，命令行通过其单实例 IPC 转发给运行中的实例；未运行时由 Watt Toolkit 自行静默启动。
- 重复实例（单实例锁拦截的第二个进程）、Squirrel 安装/更新事件不会触发联动。
- 强制结束进程、崩溃退出不会触发关闭请求（`will-quit` 不执行）。

### 可执行文件探测顺序（Windows）

1. 环境变量 `GITHUB_DESKTOP_WATT_TOOLKIT_PATH` 指定的完整路径（存在则优先）；
2. 商店版应用执行别名：`%LOCALAPPDATA%\Microsoft\WindowsApps\Steam++.exe`（本机实测可用，`-clt` 退出码 0）；
3. 常见安装目录：`%LOCALAPPDATA%\Programs\Steam++\Steam++.exe`、`%LOCALAPPDATA%\Steam++\Steam++.exe`、`%ProgramFiles%\Steam++\Steam++.exe`、`%ProgramFiles(x86)%\Steam++\Steam++.exe`；
4. 注册表 App Paths 默认值：`HKCU\Software\Microsoft\Windows\CurrentVersion\App Paths\Steam++.exe`、`HKLM\...`（本机商店版登记在 HKCU，指向 WindowsApps 包目录）。

全部未命中则视为未安装，跳过并记日志。

### 环境变量开关

| 变量 | 作用 |
| --- | --- |
| `GITHUB_DESKTOP_WATT_TOOLKIT_PATH` | 手动指定 `Steam++.exe` 完整路径（优先于自动探测） |
| `GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT=1` | 完全禁用联动（不探测、不调用） |

日志位于 GitHub Desktop 常规日志目录（`%APPDATA%\GitHub Desktop\logs\`），关键字 `Watt Toolkit`。

## 二、使用前提

1. 本机已安装 Watt Toolkit（安装版或微软商店版均可，主程序名 `Steam++.exe`）；
2. 已在其界面完成首次配置：勾选 GitHub 相关加速服务、选定加速模式（Hosts / 系统代理等）、按引导安装根证书并授权；
3. 若 Watt Toolkit 的加速模式需要管理员权限，请在其设置中启用“跳过 UAC / 开机自启计划任务”一类选项，否则以普通权限运行的 GitHub Desktop 无法替它提权。

## 三、验证记录

- 类型检查（`tsc --noEmit`）通过；webpack 生产编译 5 个入口成功；`script/build.ts` 打包到 `dist\GitHubDesktop-win32-x64` 成功。
- 用模拟 `Steam++.exe`（`tools/mock-watt/Steam++.exe`，只把收到的参数追加到 `tools/mock-watt/calls.log`）配合 `GITHUB_DESKTOP_WATT_TOOLKIT_PATH` 验证：
  - 启动后记录到 `-clt proxy -on`；
  - 关闭主窗口（触发 `app.quit` → `will-quit`）后记录到 `-clt proxy -off`，进程正常退出；
  - 设置 `GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT=1` 时不产生任何调用记录。
- 对真实商店版 Watt Toolkit 仅验证了 `Steam++.exe -clt`（帮助命令，退出码 0）可用，未在测试中实际触发开关加速，以免擅自改动本机 hosts / 系统代理 / 证书。

## 四、注意事项与限制

- 真实开关加速会按 Watt Toolkit 当前模式修改 hosts 或系统代理（并依赖已安装的根证书），影响全机而不只是 GitHub Desktop；不需要时用 `GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT=1` 或退出客户端后关闭。
- 退出时发送 `-off` 会把加速关闭，即使你在 Watt Toolkit 里此前手动开着；如果希望“退出客户端后仍保持加速”，可把 `stopWattToolkitAcceleration()` 的调用从 `will-quit` 中移除后重新编译。
- 若自动探测选中的路径无法启动（例如被策略限制），用 `GITHUB_DESKTOP_WATT_TOOLKIT_PATH` 指向可用路径即可，日志会记录失败原因。
- Watt Toolkit 升级后命令行参数或行为若发生变化，需要核对 `tools/SteamTools` 源码后调整 `watt-toolkit.ts` 中的 `PROXY_ON_ARGS / PROXY_OFF_ARGS`。
