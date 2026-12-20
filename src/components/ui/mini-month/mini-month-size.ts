/** `'touch'` is the 44px target size: every grid cell, weekday cell and month arrow. */
export type MiniMonthSize = 'default' | 'touch'

interface MiniMonthSizeClasses {
  /** Width of the whole picker. */
  readonly root: string
  /** Square cells and step buttons. */
  readonly step: string
  /** Select triggers in the header preset. */
  readonly trigger: string
}

/** Full literals, so Tailwind's content scan sees every class. */
export const MINI_MONTH_SIZE: Readonly<Record<MiniMonthSize, MiniMonthSizeClasses>> = {
  default: { root: 'w-64', step: 'size-8', trigger: 'h-8' },
  touch: { root: 'w-[308px]', step: 'size-11', trigger: 'h-11' },
}
