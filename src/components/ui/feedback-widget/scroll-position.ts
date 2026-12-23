/*
 * html-to-image 1.11 clones no scroll positions, so every inner scroller renders from its top. It
 * has no hook on the clone either, so this edits the SVG it returns: each scrolled element becomes
 * a scroll-snap container whose only snap area is what is on screen, and a snap container starts
 * at its snap position even in an SVG image. A real scroll, unlike moving the children, keeps
 * sticky, absolute, flex and grid content right. The edits go straight into the percent-encoded
 * text: decoding and parsing it cost almost half a capture on a dense page.
 *
 * It also holds the places of the elements left out of the clone, where rules of the page's own
 * could count them.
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
// The fonts html-to-image embeds. The clone of a page's own `<style>` has a `style` attribute.
const EMBEDDED_FONTS = '%3Cstyle%3E'
const XHTML = 'http://www.w3.org/1999/xhtml'

// What a rule may select a hidden element by. Never what makes it load or do something, or its text.
const SELECTED_BY = /^(?:class|id|type|open|checked|hidden|role|(?:data|aria)-[a-z\d-]+)$/
// Not allowed in XML, or a surrogate, which `encodeURIComponent` rejects when it is alone.
const UNSAFE_CHARACTER = /[^\x20-\uD7FF\uE000-\uFFFD]/g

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

/** The elements html-to-image clones as the children of `element`'s clone. */
function clonedChildren(element: Element): readonly Element[] {
  if (element.localName === 'slot') return (element as HTMLSlotElement).assignedElements()
  return Array.from((element.shadowRoot ?? element).children)
}

/** Whether a clone of `element` brings rules of the page's own: an `<svg>` is copied whole. */
function hasRules(element: Element): boolean {
  return (
    element.localName === 'style' ||
    (element.localName === 'svg' && element.querySelector('style') !== null)
  )
}

/**
 * Stands in for an element that was not cloned, so that the page's own rules still count it as a
 * sibling and do not move to, or off, another element. It shows nothing and loads nothing.
 */
function placeholder(element: Element): string {
  const name = /^[a-z][a-z\d-]*$/.test(element.localName) ? element.localName : 'span'
  const attributes = Array.from(element.attributes)
    .filter((attribute) => SELECTED_BY.test(attribute.name))
    .map(({ name: key, value }) => {
      const text = value
        .replace(UNSAFE_CHARACTER, ' ')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/"/g, '&quot;')
      return ` ${key}="${text}"`
    })
  // So that `:empty` matches it only if it matched the element.
  const text = element.children.length > 0 || element.textContent ? '-' : ''
  return `<${name}${attributes.join('')} style="display:none!important">${text}</${name}>`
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
  return !/^(none|contents|inline)$/.test(display) && !/^(absolute|fixed|sticky)$/.test(position)
}

function hasLeadingPseudo(element: Element): boolean {
  return !/^(none|normal|)$/.test(getComputedStyle(element, '::before').content)
}

export interface ScrollRecorder {
  /** Notes an element html-to-image keeps, and its scroll position; call it from `filter`. */
  readonly keep: (node: Node) => void
  /** The SVG data URL html-to-image made, with every noted position and left-out place applied. */
  readonly apply: (svg: string) => string
}

/** Records the scroll positions under `root` while html-to-image clones it. Only reads the page. */
export function createScrollRecorder(root: Element): ScrollRecorder {
  // With the children each had when it was cloned: the page can change before `apply`.
  const kept = new Map<Element, readonly Element[]>()
  const scrolled = new Map<Node, Position>()
  let pageHasRules = false

  function keep(node: Node): void {
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as Element
    kept.set(element, clonedChildren(element))
    pageHasRules ||= hasRules(element)
    if (isScrolled(element)) {
      scrolled.set(element, { left: element.scrollLeft, top: element.scrollTop })
    }
  }
  keep(root)

  function apply(svg: string): string {
    // Nothing to do on most pages, so nothing is parsed either.
    if (scrolled.size === 0 && !pageHasRules) return svg
    const edits: Edit[] = []

    function addStyle(tag: Tag, css: string): void {
      // Every clone has one in a browser; never edit a later element's instead.
      const text = svg.slice(tag.start, tag.end)
      let from = text.indexOf(STYLE_ATTRIBUTE)
      // After an odd number of quotes it is part of another attribute's value.
      while (from !== -1 && text.slice(0, from).split(QUOTE).length % 2 === 0) {
        from = text.indexOf(STYLE_ATTRIBUTE, from + 1)
      }
      if (from === -1) return
      const at = svg.indexOf(QUOTE, tag.start + from + STYLE_ATTRIBUTE.length)
      edits.push({ at, remove: 0, insert: encodeURIComponent(`;${css}`) })
    }

    function scroll(element: HTMLElement, tag: Tag, children: readonly ClonedElement[]): void {
      const position = scrolled.get(element)
      const style = getComputedStyle(element)
      // Known limits, drawn from the top as before: single-line inputs, lists of options, vertical
      // writing modes, flex or grid boxes with no child in flow, and, on a page with a `<style>` in
      // its body, textareas and any box with no child in flow.
      if (
        position === undefined ||
        tag.close === tag.start ||
        element.localName === 'select' ||
        (pageHasRules && element.localName === 'textarea') ||
        /^(vertical|sideways)/.test(style.writingMode)
      ) {
        return
      }
      const view: Box = {
        ...position,
        right: position.left + element.clientWidth,
        bottom: position.top + element.clientHeight,
      }
      // An added child would be an item with a gap of its own. Under rules of the page's own it
      // would change which elements `:first-child` and the like match, and so could uncover what
      // such a rule masks.
      const mustNotAdd = pageHasRules || /flex|grid|box/.test(style.display)
      // It would also come after a `::before` of any height.
      const child =
        mustNotAdd || hasLeadingPseudo(element)
          ? children.find(([candidate]) => canSnap(candidate))
          : undefined
      if (child === undefined && mustNotAdd) return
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

    /** Puts a placeholder where each of `all` that was left out would be among the `tags`. */
    function holdPlaces(all: readonly Element[], tag: Tag, tags: readonly Tag[]): void {
      // No clone among its children, so no sibling to keep in place.
      if (tag.close === tag.start) return
      let index = 0
      for (const child of all) {
        if (kept.has(child)) index += 1
        else {
          const at = index < tags.length ? tags[index].start : tag.close
          edits.push({ at, remove: 0, insert: encodeURIComponent(placeholder(child)) })
        }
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
      // The library puts the fonts it embeds before these, in the root only, and its other elements
      // (pseudo-element styles, `<use>` targets) after them.
      const fonts = tag.children.length > 0 && svg.startsWith(EMBEDDED_FONTS, tag.children[0].start)
      const tags = fonts ? tag.children.slice(1) : tag.children
      const all = kept.get(element) as readonly Element[]
      if (pageHasRules) holdPlaces(all, tag, tags)
      const children = all
        .filter((child) => kept.has(child))
        .slice(0, tags.length)
        .map((child, index): ClonedElement => [child, tags[index]])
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
