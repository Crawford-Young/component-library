/**
 * Coarse (touch) pointers get a 44px minimum target (#248, #649). Fine pointers keep the control's
 * own size, so nothing grows with a mouse.
 */
export const COARSE_TARGET = '[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11'
