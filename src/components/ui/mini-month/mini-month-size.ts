/** `'touch'` is the 44px target size: every grid cell, weekday cell and month arrow. */
export type MiniMonthSize = 'default' | 'touch'

interface MiniMonthSizeClasses {
  /** Width of the whole picker. */
  readonly root: string
  /** Square cells and step buttons. */
  readonly step: string
  /** Select triggers in the header preset: height. */
  readonly trigger: string
  /** Select trigger horizontal padding. */
  readonly pad: string
  /** Year select trigger width; the month select takes the rest, so every month name fits. */
  readonly yearWidth: string
}

/** Full literals, so Tailwind's content scan sees every class. */
export const MINI_MONTH_SIZE: Readonly<Record<MiniMonthSize, MiniMonthSizeClasses>> = {
  default: { root: 'w-64', step: 'size-8', trigger: 'h-8', pad: 'px-1.5', yearWidth: 'w-[4.5rem]' },
  touch: {
    root: 'w-[308px]',
    step: 'size-11',
    trigger: 'h-11',
    pad: 'px-2',
    yearWidth: 'w-[5.5rem]',
  },
}
