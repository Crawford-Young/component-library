/** For every element framer starts hidden. Server markup carries that hidden state inline, before
 *  the reader's preference is known: under reduced motion, and where scripts never run, the
 *  content has to show without framer's help. */
export const STATIC_REVEAL =
  'motion-reduce:opacity-100! motion-reduce:transform-none! [@media(scripting:none)]:opacity-100! [@media(scripting:none)]:transform-none!'
