import { translate } from '../../lib/zh-cn/translate'

/**
 * 属于用户内容（文件名、提交信息、分支名、仓库名、差异文本等）的容器，
 * 以及代码样式区域，其中的文字不参与界面翻译，避免把用户数据误译。
 */
const SKIP_SELECTOR = [
  '[data-zh-skip]',
  '.commit',
  '.repository-list-item',
  '.branches-list-item',
  '.file',
  '.side-by-side-diff',
  '.diff',
  '.CodeMirror',
  '.xterm',
  '.selectable',
  '.ecs-description-text',
  '.author',
  '.ref',
  '.tag-name',
  '.worktree-list-item',
  'code',
  'pre',
  'script',
  'style',
  'svg',
].join(', ')

const ATTRIBUTES = ['title', 'placeholder', 'aria-label', 'alt'] as const

/** 文本节点跳过范围：在通用跳过范围之外再排除 textarea 内部文本 */
const TEXT_SKIP_SELECTOR = `${SKIP_SELECTOR}, textarea`

let installed = false

function translateString(raw: string): string | null {
  if (raw.length === 0 || raw.length > 500) {
    return null
  }

  const core = raw.trim()
  if (core.length === 0 || !/[A-Za-z]/.test(core)) {
    return null
  }

  const translated = translate(core)
  if (translated === core) {
    return null
  }

  const start = raw.indexOf(core)
  return raw.slice(0, start) + translated + raw.slice(start + core.length)
}

function translateTextNode(node: Text) {
  const parent = node.parentElement
  if (parent !== null && parent.closest(TEXT_SKIP_SELECTOR) !== null) {
    return
  }

  const raw = node.nodeValue
  if (raw === null) {
    return
  }

  const next = translateString(raw)
  if (next !== null && next !== raw) {
    node.nodeValue = next
  }
}

function translateAttributes(element: Element) {
  if (element.closest(SKIP_SELECTOR) !== null) {
    return
  }

  for (const name of ATTRIBUTES) {
    const raw = element.getAttribute(name)
    if (raw === null) {
      continue
    }

    const next = translateString(raw)
    if (next !== null && next !== raw) {
      element.setAttribute(name, next)
    }
  }
}

/** 翻译元素自身属性及其整棵子树中的文本与属性。 */
function translateSubtree(root: Element) {
  if (root.closest(SKIP_SELECTOR) !== null) {
    return
  }

  translateAttributes(root)

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node: Node | null
  while ((node = walker.nextNode()) !== null) {
    translateTextNode(node as Text)
  }

  const withAttributes = root.querySelectorAll(
    '[title], [placeholder], [aria-label], [alt]'
  )
  for (const element of withAttributes) {
    translateAttributes(element)
  }
}

function handleMutations(records: MutationRecord[]) {
  for (const record of records) {
    if (record.type === 'characterData') {
      if (record.target.nodeType === Node.TEXT_NODE) {
        translateTextNode(record.target as Text)
      }
      continue
    }

    if (record.type === 'attributes') {
      if (record.target.nodeType === Node.ELEMENT_NODE) {
        translateAttributes(record.target as Element)
      }
      continue
    }

    for (const added of record.addedNodes) {
      if (added.nodeType === Node.TEXT_NODE) {
        translateTextNode(added as Text)
      } else if (added.nodeType === Node.ELEMENT_NODE) {
        translateSubtree(added as Element)
      }
    }
  }
}

/**
 * 安装简体中文界面翻译：立即翻译当前 DOM，并监听后续渲染产生的新内容。
 * 只改写文本节点的值，不增删节点，因此不会破坏 React 的节点引用与事件。
 */
export function installChineseTranslation() {
  if (installed) {
    return
  }
  installed = true

  const start = () => {
    if (document.body !== null) {
      translateSubtree(document.body)
    }

    const observer = new MutationObserver(handleMutations)
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRIBUTES],
    })
  }

  if (document.body !== null) {
    start()
  } else {
    window.addEventListener('DOMContentLoaded', start, { once: true })
  }
}
