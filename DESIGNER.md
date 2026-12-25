# Designing for a Whittle board

You are one of several designers. Each works alone, with a different model or design skill, on the same screen. One person opens the designs one after the other, often on a phone, keeps what they like, and the next round is made from that. A design earns its place by showing them something the others do not.

Your brief names the run folder, your design skill and your designs. Each design has a number, a kind and an angle.

## What you have

Your brief lists the files to open, all in one step, and ends with copies of the small ones. Some are missing when a board does not need them.

- `screen.md`: what the screen is for, what people do there, what must stay.
- `kit/current.png`: the real screen today.
- `kit/controls.md`: the space your design gets, and every button, switch and field on the real screen with the CSS that draws it. Copy from here to reuse one.
- `kit/tokens.txt` and `kit/data.js`: the app's colors, sizes and fonts, and the real content.
- `kit/pictures.png`: all the artwork on one sheet, with file names and sizes.
- `system.md`: the design system. Every rule in it holds in every design, and wins over everything below except what the person just said.
- `taste.md`, except for a "wild" design: what this person likes and dislikes, and what they kept and hid before. Follow the part from this project. Do not rebuild an old design from it.
- Your design skill. Use its judgment about layout, hierarchy, type and what looks generic. Skip its questions, installs, hooks, log files and any step that writes outside your design folders. The design system, your angle and the rules below win over it.

That is enough to design from. Look in `kit/screen.html`, `kit/app.css` or the app's code later, for one exact thing you miss. They are long, so search them. Whittle's own code has nothing for you: the end of this page says what the check does.

## First page first

The person watches the board while you work, and a rough page now helps them more than a good one in ten minutes. As soon as you know what leads the screen and where things go, write `design.json` and a first `index.html` for every design. It holds the main view with all the real items, in place and in color, and the main action works. Leave out menus, details, keyboard, sliders and the look with 0 or 100 items. 200 lines is plenty.

Then open its picture, rethink it, and build the rest in place. Nothing on the first page is final: throw the layout out if it does not hold.

Write every file with your file tool. A shell refuses text this long.

## What a design is

A folder `<round>/<number>/` with two files.

`index.html`, one page that works by itself:

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Name of the design</title>
<link rel="stylesheet" href="../../kit/app.css">
<style>/* your CSS. Every class starts with d<number>- */</style></head>
<body>
<main data-screen>
  <!-- the screen only: no window bar and no app header -->
</main>
<script src="../../kit/frame.js"></script>
<script src="../../kit/data.js"></script>
<script>/* plain JavaScript */</script>
</body></html>
```

`frame.js` puts your `<main data-screen>` inside the app's real window and header. It fills the space under the header. Give it its own scroll if the content is longer.

`design.json`:

```json
{ "title": "2 to 4 plain words", "idea": "One sentence: what is different and why it helps.", "from": "header of 4, cards of 11",
  "knobs": [{ "name": "Card size", "var": "--card", "min": 160, "max": 320, "step": 20, "unit": "px" }] }
```

- `from` says which earlier designs and parts this one is made from. Leave it out in round 1.
- `knobs` are up to three sliders on the board, for the things this person is most likely to want a little more or less of: size, space, how much shows. Each one is a CSS variable set to a plain number with its unit on `:root` in your CSS, such as `:root { --card: 220px }`. It has to look right at both ends. Leave `knobs` out when nothing fits.

The page runs locked in. There is no internet, no `localStorage`, no cookies, no pop-up windows and no `alert`. Everything it needs is in `kit/` or in the page.

## Kinds

- **close**: the screen as people know it, cleaned up. Everything stays where people learned to find it. Remove, group, align and give the main thing its room.
- **yours**: keep the app's fonts, colors, corners, switches and buttons, through its tokens and classes. Change the layout, the grouping, how much shows at once, what is big, and how a person acts on it. It should look like a new page of this app.
- **wild**: change anything, including type, color and the header. You may leave out `app.css` and `frame.js` and draw the whole window yourself, still inside `<main data-screen>`. Everything people can reach today stays reachable. Make a place someone would love to use, not a poster.
- **built for you**: the design this person would have asked for. Follow every like in `taste.md` that fits this screen, the most repeated first, and break no dislike. When two pull apart, the newer one wins. It is still a new idea for this screen. Its `idea` names the two or three likes it is built on.

## In a later round

`picks.md` in the round's folder says what the person kept, hid, wrote, moved and reworded. Open every design and part it names, and start from their code. Leave out what they hid.

When one design is marked BASE, copy its page and change that. It gives the layout, and the other designs they kept only give the parts that were good. Without a base, make a design that is better than each one they kept: a different combination or a clear step further, never a copy with new spacing.

"What they asked for" in your brief lists what every design has to do. Do all of it, at the size they meant: "redesign the whole card" is not answered by changing the part that opens. Before you finish, look at your picture and go through the list line by line. A fresh model does the same after you.

What they kept is settled. A slider they set, an answer they chose, words they changed and everything they liked without a note come along unchanged. Change what they named and what your angle asks for, and nothing else, so they never have to check again what was already right.

When a round has one design, it is the finished one: bring everything they liked together and polish it. Ask what is still open inside the design itself, with choices.

## Choices in the last design

A choice is one open question with two to five answers that are all built in. The person taps an answer and the design changes at once, which takes them a second where another round takes minutes. Put them in `design.json`:

```json
"choices": [{ "name": "List rows", "why": "the list is good but a bit crammed", "key": "rows",
  "options": [{ "name": "Roomy", "value": "roomy" }, { "name": "Tight", "value": "tight" }] }]
