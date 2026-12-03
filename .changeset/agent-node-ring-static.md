---
'@crawfordyoung/ui': minor
---

`AgentNodeRing` takes `interactive={false}`, which renders the same node as a plain `<div>` instead of a `<button>`: `role="group"` instead of a button, no `aria-pressed`, not in the tab order, identical size and look at every size and state. The name, state, context and detail still read as its text. Click and focus props (`onClick`, `tabIndex`, `disabled`) are rejected by the types on the static variant, and with a literal `interactive` the `ref` is typed per variant (`HTMLButtonElement` or `HTMLDivElement`). A runtime `interactive={flag}` compiles with the props both variants accept and a ref of either element type. `selected` draws the ring and adds "selected" as text on a static node. `ComponentProps` / `ComponentRef` of `AgentNodeRing` resolve to the button variant. Use it for a node with nothing to open.
