import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLICK_GUARD_EXPIRY_MS, armClickGuard } from './click-guard'

const TIMERS: Parameters<typeof vi.useFakeTimers>[0] = {
  toFake: ['Date', 'setTimeout', 'clearTimeout'],
}

describe('armClickGuard (#280)', () => {
  let target: HTMLButtonElement
  let onClick: ReturnType<typeof vi.fn<(e: Event) => void>>
  let disarm: (() => void) | undefined

  beforeEach(() => {
    vi.useRealTimers()
    vi.useFakeTimers(TIMERS)
    target = document.createElement('button')
    onClick = vi.fn<(e: Event) => void>()
    target.addEventListener('click', onClick)
    document.body.appendChild(target)
  })

  afterEach(() => {
    disarm?.()
    disarm = undefined
    target.remove()
    vi.useRealTimers()
  })

  /** Dispatches a click on the target; true when nothing cancelled it. */
  function click(): boolean {
    return target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  function fire(type: string): void {
    target.dispatchEvent(new Event(type, { bubbles: true }))
  }

  it('swallows the next click anywhere in the document, then lets clicks through', () => {
    disarm = armClickGuard(document)
    expect(click()).toBe(false)
    expect(onClick).not.toHaveBeenCalled()
    expect(click()).toBe(true)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('swallows the click that follows the release, however long the finger was held', () => {
    disarm = armClickGuard(document)
    vi.advanceTimersByTime(CLICK_GUARD_EXPIRY_MS * 10)
    fire('pointerup')
    vi.advanceTimersByTime(CLICK_GUARD_EXPIRY_MS - 1)
    click()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('expires shortly after the release or cancel when no click came', () => {
    for (const end of ['pointerup', 'pointercancel']) {
      disarm = armClickGuard(document)
      fire(end)
      // A second end event does not restart the expiry.
      vi.advanceTimersByTime(CLICK_GUARD_EXPIRY_MS - 1)
      fire(end)
      vi.advanceTimersByTime(1)
      click()
    }
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('a new press or key press disarms it, so that tap or key click goes through', () => {
    for (const start of ['pointerdown', 'keydown']) {
      disarm = armClickGuard(document)
      fire(start)
      click()
    }
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('disarming is idempotent and clears a pending expiry', () => {
    disarm = armClickGuard(document)
    fire('pointerup')
    disarm()
    disarm()
    expect(vi.getTimerCount()).toBe(0)
    click()
    expect(onClick).toHaveBeenCalledOnce()
  })
})
