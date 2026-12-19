import { expect, type Locator } from '@playwright/test'

/*
 * What a calendar chip's text actually shows, read off real layout boxes (#287, #289, #297). Shared by
 * the specs that check a grid chip never shows a cut glyph.
 */

/** Sub-pixel slack when comparing layout boxes. */
const SLACK_PX = 0.5
/** A text run showing less than this area (px²) shows nothing: an sr-only box is 1×1. */
const SHOWN_AREA_PX2 = 1
/** Stay clear of the wrap point itself when applying the room rule to a measured line. */
const ROOM_MARGIN_PX = 0.5

/** Where narrow text starts, inside each side of the chip: 4px padding less the 2px reach (#297). */
export const TEXT_INSET_PX = 2
/** A title's claim, in em of the chip text: a first letter and an ellipsis; an emoji is wider (#297). */
const CLAIM_EM = { letter: 2.15, emoji: 2.4 } as const

/** The claim of `title`'s first glyph at `fontPx` text, px: the least text area that shows it. */
export function claimPx(title: string, fontPx: number): number {
  return (/^\p{Extended_Pictographic}/u.test(title) ? CLAIM_EM.emoji : CLAIM_EM.letter) * fontPx
}

export interface ChipText {
  /** No text node in the trigger shows on screen: the chip is a colour block (#289). */
  readonly textless: boolean
  /** The title's text, for labelling failures and finding the event's popover. */
  readonly title: string
  /** Rendered width of the title box, px. */
  readonly titleWidth: number
  /** The title's computed font size, px: what the em claims scale with. */
  readonly fontPx: number
  /** The title's first character (a whole emoji sequence) lies inside the title box and chip. */
  readonly firstCharShown: boolean
  /** The title overflows its box but ends in an ellipsis, or it fits whole. */
  readonly titleEndsCleanly: boolean
  /** The title overflows its box and ends in an ellipsis: it shows cut short, as "W…". */
  readonly truncated: boolean
  /**
   * The title fits whole, or its content box holds its first character plus an ellipsis, so the
   * ellipsis is never clipped either.
   */
  readonly ellipsisFits: boolean
  /** 'whole' inside every clipping box, 'gone' outside one, 'cut' partly in; null: no time. */
  readonly time: 'whole' | 'gone' | 'cut' | null
  /** The title and the time share one row: a one-line (under 30 minutes) chip (#268). */
  readonly oneLine: boolean
  /**
   * One-line chips only: the time sits on the row's second line, under the title (#345: a chip tall
   * enough for two lines shows it there instead of clipping it away).
   */
  readonly timeOnSecondLine: boolean
  /**
   * One-line chips only (#337): the line's content width less what the whole title, the gap and
   * the whole time need, px, measured from the text itself; >= 0 means the time fits beside the
   * whole title. Null on a chip with no time or not one line.
   */
  readonly timeRoomPx: number | null
  /** Every icon in the chip is whole inside it or wholly clipped away; none is cut. */
  readonly iconsWhole: boolean
  /** How many icons (svgs) in the chip show on screen, the resting lock included. */
  readonly iconsShown: number
  /** No shown text run overlaps a shown icon (#297: the title never runs under the lock). */
  readonly textClearOfIcons: boolean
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

      /**
       * Length, in UTF-16 code units, of the first user-perceived character of `s`. Chromium has
       * `Intl.Segmenter`; the repo's ES2020 lib doesn't type it.
       */
      const Segmenter = (
        Intl as unknown as {
          readonly Segmenter: new (
            locales: undefined,
            options: { readonly granularity: 'grapheme' },
          ) => { segment(input: string): Iterable<{ readonly segment: string }> }
        }
      ).Segmenter
      const firstGraphemeLength = (s: string): number => {
        const [first] = new Segmenter(undefined, { granularity: 'grapheme' }).segment(s)
        return first?.segment.length ?? 0
      }

