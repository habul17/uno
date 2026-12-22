The one row every list is made of: a ring or a dot, the name, and one thing on the right.

Use it for anything a person taps once: a habit, a task, a date, a choice in a popup. It is `row` high, with `gap` under it, and the whole row is the button.

- A **habit** gets its ring and its color: put `habit` on the `li` and set `--hc`, like `style="--hc:var(--habit-7)"`.
- Anything else gets a small `muted` dot, so every name still starts on the same line. Its text is `ink`.
- The right side holds one thing: a mark (`.end`) or a short value (`.value`), never both and never a third.
- Names wrap to two lines, then cut off. Never make the text smaller to fit.
- A tap does the row's one thing. Holding a row in This week, Musts or Don'ts opens that list.
- A row that was just added is faded, and can't be tapped, until it is saved.
