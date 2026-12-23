/*
 * html-to-image 1.11 clones no scroll positions, so every inner scroller renders from its top. It
 * has no hook on the clone either, so this edits the SVG it returns: each scrolled element becomes
 * a scroll-snap container whose only snap area is what is on screen, and a snap container starts
 * at its snap position even in an SVG image. A real scroll, unlike moving the children, keeps
 * sticky, absolute, flex and grid content right. The edits go straight into the percent-encoded
 * text: decoding and parsing it cost almost half a capture on a dense page.
 */

interface Position {
  readonly left: number
  readonly top: number
}

interface Box extends Position {
  readonly right: number
  readonly bottom: number
}

/** An element in the encoded SVG: where its opening tag starts and ends, and its closing tag. */
interface Tag {
  readonly start: number
  readonly end: number
  /** The same as `start` for a self-closing tag. */
  close: number
  readonly children: Tag[]
}

interface Edit {
  readonly at: number
  readonly remove: number
  readonly insert: string
}

type ClonedElement = readonly [element: Element, tag: Tag]

const OPEN = '%3C'
const QUOTE = '%22'
const STYLE_ATTRIBUTE = '%20style%3D%22'
const XHTML = 'http://www.w3.org/1999/xhtml'

// Comments, CDATA and processing instructions, then tags: a serializer escapes every other `<`
// and `>`, in attributes too.
const MARKUP = /%3C(?:!--.*?--%3E|!%5BCDATA%5B.*?%5D%5D%3E|%3F.*?%3F%3E|(%2F)?[^!%].*?(%2F)?%3E)/g

// Above the rounding in `offsetWidth` and `clientWidth`, below any scrollbar.
const MIN_GUTTER = 2

/** Whether `element` is scrolled itself, rather than standing for the window (`scrollingElement`). */
export function isScrolled(element: Element): boolean {
  return (
    (element.scrollTop !== 0 || element.scrollLeft !== 0) && element !== document.scrollingElement
  )
}

function parseTags(svg: string): Tag {
  const top: Tag = { start: 0, end: 0, close: svg.length, children: [] }
  const open = [top]
  for (const { 0: text, 1: closing, 2: selfClosing, index } of svg.matchAll(MARKUP)) {
    if (closing !== undefined) {
      ;(open.pop() as Tag).close = index
    } else if (/^%3C[^!%]/.test(text)) {
      const tag: Tag = { start: index, end: index + text.length, close: index, children: [] }
      open[open.length - 1].children.push(tag)
      if (selfClosing === undefined) open.push(tag)
    }
  }
  return top
}

/** The nodes html-to-image clones as the children of `element`'s clone. */
function clonedChildNodes(element: Element): readonly Node[] {
  if (element.localName === 'slot') return (element as HTMLSlotElement).assignedNodes()
  return Array.from((element.shadowRoot ?? element).childNodes)
}

/** `child`'s box in the coordinates `scroller` scrolls in, whatever a transform scales both by. */
function boxWithin(scroller: HTMLElement, child: Element): Box {
  const outer = scroller.getBoundingClientRect()
  const inner = child.getBoundingClientRect()
  const scale = outer.width / scroller.offsetWidth
  const left = (inner.left - outer.left) / scale - scroller.clientLeft + scroller.scrollLeft
  const top = (inner.top - outer.top) / scale - scroller.clientTop + scroller.scrollTop
  return { left, top, right: left + inner.width / scale, bottom: top + inner.height / scale }
}

/** Makes `view` the snap area of an element laid out at `box`: the margins may be negative. */
function snapArea(view: Box, box: Box): string {
  const margins = [
    box.top - view.top,
    view.right - box.right,
    view.bottom - box.bottom,
    box.left - view.left,
  ]
  return `scroll-snap-align:start;scroll-margin:${margins.map((margin) => `${margin}px`).join(' ')}`
}

/**
 * The scroller's own style. Its scrollbars have to take the room they take on the page: a clone
 * draws some where the page has none (`::-webkit-scrollbar` rules are not cloned), and the computed
 * size of a `content-box` leaves out the scrollbars the clone adds again.
 */
function scrollerStyle(element: HTMLElement, style: CSSStyleDeclaration): string {
  const border = (side: string): number =>
    parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0
  const gutterX = element.offsetWidth - element.clientWidth - border('left') - border('right')
  const gutterY = element.offsetHeight - element.clientHeight - border('top') - border('bottom')
  const snap = 'scroll-snap-type:both mandatory;scroll-padding:0'
  if (Math.max(gutterX, gutterY) < MIN_GUTTER) return `${snap};scrollbar-width:none`
  if (style.boxSizing !== 'content-box') return snap
  const width = parseFloat(style.width) + gutterX
  const height = parseFloat(style.height) + gutterY
  return `${snap};width:${width}px;height:${height}px`
}

/** Whether `element` has a box that scrolls with its container and that a snap area can be on. */
function canSnap(element: Element): boolean {
  const { display, position } = getComputedStyle(element)
  return !/^(contents|inline)$/.test(display) && !/^(absolute|fixed|sticky)$/.test(position)
}

