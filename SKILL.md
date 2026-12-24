---
name: whittle
description: "Whittle: several models design one screen as working pages, the person picks on a board from a computer or phone, and each round gets smaller until one design is left to build. Use for /whittle, whittle, a design board, or design options for a screen. Also when a task adds a whole new screen or redesigns one: run the auto command first, and start only when it prints on. Needs T3 Code."
---

# Whittle

Many designs, carved down to one. You are the thread: you prepare the screen, start the designers and run the rounds. The page only shows designs and sends the person's picks to you as a message.

Every command is `node "<this folder>/whittle.mjs" <command>`. Without a command it lists them all. Run `new` in the project, and everything else in the folder that `new` prints. Boards live in `<project>/.whittle/`, which git ignores.

## Start a board

1. **Save the models.** Call `orchestrator_capabilities` once per thread. Write every model that can design to a JSON file, and run `models <file>`. `name` is the family without its number, such as Opus. `options` is that provider's own effort setting at high. When it prints a missing design skill, offer to fetch it with the printed command, and wait for a yes before you run it.
2. **Read the project first.** Look at the spec, the plan, the existing screens and what the person already said. Then ask in one dialog only what is still open: what people mainly come to this screen for, what has to stay, computer or phone, how far to go. Two to four questions, each with a recommended answer. Skip the dialog when the project answers them all.
3. **Pick the job and run `new "<screen>" [words]`.** Pass the person's own words for size, models and design skills. Pass nothing they did not say: the job sets a size that fits. Tell them the lineup in one line.

| The person wants | `--job` | Usual rounds |
| --- | --- | --- |
| a tidier version of a screen that works | `cleanup` | 3, 1 |
| a new look or layout for a screen | `redesign` | 6, 3, 1 |
| a screen that does not exist yet | `new` | 12, 6, 3, 1 |
| a screen that follows an existing design system | `system` | 6, 3, 1 |

Use `--screens computer,phone` when the product runs on both. Add `--private` when nothing said about this screen may reach another project.

