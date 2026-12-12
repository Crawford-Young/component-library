import { describe, expect, it } from 'vitest'
import { buildOverlapLayout, type PositionedEvent } from './overlap'

interface TestEvent {
  readonly id: string
  readonly start: string
  readonly end: string
}

const e = (id: string, start: string, end: string): TestEvent => ({ id, start, end })

const DAY = '2026-05-04'
const at = (id: string, from: string, to: string): TestEvent =>
  e(id, `${DAY}T${from}:00`, `${DAY}T${to}:00`)

function box(
  result: readonly PositionedEvent<TestEvent>[],
  id: string,
): PositionedEvent<TestEvent> {
  const found = result.find((r) => r.event.id === id)
  if (found === undefined) throw new Error(`no layout for ${id}`)
  return found
}

function expectBox(
  result: readonly PositionedEvent<TestEvent>[],
  id: string,
  left: number,
  width: number,
): void {
  const b = box(result, id)
  expect(b.left, `${id} left`).toBeCloseTo(left, 6)
  expect(b.width, `${id} width`).toBeCloseTo(width, 6)
}

describe('buildOverlapLayout', () => {
  it('returns empty array for no events', () => {
    expect(buildOverlapLayout([])).toEqual([])
  })

  it('gives three events starting within 30 minutes of the first a third of the column each', () => {
    const result = buildOverlapLayout([
      at('a', '09:00', '10:00'),
      at('b', '09:05', '10:00'),
      at('c', '09:10', '10:00'),
    ])
    expectBox(result, 'a', 0, 1 / 3)
    expectBox(result, 'b', 1 / 3, 1 / 3)
    expectBox(result, 'c', 2 / 3, 1 / 3)
  })

  it('gives a lone event the full column width', () => {
    const result = buildOverlapLayout([at('1', '09:00', '10:00')])
    expect(result).toEqual([{ event: at('1', '09:00', '10:00'), left: 0, width: 1, zIndex: 1 }])
  })

  it('keeps an all-day block full width and indents short events inside it by a third', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('water-1', '10:00', '10:05'),
      at('water-2', '12:30', '12:35'),
      at('water-3', '15:00', '15:05'),
    ])
    expectBox(result, 'work', 0, 1)
    for (const id of ['water-1', 'water-2', 'water-3']) expectBox(result, id, 1 / 3, 2 / 3)
  })

  it('sets two events with the same start side by side in halves', () => {
    const result = buildOverlapLayout([at('a', '18:00', '19:00'), at('b', '18:00', '19:00')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
  })

  it('shares columns between overlapping events that start 15 minutes apart', () => {
    const result = buildOverlapLayout([at('a', '09:00', '10:00'), at('b', '09:15', '10:15')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
  })

  it('indents an event starting 45 minutes into another instead of splitting it', () => {
    const result = buildOverlapLayout([at('a', '09:00', '11:00'), at('b', '09:45', '10:45')])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
  })

  it('does not share columns when exactly 30 minutes apart', () => {
    const result = buildOverlapLayout([at('a', '12:00', '12:45'), at('b', '12:30', '13:00')])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
  })

  it('draws back-to-back 15-minute events each at full width', () => {
    const result = buildOverlapLayout([
      at('stretch', '07:00', '07:15'),
      at('breakfast', '07:15', '07:30'),
      at('shower', '07:30', '07:45'),
    ])
    for (const id of ['stretch', 'breakfast', 'shower']) expectBox(result, id, 0, 1)
  })

  it('lays out on the 15-minute visual height, so back-to-back 5-minute events do not overlap', () => {
    // 07:00-07:05 is drawn 15 minutes tall, so 07:10 sits on top of it, not beside it.
    const result = buildOverlapLayout([at('a', '07:00', '07:05'), at('b', '07:10', '07:15')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    const spaced = buildOverlapLayout([at('a', '07:00', '07:05'), at('b', '07:15', '07:20')])
    expectBox(spaced, 'a', 0, 1)
    expectBox(spaced, 'b', 0, 1)
  })

  it('treats adjacent events (end === start) as non-overlapping', () => {
    const result = buildOverlapLayout([at('1', '09:00', '10:00'), at('2', '10:00', '11:00')])
    expectBox(result, '1', 0, 1)
    expectBox(result, '2', 0, 1)
  })

  it('nests a deeper indent for an event starting inside an indented one', () => {
    // b is indented inside a; c starts 45 min into b (and 1h30 into a): one level deeper.
    const result = buildOverlapLayout([
      at('a', '08:00', '17:00'),
      at('b', '09:00', '12:00'),
      at('c', '09:45', '10:30'),
    ])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
    // offset 1 - (2/3)^2 = 5/9, span 4/9
    expectBox(result, 'c', 5 / 9, 4 / 9)
  })

  it('splits the indented group into columns when events start together inside a block', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('design', '10:30', '11:30'),
      at('code', '10:45', '11:45'),
    ])
    expectBox(result, 'work', 0, 1)
    // span 2/3 split in two columns of 1/3
    expectBox(result, 'design', 1 / 3, 1 / 3)
    expectBox(result, 'code', 2 / 3, 1 / 3)
  })

  it('reuses a group column that is free again instead of adding one', () => {
    // b and c share a's group (both start < 30 min after 09:00); c starts after a ends.
    const result = buildOverlapLayout([
      at('a', '09:00', '09:15'),
      at('b', '09:00', '10:00'),
      at('c', '09:20', '09:50'),
    ])
    expectBox(result, 'b', 0, 1 / 2)
    expectBox(result, 'a', 1 / 2, 1 / 2)
    expectBox(result, 'c', 1 / 2, 1 / 2)
  })

  it('measures group membership against the first start only, never chaining', () => {
    // b joins a (20 min); c is 20 min after b but 40 after a, so it starts its own group.
    const result = buildOverlapLayout([
      at('a', '09:00', '11:00'),
      at('b', '09:20', '11:00'),
      at('c', '09:40', '10:30'),
    ])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    expectBox(result, 'c', 1 / 3, 2 / 3)
  })

  it('puts longer events first on a tied start, so the shorter sits on top', () => {
    const result = buildOverlapLayout([at('short', '09:00', '09:30'), at('long', '09:00', '11:00')])
    expectBox(result, 'long', 0, 1 / 2)
    expectBox(result, 'short', 1 / 2, 1 / 2)
    expect(box(result, 'short').zIndex).toBeGreaterThan(box(result, 'long').zIndex)
  })

  it('z-orders by start time, later starts on top', () => {
    const result = buildOverlapLayout([
      at('water', '10:00', '10:05'),
      at('work', '08:30', '17:00'),
      at('sync', '13:30', '14:30'),
    ])
    expect(box(result, 'work').zIndex).toBe(1)
    expect(box(result, 'water').zIndex).toBe(2)
    expect(box(result, 'sync').zIndex).toBe(3)
  })

  it('keeps the input event objects', () => {
    const work = at('work', '08:30', '17:00')
    const [first] = buildOverlapLayout([work])
    expect(first?.event).toBe(work)
  })
})