function hasLeadingPseudo(element: Element): boolean {
  return !/^(none|normal|)$/.test(getComputedStyle(element, '::before').content)
}

export interface ScrollRecorder {
  /** Notes an element html-to-image keeps, and its scroll position; call it from `filter`. */
  readonly keep: (node: Node) => void
  /** The SVG data URL html-to-image made, with every noted position applied. */
  readonly apply: (svg: string) => string
}

/** Records the scroll positions under `root` while html-to-image clones it. Only reads the page. */
export function createScrollRecorder(root: Element): ScrollRecorder {
  const kept = new Set<Node>()
  const scrolled = new Map<Node, Position>()

  function keep(node: Node): void {
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as Element
    kept.add(element)
    if (isScrolled(element)) {
      scrolled.set(element, { left: element.scrollLeft, top: element.scrollTop })
    }
  }
  keep(root)

  function apply(svg: string): string {
    // Nothing to do on most pages, so nothing is parsed either.
    if (scrolled.size === 0) return svg
    const edits: Edit[] = []

    function addStyle(tag: Tag, css: string): void {
      const from = svg.indexOf(STYLE_ATTRIBUTE, tag.start)
      // Every clone has one in a browser; never edit a later element's instead.
      if (from === -1 || from > tag.end) return
      const at = svg.indexOf(QUOTE, from + STYLE_ATTRIBUTE.length)
      edits.push({ at, remove: 0, insert: encodeURIComponent(`;${css}`) })
    }

    function scroll(element: HTMLElement, tag: Tag, children: readonly ClonedElement[]): void {
      const position = scrolled.get(element)
      const style = getComputedStyle(element)
      // Known limits, drawn from the top as before: single-line inputs, lists of options, vertical
      // writing modes, and flex or grid boxes with no child in flow.
      if (
        position === undefined ||
        tag.close === tag.start ||
        element.localName === 'select' ||
        /^(vertical|sideways)/.test(style.writingMode)
      ) {
        return
      }
      const view: Box = {
        ...position,
        right: position.left + element.clientWidth,
        bottom: position.top + element.clientHeight,
      }
      const isItemBox = /flex|grid|box/.test(style.display)
      // An added child would be an item with a gap of its own, or come after a `::before` of any
      // height, so a child there is the snap area.
      const child =
        isItemBox || hasLeadingPseudo(element)
          ? children.find(([candidate]) => canSnap(candidate))
          : undefined
      if (child === undefined && isItemBox) return
      if (child !== undefined) {
        addStyle(child[1], snapArea(view, boxWithin(element, child[0])))
      } else {
        const left = parseFloat(style.paddingLeft) || 0
        const top = parseFloat(style.paddingTop) || 0
        const area = snapArea(view, { left, top, right: left + 1, bottom: top + 1 })
        // A float whose margins leave it no room moves nothing. Not empty: Chromium misplaces the
        // snap area of an empty box.
        const box = 'float:left;width:1px;height:1px;margin:0 -1px -1px 0'
        const marker = `<div style="${box};${area}"></div>`
        edits.push({ at: tag.end, remove: 0, insert: encodeURIComponent(marker) })
      }
      addStyle(tag, scrollerStyle(element, style))
      if (element.localName === 'textarea') {
        // A textarea takes no marker. A `div` with its computed style draws the same text; the
        // `<br>` keeps the empty line after a final line break.
        const name = OPEN.length + element.localName.length
        edits.push({ at: tag.start, remove: name, insert: '%3Cdiv' })
        const closing = encodeURIComponent('</textarea')
        const end = encodeURIComponent('<br/></div')
        edits.push({ at: tag.close, remove: closing.length, insert: end })
      }
    }

    function visit(element: Element, tag: Tag): void {
      // Replaced by an image (canvas, video) or by a body (iframe), or cloned as is (svg).
      if (
        element.namespaceURI !== XHTML ||
        !svg.startsWith(`${OPEN}${encodeURIComponent(element.localName)}%`, tag.start)
      ) {
        return
      }
      // A snap area of the page's own would compete with the one added.
      if (/start|center|end/.test(getComputedStyle(element).scrollSnapAlign)) {
        addStyle(tag, 'scroll-snap-align:none')
      }
      // The library adds its own elements (pseudo-element styles, `<use>` targets) after these.
      const children = clonedChildNodes(element)
        .filter((child): child is Element => kept.has(child))
        .slice(0, tag.children.length)
        .map((child, index): ClonedElement => [child, tag.children[index]])
      for (const [child, childTag] of children) visit(child, childTag)
      // After the children, so that a chosen child's snap area is not reset above.
      scroll(element as HTMLElement, tag, children)
    }

    // <svg><foreignObject><root>
    visit(root, parseTags(svg).children[0].children[0].children[0])
    let from = 0
    const parts: string[] = []
    for (const { at, remove, insert } of edits.sort((a, b) => a.at - b.at)) {
      parts.push(svg.slice(from, at), insert)
      from = at + remove
    }
    return parts.join('') + svg.slice(from)
  }

  return { keep, apply }
}
