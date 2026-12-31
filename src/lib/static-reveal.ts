/** For every element framer starts hidden. Server markup carries that hidden state inline, before
 *  the reader's preference is known: under reduced motion, and where scripts never run, the
 *  content has to show without framer's help, and so does a printout of what was never scrolled
 *  to. The `!` leads, which Tailwind 3 and 4 both read. */
export const STATIC_REVEAL =
  'motion-reduce:!opacity-100 motion-reduce:!transform-none [@media(scripting:none)]:!opacity-100 [@media(scripting:none)]:!transform-none print:!opacity-100 print:!transform-none'