      /** `el`'s box less its side padding. */
      const contentBoxOf = (el: Element): DOMRect => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        const left = r.left + parseFloat(cs.paddingLeft)
        const right = r.right - parseFloat(cs.paddingRight)
        return new DOMRect(left, r.top, Math.max(0, right - left), r.height)
      }

      /** The width `text` needs on one line in `style`'s font. */
      const textWidth = (text: string, style: CSSStyleDeclaration): number => {
        const probe = document.createElement('span')
        // The `font` shorthand reads "" in forced-colours mode, which would measure at 16px: use
        // longhands.
        probe.style.fontStyle = style.fontStyle
        probe.style.fontWeight = style.fontWeight
        probe.style.fontSize = style.fontSize
        probe.style.fontFamily = style.fontFamily
        probe.style.whiteSpace = 'pre'
        probe.textContent = text
        document.body.appendChild(probe)
        const width = probe.getBoundingClientRect().width
        probe.remove()
        return width
      }

      const icons = Array.from(chip.querySelectorAll('svg'))
        .map((svg) => ({ svg, r: svg.getBoundingClientRect() }))
        .filter(({ svg, r }) => r.width > 0 && shownAreaOf(r, svg) > 0)

      const range = document.createRange()
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      let textless = true
      let textClearOfIcons = true
      for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
        if ((n.textContent ?? '').trim() === '') continue
        range.selectNodeContents(n)
        const parent = n.parentElement!
        // One box per line fragment: a wrapped line's union box would span the icon's corner.
        for (const r of Array.from(range.getClientRects())) {
          if (shownAreaOf(r, parent) <= shownArea) continue
          textless = false
          // A clipping parent paints its text inside its content box only (an ellipsis ends it
          // there), never in its padding, which is where the lock's reserve sits.
          const painted = getComputedStyle(parent).overflow === 'visible' ? r : contentBoxOf(parent)
          const glyphs = new DOMRect(
            Math.max(r.left, painted.left),
            r.top,
            Math.max(0, Math.min(r.right, painted.right) - Math.max(r.left, painted.left)),
            r.height,
          )
          if (!icons.every((icon) => apart(glyphs, icon.r))) textClearOfIcons = false
        }
      }

      const title = button.querySelector<HTMLElement>('.font-semibold')!
      const titleBox = title.getBoundingClientRect()
      const text = title.firstChild!
      const first = (text.textContent ?? '').slice(0, firstGraphemeLength(text.textContent ?? ''))
      range.setStart(text, 0)
      range.setEnd(text, first.length)
      const firstChar = range.getBoundingClientRect()
      const firstCharShown =
        firstChar.width > 0 && inside(firstChar, titleBox) && inside(firstChar, chipBox)
      const titleStyle = getComputedStyle(title)
      const overflows = title.scrollWidth > title.clientWidth + 1
      const titleEndsCleanly = !overflows || titleStyle.textOverflow === 'ellipsis'
      const truncated = overflows && titleStyle.textOverflow === 'ellipsis'
      const needed = textWidth(`${first}…`, titleStyle)
      const titleContent =
        titleBox.width - parseFloat(titleStyle.paddingLeft) - parseFloat(titleStyle.paddingRight)
      const ellipsisFits = !overflows || titleContent >= needed - slack

      // The time's box is the span whose own first text node is the start time (#341): a streak
      // rides the same box after it as an element (its flame, count and sr-only phrase), so the
      // box's whole text is not a bare time on a streak chip.
      const startEl = Array.from(button.querySelectorAll<HTMLElement>('span')).find(
        (s) =>
          s.firstChild?.nodeType === Node.TEXT_NODE &&
          /^\d{1,2}:\d{2}$/.test(s.firstChild.textContent ?? ''),
      )
      // #604: on a streak chip the aria-hidden start text sits in its own span first in the
      // time's box, so the box is its parent.
      const timeEl =
        startEl?.getAttribute('aria-hidden') === 'true' &&
        startEl.parentElement?.tagName === 'SPAN' &&
        startEl.parentElement.firstChild === startEl
          ? startEl.parentElement
          : startEl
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

      const row = title.parentElement!
      const oneLine = timeEl !== undefined && row.contains(timeEl) && row !== button
      let timeRoomPx: number | null = null
      const timeOnSecondLine =
        oneLine && timeEl!.getBoundingClientRect().top >= titleBox.bottom - slack
      if (oneLine) {
        const gap = parseFloat(getComputedStyle(row).columnGap) || 0
        // The time box's own laid-out width: its text plus any streak, never the streak's sr-only
        // phrase, which the box's text content holds but which takes no room.
        const needs =
          textWidth(title.textContent ?? '', titleStyle) +
          gap +
          timeEl!.getBoundingClientRect().width
        timeRoomPx = contentBoxOf(row).width - needs
      }

      const iconsWhole = icons.every(({ r }) => inside(r, chipBox))

      return {
        textless,
        title: text.textContent ?? '',
        titleWidth: titleBox.width,
        fontPx: parseFloat(titleStyle.fontSize),
        firstCharShown,
        titleEndsCleanly,
        truncated,
        ellipsisFits,
        time,
        oneLine,
        timeOnSecondLine,
        timeRoomPx,
        iconsWhole,
        iconsShown: icons.length,
        textClearOfIcons,
      }
    },
    { slack: SLACK_PX, shownArea: SHOWN_AREA_PX2 },
  )
}

/**
 * #337, title first: a one-line chip shows its time exactly where the whole title fits beside it
 * (away from the wrap point itself), never beside a title cut short. A no-op on other chips.
 */
export function expectTitleFirst(shown: ChipText, at: string): void {
  if (!shown.oneLine || shown.textless) return
  const room = shown.timeRoomPx!
  const label = `${at} (room ${room.toFixed(2)}px)`
  if (room > ROOM_MARGIN_PX) {
    expect(shown.time, `${label}: time beside the whole title`).toBe('whole')
    expect(shown.timeOnSecondLine, `${label}: time on the title's line`).toBe(false)
  }
  // #345: a wrapped time shows whole on the second line where the chip has room for it.
  if (room < -ROOM_MARGIN_PX && !shown.timeOnSecondLine)
    expect(shown.time, `${label}: time wrapped away`).toBe('gone')
  if (shown.timeOnSecondLine) expect(shown.time, `${label}: second-line time`).not.toBe('cut')
  if (shown.time === 'whole' && !shown.timeOnSecondLine)
    expect(shown.truncated, `${label}: title cut beside a time`).toBe(false)
}