4. **Copy the real screen.** `open <address>`, then get to the screen with `eval`, and load real data. Run `capture --slot "<css>"` for the element under the app's header, with `--hide` for developer buttons. Open `kit/current.png` and check that it looks like the app. For a new screen, copy the closest one that exists. When there is no app yet, skip this and let the designers draw the whole window. Then `close`.
5. **Write what the designers read**, in the run folder:
   - `screen.md`: what people do here, most often first. What must stay. What this person has said about the screen. Also what the picture hides, word for word from the app's code: the entries of every menu, the fields of a details panel, the messages. Otherwise every designer searches for them.
   - `kit/data.js`: `window.ITEMS = [...]` with every real item, pictures as `../../kit/assets/...`. Give the items what the main actions show, such as which two clash. Shrink large pictures to about 600 pixels wide. For a new feature, use real items it would show. Set `"items": "ITEMS"` in `board.json`, which turns on the checks with 0, 1 and 100 items.
   - For a design system: see [Design systems](#design-systems).
6. **Run `serve`**, which starts the page and opens nothing. When `new` printed FIRST RUN, also run `show` and do what it prints, give the person the address, say that the board asks who should design, and end your turn. Their answer arrives as a message. Otherwise go on.

Done when a throwaway design in `r1/01`, with a `design.json`, prints every item from `kit/data.js` and `shoot r1 01` finds nothing wrong with the items or the pictures. Style and design system messages do not matter here. Empty the folder afterwards.

## Send the designers

1. Run `taste`, and read it.
2. Write `r1/angles.json`: one angle per design, two or three sentences each. An angle says what leads the screen or how a person acts on it. Color, spacing and card size alone are not angles. Swap any two that would give the same picture. Lean a few toward what this person keeps. "wild" ones ignore it.
   - What leads: one item large, what is active now, categories, recent, search, everything at once.
   - Shape: list with detail, wall, columns, shelves, piles that open, two sides, a map, one item per screen.
   - How it is used: switch on and off, drag, type, compare, page through.
3. Run `briefs r1`. For each line that says "start", call `delegate_task` with the printed target and task, and `role: "design"`. For each that says "send to thread", call `t3_thread_send`. Send them all in one step.
4. Save each child's thread id: `sent r1 <designer> <thread id>`. Later rounds go back to the same designers, who still know their work.
5. Run `show` and do what it prints, unless this board was opened before. It opens the board in T3's browser or the person's own, whichever they chose. Then reply with the board's address as a link and one line on what to do there. Designs appear while they are being made. On a phone the link opens with **Open on this device**. End your turn. T3 wakes you when a designer finishes.

A model that is out of usage or fails to start: `give <round> <designer> <another model>`, send the printed line, and tell the person.

## When a round is finished

1. Open every `shot.png`, and `shot-0.png` and `shot-100.png` when the screen has items. Send a design back once when it is broken, half empty, or a near copy of another. Fix small faults yourself.
2. In a round with one design, have a small, cheap model with fresh eyes compare it with `system.md` or, for the Whittle style, `whittle-style.md`. Fix what it finds. The check command measures colors, sizes and movement, and cannot judge wording or what leads the page.
3. Run `sheet <round>` and show the printed file with `html_render`, so the round can be seen in the thread too.
4. Reply with the address and the two or three you would start from and why. Link each one by adding `#r1/02` to the address, which opens round 1, design 02. The first time, add how it works: the link opens the first design, **Keep** or **Hide** brings the next, **All** and **Compare** show several, **More** has sliders, parts and words, and **Make 3 designs** starts the next round.

End your turn. The page sends a message when the person presses a button. Ask nothing while a board is open. Picks typed in the thread count the same: save them with `vote`, and treat the rest as notes.

When they write that something in a design is broken or should be a little different, do not wait for a round. Change it in that design's folder now, run `shoot`, and link the design. The open board shows it within seconds. A new round is for new ideas.

## Next round

The message holds everything they said and the exact command.

1. Save the lessons: see [Your taste](#your-taste).
2. Cancel designers that are still working on the old round.
3. Run the `next` command from the message. Write `angles.json` for the new round from their picks: each design is another combination of what they kept, or a clear step beyond it. Say which folders and parts it starts from. What they kept stays as it is, and an angle never reopens it. With one design left, the angle is the finished screen, plus the open questions it should build in as choices.
4. Follow [Send the designers](#send-the-designers) from step 3, with the new round's name.

## Build this

1. Save the lessons, then run the `finish` command from the message and `shoot final <design>`. The design is now in `final/`, with the sliders, choices and words they set.
2. Read `final/<design>/design.md` and its page. Build it in the real app with the project's own components, tokens and steps for a change. The mockup's code is a picture to match. With the Whittle style, also follow "When you build it" in `whittle-style.md`.
3. Open the real screen at each size the board has, next to `final/<design>/shot.png`. Fix every difference you cannot explain.
4. Reply with what you built and anything that differs from the design. Run `stop`.

## Stop here

Save the lessons, run the `finish` command from the message and `shoot final <design>`. Show the picture, link `final/<design>/design.md`, and run `stop`. Build nothing.

## Your taste

After every round, and whenever the person says something about a look, save one line per decision: `learn like "Buttons sit on the right of a row" "i do like the buttons on the right"`.

- The lesson is general enough for another screen. The second part is their own words, unchanged.
- The same taste again: give the lesson's number from `taste` instead of new text. Repeats make it stronger.
- They changed their mind: save the opposite under the same number. The newest one wins.
- Save only what they said, kept or hid on purpose. A design they hid without a word teaches nothing.

What they just said wins, then the design system, then their taste, then a design skill. `score` shows which models and design skills they pick. After every third board, tell them in two lines.

## Design systems

The person can point at anything: a tokens file, a component folder, Storybook, a DESIGN.md, a live site, a picture. Figma files are not read yet.

1. Start from `kit/found.json`, which holds the colors, fonts, corners and control sizes measured on the copied screen. Check it against the source they named. For a live site, `open` and `capture` it first.
2. Write `system.md`: the rules in words, which component to use for what, and what is never done.
3. Write `system.json`: `{"colors": [], "fonts": [], "radii": [], "controls": {"button": {"heights": [], "radii": []}}}`. Each key under `controls` is a CSS selector, and 999 stands for fully round. Leave out what the system does not fix.

Done when the copied screen itself breaks none of the rules, or you can name why it does.

## When something is off

- The page says the board stopped: run `serve` again. The picks are safe.
- They want boards in the other browser: `browser own` or `browser t3`, then `show`. The same switch is in the board's settings.
- You are a different thread than the one that started the board: `stop`, then `serve`. The page then talks to you.
- The person wants names hidden for a fair test: set `"blind": true` in `board.json`.
- The app needs a login: `open <address> --show` opens a visible window, and the person signs in there.
