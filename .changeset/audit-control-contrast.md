---
'@crawfordyoung/ui': patch
---

Form controls are easier to see, and easier to tap.

- Field borders (now including the `DatePicker` and `DateRangePicker` buttons), unchecked checkboxes, radios and `ChoiceCard` options, and the off track of `Switch` are darker in light themes and lighter in dark ones, so they reach 3:1 against the page, a card and a hovered table row. The change is in the `--input` token; `--border` is unchanged, so cards and dividers look the same. An app that sets its own `--input` keeps its own colour.
- A checked `Checkbox`, an on `Switch` and a chosen `ChoiceCard` get an edge in the accent text colour, which reaches 3:1 where the green fill alone did not.
- The gap inside the focus ring is the page colour instead of white in dark and CarsickYak themes (`Checkbox`, `RadioGroupItem`, `Switch`, `Select`, `PaginationLink`, `ColorSwatchPicker`, `Badge`, `Accordion`, `ChatFab`, `HeroCard`).
- Text on a hovered primary `Button`, default `Badge` or `ActionConfirmCard` Send button, and on `Transcript` success, warning and error lines, reaches 4.5:1 in every theme.
- On touch screens `Checkbox` and `RadioGroupItem` answer to a 44px area around them. They are drawn at the same size, and stacked rows do not take each other's taps.
