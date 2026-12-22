A small page in the middle of the screen, over the blurred one. Everything that is not Today or Habits is a popup.

Three parts, always the same:

1. **Title** on the left (`t-title`). Beside it, at most one thing: a count ("2 of 3"), the habit's days, or a +.
2. **What it is about.** It scrolls when it is long; the title and the way out stay.
3. **The way out**, at the bottom right: Done, or Cancel with the one thing to do after it (Save, Delete). Anything extra is quiet, on the left.

Rules:

- One popup shows at a time. One that leads to another gives way to it, and the blur stays put. Back goes one step.
- The phone's Back, Esc and Done all do the same thing.
- A tap outside closes it, except when you can type in it. A slip must never lose words.
- A form for something new has Cancel and Save. A list or an edit has only Done: each change saves by itself.
- A half-typed form is still there after Back. Cancel throws it away.
- It takes no taps for its first 0.3 seconds, or while the finger that opened it is still down. The page takes none for 0.3 seconds after it closes. A fast double tap must never press what just appeared. Keys always work.
- The page behind can't be pressed, tabbed to or scrolled, and the cursor goes back to what opened the popup.
- It is `popup` colored, one step lighter than `page`, with `radius-popup` corners and `shadow-popup`.
