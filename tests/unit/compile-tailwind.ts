import { join } from 'node:path'
import tailwindPostcss from '@tailwindcss/postcss'
import postcss, { type AtRule, type Node, type Root, type Rule } from 'postcss'

/** Compiles a consumer stylesheet the way a Tailwind 4 app's PostCSS step does. */
export async function compileTailwind(css: string): Promise<Root> {
  const result = await postcss([tailwindPostcss({ base: join(__dirname, '../..') })]).process(css, {
    from: join(__dirname, 'consumer.css'),
  })
  return result.root
}

/** The innermost `@layer` block a node sits in, as written. */
export function enclosingLayer(node: Node): string | undefined {
  let parent = node.parent
  while (parent && parent.type !== 'root') {
    if (parent.type === 'atrule' && (parent as AtRule).name === 'layer') {
      return (parent as AtRule).params
    }
    parent = parent.parent
  }
  return undefined
}

/** Every rule whose selector, whitespace collapsed, equals `selector`. */
export function rulesFor(root: Root, selector: string): Rule[] {
  const found: Rule[] = []
  root.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, ' ') === selector) found.push(rule)
  })
  return found
}

/** The values of `prop` across every rule matching `selector`, in source order. */
export function declValues(root: Root, selector: string, prop: string): string[] {
  return rulesFor(root, selector).flatMap((rule) => {
    const values: string[] = []
    rule.walkDecls(prop, (decl) => {
      values.push(decl.value)
    })
    return values
  })
}

/** Cascade layer names in the order the stylesheet first declares them. */
export function layerOrder(root: Root): string[] {
  const order: string[] = []
  root.walkAtRules('layer', (rule) => {
    for (const name of rule.params.split(',').map((n) => n.trim())) {
      if (name && !order.includes(name)) order.push(name)
    }
  })
  return order
}
