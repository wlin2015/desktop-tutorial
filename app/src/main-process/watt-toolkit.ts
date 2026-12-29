import { spawn, spawnSync } from 'child_process'
import { existsSync } from 'fs'
import { join } from 'path'
import { enumerateValues, HKEY } from 'registry-js'

/**
 * Watt Toolkit（原 Steam++ / SteamTools）GitHub 加速联动。
 *
 * 启动 GitHub Desktop 时调用官方命令行 `Steam++.exe -clt proxy -on` 开启加速，
 * 退出时调用 `Steam++.exe -clt proxy -off` 关闭。程序已在运行时命令行经由 IPC
 * 转发给运行中的实例，未运行时 Watt Toolkit 会以静默方式自行启动。
 *
 * 可通过环境变量覆盖行为：
 * - GITHUB_DESKTOP_WATT_TOOLKIT_PATH：指定 Steam++.exe 的完整路径（优先于自动探测）
 * - GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT=1：完全禁用联动
 */

const WATT_TOOLKIT_EXE = 'Steam++.exe'
const APP_PATHS_KEY = `Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${WATT_TOOLKIT_EXE}`
const PROXY_ON_ARGS = ['-clt', 'proxy', '-on']
const PROXY_OFF_ARGS = ['-clt', 'proxy', '-off']

/** 本次会话中已请求开启加速的可执行文件路径；为空表示未开启 */
let acceleratedExecutable: string | undefined
let stopHandled = false

function readAppPathFromRegistry(): ReadonlyArray<string> {
  const result = new Array<string>()

  for (const hkey of [HKEY.HKEY_CURRENT_USER, HKEY.HKEY_LOCAL_MACHINE]) {
    try {
      const values = enumerateValues(hkey, APP_PATHS_KEY)
      for (const value of values) {
        // 注册表默认值的名称在 registry-js 中为空字符串
        if (value.name === '' && typeof value.data === 'string') {
          const path = value.data.replace(/^"|"$/g, '').trim()
          if (path.length > 0) {
            result.push(path)
          }
        }
      }
    } catch {
      // 键不存在时忽略
    }
  }

  return result
}

/** 查找本机安装的 Watt Toolkit 主程序，未安装时返回 undefined。 */
export function findWattToolkitExecutable(): string | undefined {
  const override = process.env.GITHUB_DESKTOP_WATT_TOOLKIT_PATH
  if (override !== undefined && override.length > 0) {
    if (existsSync(override)) {
      return override
    }
    log.warn(
      `GITHUB_DESKTOP_WATT_TOOLKIT_PATH 指向的文件不存在: ${override}`
    )
  }

  if (!__WIN32__) {
    return undefined
  }

  const candidates = new Array<string>()

  const localAppData = process.env.LOCALAPPDATA
  if (localAppData !== undefined && localAppData.length > 0) {
    // 商店版应用执行别名（%LOCALAPPDATA%\Microsoft\WindowsApps\Steam++.exe）
    candidates.push(
      join(localAppData, 'Microsoft', 'WindowsApps', WATT_TOOLKIT_EXE)
    )
    candidates.push(join(localAppData, 'Programs', 'Steam++', WATT_TOOLKIT_EXE))
    candidates.push(join(localAppData, 'Steam++', WATT_TOOLKIT_EXE))
  }

  const programFiles = process.env.ProgramFiles
  if (programFiles !== undefined && programFiles.length > 0) {
    candidates.push(join(programFiles, 'Steam++', WATT_TOOLKIT_EXE))
  }

  const programFilesX86 = process.env['ProgramFiles(x86)']
  if (programFilesX86 !== undefined && programFilesX86.length > 0) {
    candidates.push(join(programFilesX86, 'Steam++', WATT_TOOLKIT_EXE))
  }

  // 注册表 App Paths（商店版登记在 HKCU 指向 WindowsApps，安装版可能在 HKLM）
  candidates.push(...readAppPathFromRegistry())

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }

  return undefined
}

/**
 * 请求 Watt Toolkit 开启 GitHub 加速。找不到程序或已禁用时静默跳过。
 * 不阻塞、不等待子进程退出；失败只记录日志，不影响客户端启动。
 */
export function startWattToolkitAcceleration() {
  if (acceleratedExecutable !== undefined || stopHandled) {
    return
  }

  if (process.env.GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT === '1') {
    log.info('已通过 GITHUB_DESKTOP_DISABLE_WATT_TOOLKIT 禁用 Watt Toolkit 联动')
    return
  }

  if (!__WIN32__) {
    return
  }

  const executable = findWattToolkitExecutable()
  if (executable === undefined) {
    log.info('未检测到 Watt Toolkit（Steam++.exe），跳过自动开启 GitHub 加速')
    return
  }

  try {
    const child = spawn(executable, PROXY_ON_ARGS, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    child.on('error', error => {
      log.error(`调用 Watt Toolkit 开启加速失败: ${executable}`, error)
    })
    child.unref()

    acceleratedExecutable = executable
    log.info(
      `已请求 Watt Toolkit 开启 GitHub 加速: ${executable} ${PROXY_ON_ARGS.join(' ')}`
    )
  } catch (error) {
    log.error(`调用 Watt Toolkit 开启加速失败: ${executable}`, error)
  }
}

/**
 * 请求 Watt Toolkit 关闭 GitHub 加速（仅在本次会话成功请求过开启时执行）。
 * 同步调用并带超时，确保在应用退出前完成；失败只记录日志。
 */
export function stopWattToolkitAcceleration() {
  if (acceleratedExecutable === undefined || stopHandled) {
    return
  }
  stopHandled = true

  const executable = acceleratedExecutable
  acceleratedExecutable = undefined

  try {
    const result = spawnSync(executable, PROXY_OFF_ARGS, {
      windowsHide: true,
      stdio: 'ignore',
      timeout: 8000,
    })
    if (result.error !== undefined) {
      log.warn(`调用 Watt Toolkit 关闭加速失败: ${executable}`, result.error)
    } else {
      log.info(
        `已请求 Watt Toolkit 关闭 GitHub 加速: ${executable} ${PROXY_OFF_ARGS.join(' ')}（退出码 ${result.status}）`
      )
    }
  } catch (error) {
    log.error(`调用 Watt Toolkit 关闭加速失败: ${executable}`, error)
  }
}
