import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MS_PER_MINUTE, MS_PER_SECOND } from '@/lib/minutes'
import { WeekCalendarView } from './week-calendar-view'

/*
 * #416: a day-header button narrower than its 3-letter label shows a 2-letter label (container
 * query, so the swap is CSS-only); the 3-letter label stays in the DOM as the accessible name.
 */

const SHORT_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const SECONDS_PER_MINUTE = 60

describe('WeekCalendarView day-header short labels (#416)', () => {
  it('keeps the 3-letter label as text and carries the 2-letter one as data-short', () => {
    render(<WeekCalendarView events={[]} />)
    const headers = screen.getAllByRole('button', { pressed: false })
    const shorts = headers.map((h) => h.querySelector('div')?.getAttribute('data-short'))
    expect(shorts).toEqual(SHORT_LABELS)
    expect(screen.getByRole('button', { name: /^Wed \d+$/ })).toBeInTheDocument()
    expect(headers[3]!.querySelector('div')!.className).toContain(
      'before:content-[attr(data-short)',
    )
  })

  it('makes the header a size container so the label swap is a container query', () => {
    render(<WeekCalendarView events={[]} />)
    const header = screen.getAllByRole('button', { pressed: false })[0]!
    expect(header.className).toContain('[container-type:inline-size]')
  })
})

describe('minutes constants', () => {
  it('builds a minute from seconds', () => {
    expect(MS_PER_MINUTE).toBe(SECONDS_PER_MINUTE * MS_PER_SECOND)
  })
})
