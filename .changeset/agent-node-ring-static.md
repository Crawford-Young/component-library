---
'@crawfordyoung/ui': minor
---

`AgentNodeRing` takes `interactive={false}`, which renders the same node as a plain `<div>` instead of a `<button>`: no button role, no `aria-pressed`, not in the tab order, identical size and look at every size and state. The name, state, context and detail still read as its text. Button-only props (`onClick`, `disabled`, `tabIndex`) are rejected by the types on the static variant, and `ref` is typed per variant (`HTMLButtonElement` or `HTMLDivElement`). `selected` still draws the selection ring but is not announced on a static node. Use it for a node with nothing to open.
