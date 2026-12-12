import type { Locator } from '@playwright/test'

/*
 * What a calendar chip's text actually shows, read off real layout boxes (#287, #289). Shared by
 * the specs that check a grid chip never shows a cut glyph.
 */

/** Sub-pixel slack when comparing layout boxes. */
const SLACK_PX = 0.5
/** A text run showing less than this area (px²) shows nothing: an sr-only box is 1×1. */
const SHOWN_AREA_PX2 = 1

export interface ChipText {
  /** No text node in the trigger shows on screen: the chip is a colour block (#289). */
  readonly textless: boolean
  /** The title's text, for labelling failures and finding the event's popover. */
  readonly title: string
  /** Rendered width of the title box, px. */
  readonly titleWidth: number
  /** The title's first character lies inside the title box and the chip's box. */
  readonly firstCharShown: boolean
  /** The title overflows its box but ends in an ellipsis, or it fits whole. */
  readonly titleEndsCleanly: boolean
  /**
   * The title fits whole, or its content box holds its first character plus an ellipsis, so the
   * ellipsis is never clipped either.
   */
  readonly ellipsisFits: boolean
  /** 'whole' inside every clipping box, 'gone' outside one, 'cut' partly in; null: no time. */
  readonly time: 'whole' | 'gone' | 'cut' | null
  /** Every icon in the chip is whole inside it or wholly clipped away; none is cut. */
  readonly iconsWhole: boolean
}

/** Reads `trigger`, a calendar chip's trigger button (its parent is the chip root). */
export function chipText(trigger: Locator): Promise<ChipText> {
  return trigger.evaluate(
    (button, { slack, shownArea }) => {
      const chip = button.parentElement!
      const inside = (r: DOMRect, box: DOMRect): boolean =>
        r.left >= box.left - slack &&
        r.right <= box.right + slack &&
        r.top >= box.top - slack &&
        r.bottom <= box.bottom + slack
      const apart = (r: DOMRect, box: DOMRect): boolean =>
        r.right <= box.left + slack ||
        r.left >= box.right - slack ||
        r.bottom <= box.top + slack ||
        r.top >= box.bottom - slack
      const chipBox = chip.getBoundingClientRect()
      /** Every box from `el` up to the chip that clips its overflow; null if a `clip` hides all. */
      const clipsOf = (el: Element): DOMRect[] | null => {
        const clips: DOMRect[] = []
        for (let a: Element | null = el; a !== null && a !== chip.parentElement;) {
          const cs = getComputedStyle(a)
          if (cs.clip !== 'auto' && cs.position === 'absolute') return null
          if (cs.overflow !== 'visible') clips.push(a.getBoundingClientRect())
          a = a.parentElement
        }
        return clips
      }
      /** The on-screen area of `r` drawn by `el`, after every clipping ancestor. */
      const shownAreaOf = (r: DOMRect, el: Element): number => {
        if (getComputedStyle(el).visibility === 'hidden') return 0
        const clips = clipsOf(el)
        if (clips === null) return 0
        let { left, right, top, bottom } = r
        for (const c of clips) {
          left = Math.max(left, c.left)
          right = Math.min(right, c.right)
          top = Math.max(top, c.top)
          bottom = Math.min(bottom, c.bottom)
        }
        return Math.max(0, right - left) * Math.max(0, bottom - top)
      }

      const range = document.createRange()
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      let textless = true
      for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
        if ((n.textContent ?? '').trim() === '') continue
        range.selectNodeContents(n)
        if (shownAreaOf(range.getBoundingClientRect(), n.parentElement!) > shownArea) {
          textless = false
        }
      }

      const title = button.querySelector<HTMLElement>('.font-semibold')!
      const titleBox = title.getBoundingClientRect()
      const text = title.firstChild!
      range.setStart(text, 0)
      range.setEnd(text, 1)
      const firstChar = range.getBoundingClientRect()
      const firstCharShown =
        firstChar.width > 0 && inside(firstChar, titleBox) && inside(firstChar, chipBox)
      const titleStyle = getComputedStyle(title)
      const overflows = title.scrollWidth > title.clientWidth + 1
      const titleEndsCleanly = !overflows || titleStyle.textOverflow === 'ellipsis'
      const probe = document.createElement('span')
      probe.style.font = titleStyle.font
      probe.style.whiteSpace = 'pre'
      probe.textContent = `${(text.textContent ?? '').slice(0, 1)}…`
      document.body.appendChild(probe)
      const needed = probe.getBoundingClientRect().width
      probe.remove()
      const titleContent =
        titleBox.width - parseFloat(titleStyle.paddingLeft) - parseFloat(titleStyle.paddingRight)
      const ellipsisFits = !overflows || titleContent >= needed - slack

      const timeEl = Array.from(button.querySelectorAll<HTMLElement>('span')).find((s) =>
        /^\d{1,2}:\d{2}$/.test(s.textContent ?? ''),
      )
      let time: 'whole' | 'gone' | 'cut' | null = null
      if (timeEl !== undefined) {
        const r = timeEl.getBoundingClientRect()
        const clips = clipsOf(timeEl)
        const shown = getComputedStyle(timeEl).visibility !== 'hidden' && r.width > 0
        if (!shown || clips === null || clips.some((c) => apart(r, c))) time = 'gone'
        else if (clips.every((c) => inside(r, c)) && timeEl.scrollWidth <= timeEl.clientWidth + 1)
          time = 'whole'
        else time = 'cut'
      }

      const iconsWhole = Array.from(chip.querySelectorAll('svg')).every((svg) => {
        const r = svg.getBoundingClientRect()
        if (r.width === 0 || shownAreaOf(r, svg) === 0) return true
        return inside(r, chipBox)
      })

      return {
        textless,
        title: text.textContent ?? '',
        titleWidth: titleBox.width,
        firstCharShown,
        titleEndsCleanly,
        ellipsisFits,
        time,
        iconsWhole,
      }
    },
    { slack: SLACK_PX, shownArea: SHOWN_AREA_PX2 },
  )
}
