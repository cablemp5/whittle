# Whittle

Several models design the same screen. You keep what you like, and each round gets smaller until one design is left. Then T3 Code builds it in your app.

![A Whittle board with six designs for a music app. Two are kept, one is hidden, and a button makes the next three.](assets/board.png)

Whittle is a skill for [T3 Code](https://github.com/pingdotgg/t3code). Every design is a working page with your real content, and you go through them on your computer or your phone.

## Install

You need T3 Code with at least one model set up, Node 22 or newer, and Chrome, Edge or Chromium.

```
git clone https://github.com/cablemp5/whittle "$HOME/.claude/skills/whittle"
```

For Codex and most other agents, use `$HOME/.agents/skills/whittle`. Then start a new thread.

Whittle is tested on Windows. It is written for Mac and Linux too, but nobody has tried it there yet.

## Design skills

Whittle is meant to be used with these three design skills. The designs take turns between them, and some use no skill at all, so you see different kinds of ideas.

- [Claude design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design) by Anthropic
- [taste](https://github.com/Leonxlnx/taste-skill/tree/main/skills/taste-skill) by Leonxlnx
- [impeccable](https://github.com/pbakaus/impeccable/tree/main/.claude/skills/impeccable) by pbakaus

You do not have to install them first. When one is missing, Whittle offers to fetch it from the page linked here.

[Hallmark](https://github.com/Nutlope/hallmark/tree/main/skills/hallmark) by Nutlope and Whittle's own plain style are also in the list, switched off. To choose your own mix or add another skill, turn off **Go for me** in the board's **Settings**.

## Use

Type this in a T3 thread:

```
/whittle settings page
```

1. The first board asks which models and design skills to use.
2. Press **Keep** or **Hide** on each design, and add a note when you want something changed. For a small change, press **Fix this one**, and only that design is changed.
3. Press **Make 3 designs**. If you kept more than one, pick the base. The next designs start from it and borrow from the others.
4. Answer the last design's open questions. It changes as you pick.
5. Press **Build this** to build it in your app, or **Stop here** to only save it.

The board shows what is happening, both while designs are made and while your pick is built.

![A Whittle board while round 2 is made. One of three designs is ready, one is a first draft, and one is waiting.](assets/progress.png)

- When a round comes from your notes, another model checks each design against them. **More** on a design lists what you asked for and what it misses.
- When your pick is built, the board shows the design and the real screen side by side.
- To use a phone, open the board's link from the thread on it. A board keeps its address, so the link still works after a restart.

You can say more in the first message:

| Add | To get |
| --- | --- |
| `light`, `regular` or `full` | Fewer or more designs |
| `20 10 6 3 1` | Your own rounds |
| `opus astra` | Only those models |
| `taste impeccable` | Only those design skills |
| `follow the design system in src/ui` | Designs that keep to your rules |

**Settings** on the board picks whether it opens in T3's browser or your own.

## Privacy

The designers get a copy of your screen, so it goes to the companies behind the models you choose. Your settings and saved taste stay in `~/.whittle` on your computer. The designs run without internet access.

## License

MIT. See [third-party notices](THIRD-PARTY.md).
