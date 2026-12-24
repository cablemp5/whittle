# Whittle style

Calm, polished, and made by one hand. Calm comes from showing fewer things, each at full strength.

Apply every rule. Three things win over this file, in this order: what the person just asked for, the project's design system, and the person's saved taste. A name in brackets is the UX law behind the rule. When a law and a rule pull apart, follow the rule.

## Text

1. Keep only the text someone needs in order to act. Delete the rest, sublabels first.
2. Use the customer's words, with one term for each thing on every screen. Keep code names and technical terms out.
3. Put helpful extra explanation in a tooltip, which opens with a tap on touch screens. Anything a person must know or do before acting stays on the page. People start without reading, so nothing depends on a tour or a manual. (Paradox of the Active User)
4. Show each fact once per page.
5. Give an input one label. The only line that may appear under it is an error.
6. Write plain, literal copy that says what a thing is or does for the person. No slogans, cute headings, sales talk or "X, not Y" phrasing.
7. Name the exact action on a button: "Create project" instead of "Submit". An icon can sit before the words and never replaces them.
8. No all caps, small labels above headings, or padded numbers such as "01".
9. Separate facts with a layout that fits them. Never join words with separator characters, such as "word · word" or "a | b".

## Less UI

10. Be as minimal as the job allows. Every line, divider and section earns its place. Remove it before you shrink or fade it. (Occam's Razor, Cognitive Load, Law of Prägnanz)
11. Show the one main choice, with the recommended option already picked. Fold extras under Advanced, with good defaults already on. (Hick's Law, Choice Overload)
12. Something that is fine takes one line. It gets more room when it needs the person.
13. Show data people can act on. Delete other counts, timestamps, KPI tiles and share bars.
14. Separate with space first. Use the fewest borders possible, never one bordered box inside another, and never a colored left border as an accent. (Law of Common Region)
15. Use a badge only for an exception the person must notice, never for the default case or plain metadata. (Von Restorff Effect)
16. Use color only for meaning. One accent color marks on, focus and the main action.
17. Keep surfaces flat and still. No glows, gradients, pulsing dots or fake screenshots. Motion happens once and has a cause.
18. Use an icon only where it helps, and pick one that matches the meaning. No sparkles icon, and no icon tile on every row.
19. Hide a section that does not apply. Show an empty state with a button only when the person can add what is missing.

## Layout

20. Give each view one dominant element: the thing most people came for. This strong visual anchor keeps a simple page from being bland. (Pareto Principle, Selective Attention)
21. Put related items close together, with larger gaps between groups. Break a long form or list into small named groups. (Law of Proximity, Chunking, Miller's Law)
22. Put each control next to the thing it changes, on the right when it is in a row. Align items exactly, and give sibling controls the same size.
23. Keep the main content above the fold on a 14-inch laptop, checked at 1280 by 720. Check narrow widths too.
24. Use the project's shared page container. Use its full width before wrapping or truncating, with no extra max width on text. A name that still does not fit ends in an ellipsis on one line.
25. Reserve space for loading, hover and selected states, so nothing shifts. Font weight stays the same when something is selected.
26. Make pictures and faces large, in an even grid. Picking one changes its tint and never its size.
27. Make a name stand out from any line under it: a step bigger and brighter.

## Behavior

28. Make the full row clickable, with a cue that shows before hover. A button or switch inside the row keeps its own click. Targets are at least 44 pixels on touch and about 30 with a mouse. (Fitts's Law)
29. Answer every action within 400 ms, with the result or a sign that it is working. Anything longer shows one honest progress measure that never steps back. When it ends, say what changed and what to do next, if anything. (Doherty Threshold, Goal-Gradient Effect, Zeigarnik Effect, Peak-End Rule)
30. Do the work for the person. Fill in, detect and remember what you can, and show what they chose earlier wherever they need it again. Accept messy input. When something cannot be used, say what to change and keep what they typed. (Tesler's Law, Postel's Law, Parkinson's Law, Working Memory)
31. Show a summary first, and cap long lists with "Show more".
32. Use one filled primary button per view.
33. Open one modal at a time. When it needs another step, use a page, a panel, or a step inside the same modal.

## Consistency

34. Before you draw anything, find the closest existing part and start from it. The same kind of row, button, count or text looks the same everywhere. When nothing in the project fits, work the way people know from other apps. In a redesign, keep things where people learned to find them. (Law of Similarity, Jakob's Law, Mental Model)
35. Show logos instead of words whenever possible for brands, dependencies and integrations. Keep the name in the tooltip and for screen readers.
36. Use monospace only for literal machine text: code, commands and IDs. Buttons and badges may keep it when the project's own theme already uses it. Dropdown and menu options use the body font.

## When the project has no look of its own

Use neutral surfaces, no shadow on flat parts, corners up to 12 pixels, one plain font in three weights, and spacing in steps of 4. Add a thin border only where space cannot separate two things.

## When you build it

A mockup cannot show these, so they apply once the design becomes real code.

- Use one skeleton that matches the final layout, and keep it until the content is ready. No second skeleton, and no flash of the empty state.
- On the web, keep tabs and filters in the URL, so a view can be shared and survives a refresh.
- Reuse the project's components. When a shared part changes, change it on every sibling page, and list the pages you reached.

## Check before you finish

Good looks hide problems (Aesthetic-Usability Effect), so go through all four.

1. Count the lines of text, dividers, bold words, icons and badges against the closest existing screen. More of any one needs a reason you can name.
2. Look at every state at every size the design needs: with nothing, with many items, and with very long names.
3. Do the main action with a mouse and with the keyboard. On a phone design, do it by touch.
4. In your reply, name the part you started from and the law behind your biggest choice. Keep both out of the design itself.

The design is done when all four are finished and every rule that applies holds.

Law names follow [Laws of UX](https://lawsofux.com) by Jon Yablonski.
