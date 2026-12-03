---
'@crawfordyoung/ui': minor
---

Add the `--accent-text` (`text-accent-text`) WCAG AA accent text token and fix token and component contrast across the default and CarsickYak themes:

- **New token `--accent-text` / `text-accent-text` (#230):** `4 120 87` (emerald-700, >=4.99:1 on light surfaces) in light mode and `16 185 129` (matching `--accent`, >=5.87:1 on dark surfaces) in dark mode. Consumers (`InstrumentTuner`, `portfolio-website`) can drop local `emerald-700` contrast overrides.
- **Default theme WCAG AA / 1.4.11 fixes:** dark `--destructive-text` raised to `248 113 113` (red-400, >=6.0:1 on dark surfaces and `/10` tints), `--info-foreground` set to `0 0 0` (7.58:1 on `--info` in both modes), and light `--ring` darkened to `5 150 105` (emerald-600, >=3.43:1 on light surfaces).
- **CarsickYak theme contrast (#224):** darkened light `--muted-foreground` (`78 88 82`, 4.89:1 on `--surface-raised`) and lightened dark `--muted-foreground` (`196 189 174`, 5.12:1 on pine `--surface-raised`); added light and dark `--accent-text`, `--*-text` feedback tokens, and tuned `--chart-1`/`--chart-3`/`--chart-5` (>=3.0:1 on `--muted`), with every base override redeclared in `.theme-carsickyak.dark`. `carsickyak-site` can drop local contrast overrides.
- **`Alert` (#231), `FormMessage`, and `ListRow` (#201):** toned `Alert` variants now lift any nested `<p>` (`AlertDescription`) to `foreground` and scope links / link buttons to their tone-text colour (consumers such as `InstrumentTuner` can drop local `zinc-600` body and `red-700` link overrides); `FormMessage` switches from `text-destructive` to `text-destructive-text`; `ListRow` drops the obsolete `#200` hover/current meta lift workaround now that `--muted-foreground` clears AA on `--surface-raised`.