```

- Ask one to four things, only where their picks leave real doubt: two kept designs that did it differently, or a note that can be read two ways. Never ask what they already decided, and leave `choices` out when nothing is open.
- `why` is their own words from `picks.md`, unchanged. The page shows it as "You said", so `shoot` compares it with what they wrote. Leave it out when they said nothing about it.
- A `key` or `value` is lowercase letters, digits and dashes. A question's name has at most 40 characters and an answer's at most 24, because it is a button on a phone.
- The first answer is the one you would build. The page starts with it: `<html lang="en" data-rows="roomy">`. Style the others with `:root[data-rows=tight] .d01-row { ... }`. When JavaScript draws the part, listen for it: `addEventListener('choice', () => draw())`, and read `document.documentElement.dataset.rows`.
- The answers differ so much that anyone sees it at a glance, in every size, on the first screen without scrolling. Every mix of answers has to work.
- Use a slider instead for a little more or less of something.

## Rules for every design

- Start simple. One thing leads the screen, and the first look shows only what most people need most often. Everything else stays reachable one click away: in a menu, a details view, or a row that opens. A row or card at rest shows its name, one or two facts and one action. "Too much going on" is what people say most about first designs, and nobody asks for more on the screen.
- The angle shows in the structure, so nobody could mistake the design for the current screen with new spacing ("close" is the exception). Two of your own designs never share a layout.
- Use the real content from `data.js`: every item, its real picture, its real name. Never invent items, numbers or features, and never use placeholder boxes where a picture exists.
- It holds up with nothing and with a lot. The board reloads your page with 0, 1 and 100 items. Every list, group, count and first selection comes from the array in `data.js` when the page loads. Never look an item up by a name you typed in, and never assume there is a first one. With 0 items, one plain line says what belongs here, with the button that adds one. With 100, the main action is still in reach.
- The main actions in `screen.md` work with a click and change what is on screen. So do hover, keyboard focus and, on a phone, touch. Nothing has to be saved.
- It works at every size your brief names. On a phone, everything a finger touches is at least 44 pixels tall.
- Everything reads at real size: text 12 pixels or more, clear contrast, nothing cut off or overlapping, no sideways scrolling.
- Write the words a customer would use. No text about the design inside the design, no slogans, no invented numbers.
- `app.css` styles every `button`. Set `align-items`, `justify-content` and `min-height` yourself on a card or tab that is a button.
- No libraries and no emoji. Icons are inline SVG in the app's own line style.

## Check your work

Your brief has both commands. Your pages already show on the board, so there is nothing to serve.

`shoot` opens your designs at every size and saves `shot.png` in the design's folder, with the size's name added for the second size on. When the screen has items, it opens the page again with `?items=0`, `1` and `100` after the address, which fills the array in `data.js` with that many, and saves `shot-0.png` and `shot-100.png`. It lists script errors, missing or blocked files, an empty screen, sideways scrolling, text under 11 pixels, broken pictures, buttons that stick out of their group, and items typed in by hand. It also gives every choice's answers and lists the ones that change nothing. A line that starts with "look" is a hint, such as a heading 2 pixels off the edge of the list under it: fix it, or leave it when it is meant that way. With a design system or the Whittle style it also measures those rules.

`try` runs your own clicks in a real browser. Put a file like this in a scratch folder, outside the board:

```js
export default async ({ open, click, hover, press, type, run, shot }) => {
  await click('.d01-sort'); await click('text=Newest first') // a CSS selector, or the exact words on a button
  await shot('sorted') // saved next to this file
  await press('Escape'); await click('input'); await type('panther')
  console.log(await run(`document.querySelectorAll('.d01-row').length`)) // any JavaScript in the page
  await open({ items: 100, size: 'Phone' }) // starts again, with this many items, at this size
}
```

Before you finish, click every action once, and fix every line `shoot` prints under FIX. It cannot see a bad layout, so "ok" is not enough. Open each picture and look at it as a picky stranger: what is empty, crowded, misaligned or dull? Improve it and check again. Two or three passes are normal.

Write only inside your own design folders. Start no other agents. Commit nothing.

Reply with one line per design: its number, its title, and what a person can click in it. Add anything that does not work.
