---
'@crawfordyoung/ui': patch
---

Form controls are easier to see, and easier to tap.

- Field borders (now including the `DatePicker` and `DateRangePicker` buttons), unchecked checkboxes, radios and `ChoiceCard` options, and the off track of `Switch` are darker in light themes and lighter in dark ones, so they reach 3:1 against the page, a card and a hovered table row. The change is in the `--input` token; `--border` is unchanged, so cards and dividers look the same. An app that sets its own `--input` keeps its own colour.
- A checked `Checkbox`, an on `Switch` and a chosen `ChoiceCard` get an edge in the accent text colour, which reaches 3:1 where the green fill alone did not.
- The gap inside the focus ring is the page colour instead of white in dark and CarsickYak themes (`Checkbox`, `RadioGroupItem`, `Switch`, `Select`, `PaginationLink`, `ColorSwatchPicker`, `Badge`, `Accordion`, `ChatFab`, `HeroCard`).
- Text on a hovered primary `Button`, default `Badge` or `ActionConfirmCard` Send button, and on `Transcript` success, warning and error lines, reaches 4.5:1 in every theme.
- **If your app sets its own `--accent`, set the rest of the accent tokens too.** Components now also draw with `--accent-hover` (hovered primary `Button`, default `Badge` and `ActionConfirmCard` Send, which used a lighter `--accent` before) and `--accent-text` (the edge of a checked `Checkbox`, an on `Switch` and a chosen `ChoiceCard`). They are not derived from `--accent`, so any you leave out stay the default green. Set `--accent`, `--accent-foreground`, `--accent-hover`, `--accent-hover-foreground`, `--accent-text`, `--accent-subtle`, `--accent-subtle-foreground` and `--ring` together, in light and dark; the README has a full example.
- On touch screens `Checkbox` and `RadioGroupItem` answer to a 30 by 34px area: 7px past the box at each side, 4px above and 14px below. They are drawn at the same size and place, and a sticky header, footer or pinned column still covers them without a `z-index`.
  - Rows 24px or more apart in a flex or grid column (a `RadioGroup`) keep all their own taps; in a plain block or a list, a row's `<label>` can lose up to 4px at its top to the control above. Closer rows lose the difference at the bottom of each band, and under about 20px apart the lower row starts to take taps on the box above.
  - Links, fields and buttons at least 8px away keep their taps, except a block-level one straight below a control in a plain block parent: an `Input` 8px below a `Checkbox` loses the top 6px across the width of the area. Leave 14px there, or use a flex or grid column. Something placed before a control at a smaller gap than 8px loses the overlap.
  - A scroll container that fits tightly round a control needs 14px of padding below it and 7px at its end side, or it scrolls.
