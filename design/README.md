Uno is a habit app for one person with a very short attention for screens. It has two pages, Today and Habits. Everything else is a popup over the blurred page. **The Habits page is the reference:** when something is unclear, make it look and work like a row on that page.

## Principles

1. **Less is better.** Cut a word, a line or a button before spacing it out. If a person can do without it, it goes.
2. **Everything in its one place.** One left edge, one row, one way out, one place for messages. People learn it once.
3. **One tap for the daily thing.** Ticking is one tap from opening the app. Rare things (settings, dates, editing) are one step further away.
4. **No guilt.** A missed day is a quiet ✕, never red. Stopping halfway never loses anything.
5. **The app answers at once.** A tap shows right away and saves behind it. Nothing has to be waited for, and nothing moves under a finger.

## Words

- Say the thing itself, not how to use it. No helper text, no subtitles, no tips.
- Sentence case. Headings are one or two words: "This week", "Coming up", "Musts", "Don'ts".
- Buttons are one word if they can be: Save, Done, Cancel, Add, Edit, Delete, Skip.
- The way out has two names. **Done**: everything is saved. **Cancel**: what you started is dropped. An offer is turned down with **No**.
- A message is one short sentence about what happened, then what to do: "Didn't save. Try again." "Do wake up first."
- A placeholder is an example: "Like wake up".
- Numbers over words: "2 of 3", "in 3 days".
- Emoji only in a celebration: "🎉 All 3 musts done".

## Color

- One flat surface: `page`. Only popups are lighter (`popup`), and only popups and messages have a shadow. No cards, no gradients, no lines.
- Color belongs to habits. The person picks one of 20 (`habit-0` to `habit-19`), and it colors that habit's name, ring, ✓ and −, and the chips and numbers in its popup. Set it once on the row or popup: `style="--hc:var(--habit-7)"`. Everything inside reads `var(--hc)`.
- Anything that isn't a habit is `ink`. Headings, labels, dates and values are `muted`. Icons that should stay quiet are `lock`.
- `faint` is for what isn't done: the ✕, a missed day in the calendar, and the empty part of a ring. It is quieter than 3:1 on purpose, so never put text in it.
- `danger` is the word Delete. It is never a fill and never means a missed day.
- Dark and light are the same design with other values. A new color needs both, at 4.5:1 for text on `page` and on `popup`.

## Type

- The phone's own font, in 7 styles. Hierarchy comes from `ink` against `muted` and from space, more than from size.
- `t-title`: a page's or popup's title. `t-heading`: a part's heading, and buttons. `t-body`: every name, value and label. `t-field`: what you type.
- `t-small` goes under a number and beside a streak, `t-count` inside a circle or a streak and for "1/3", and `t-tiny` over the days and the calendar only.
- Names wrap to two lines and then cut off. Never shrink text to make it fit.

## Space and shape

- **One left edge:** titles, headings, rings, dots and labels all start at `edge`, on pages and in popups.
- **One row:** anything in a list is `row` high with `gap` between. The ring or dot is 15px wide with `lead` after it, so every name starts on the same line. What's on the right is centered in the last 48px.
- `part` separates two parts of a page. Space does it, never a line.
- Anything you tap is at least `row` high, even when what you see is smaller. Only the 20 colors are a little lower, so all of them show at once.
- `radius-popup` for popups, `radius-control` for boxes and the main button, `radius-full` for chips, rings and dots.
- The app is one column, 560px at most, in the middle of a bigger screen.

## Popups

Everything that isn't a page is a popup: in the middle, over the blurred page (`scrim`). Title, content, way out at the bottom right. One at a time, and Back is one step. See Popup for the rules.

## Motion

- Only what changed moves, for a quarter of a second at most. A page opens still.
- A ✓ pops in. A row slides in and out. A popup grows from 96%. A page slides 24px from its side.
- Three moments get confetti, once a day each: all musts done, all habits done, and a streak that reached 7 days or a new 30.
- Confetti is in the habit's own color. A plain, grey or brown habit gets four bright ones, since dark specks look like dirt.
- With "Remove animations" on, nothing moves and there is no confetti.

## Icons

- Two kinds. **Marks** (✓ − ✕ ·) are 15px shapes cut out of a color, with 2.5 strokes and round ends. **Icons** (+, gear, bin, arrow, lock) are one 2px line with round ends, in the color of the text around them.
- 24px for + and the gear, 16px for the bin, the arrow and the lock.
- An icon button always has an `aria-label`. No icon where a word is as short.
- The logo is the ring, whole, on `page`: `assets/Logos/uno-icon.svg`.

## Building with it

- Load `tokens.css`, then `components/bundle.css`. Set the theme on the page: `<html data-theme="dark">` or `light`.
- Use the classes as the previews do. Text sizes are the `t-…` classes in the markup; everything else comes from the component's class.
- Never write a color, a size or a space by hand. If a token is missing, the design is probably off.
