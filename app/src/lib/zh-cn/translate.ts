import { zhCNDictionary } from './dictionary'

/**
 * 动态文案规则：处理带数量、分支名等变量的界面文本。
 * 顺序即优先级，命中第一条即返回。
 */
const rules: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(\d+) files? changed$/, '$1 个文件已更改'],
  [/^(\d+) files?$/, '$1 个文件'],
  [/^(\d+) commits?$/, '$1 个提交'],
  [/^(\d+) changed files?$/, '$1 个已更改文件'],
  [/^(\d+) hidden changes?$/, '$1 个隐藏的更改'],
  [/^O&pen in (.+)$/, '在 $1 中打开(&P)'],
  [/^&Open in (.+)$/, '在 $1 中打开(&O)'],
  [/^&Update from (.+)$/, '从 $1 更新(&U)'],
  [/^Current branch is (.+)$/, '当前分支为 $1'],
  [/^Commit (\d+) files? to$/, '提交 $1 个文件到'],
  [/^Commit (\d+) files? to (.+)$/, '提交 $1 个文件到 $2'],
  [/^Hide Toggle Chan&ges Filter$/, '隐藏更改筛选(&G)'],
  [/^Show Toggle Chan&ges Filter$/, '显示更改筛选(&G)'],
]

/** 将英文界面文案翻译为简体中文；词典未收录时返回原文。 */
export function translate(en: string): string {
  const hit = zhCNDictionary[en]
  if (hit !== undefined) {
    return hit
  }

  for (const [pattern, replacement] of rules) {
    if (pattern.test(en)) {
      return en.replace(pattern, replacement)
    }
  }

  return en
}

/**
 * 递归翻译 Electron 菜单模板中的 label（含子菜单）。
 * 菜单项上的 & 是 Windows 助记键标记，词典条目中已按“文字(&X)”形式保留。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function translateMenuTemplate(template: ReadonlyArray<any>): any[] {
  return template.map(item => {
    if (item === null || typeof item !== 'object') {
      return item
    }

    const next = { ...item }

    if (typeof next.label === 'string') {
      next.label = translate(next.label)
    }

    if (Array.isArray(next.submenu)) {
      next.submenu = translateMenuTemplate(next.submenu)
    }

    return next
  })
}

/** 翻译消息框等对话框选项中的可见文字。 */
export function translateDialogOptions<T extends object>(options: T): T {
  const next: Record<string, unknown> = {
    ...(options as Record<string, unknown>),
  }

  for (const key of [
    'title',
    'message',
    'detail',
    'buttonLabel',
    'nameFieldLabel',
  ]) {
    const value = next[key]
    if (typeof value === 'string') {
      next[key] = translate(value)
    }
  }

  if (Array.isArray(next.buttons)) {
    next.buttons = next.buttons.map(button =>
      typeof button === 'string' ? translate(button) : button
    )
  }

  return next as T
}
