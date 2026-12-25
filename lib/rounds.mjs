// One board on disk: its rounds, who designs what, and what the person said about each design.
//   board.json   what the board is about      rounds.json  who designs what      picks.json  what the person said
//   kit/         the real screen              r1/01/       one design            final/01/   the chosen one
//   sent.json    what the page told the thread                                   build.json  how far the build is
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { HERE, favorite, json, lineup, remember, save, slash, soft, tasteText, write } from './store.mjs'

export const SIZES = { light: [3, 1], regular: [6, 3, 1], full: [12, 6, 3, 1] }
const JOBS = {
  cleanup: { size: 'light', near: 'close', what: 'Clean up a screen that exists. Keep how it works.' },
  redesign: { size: 'regular', near: 'mixed', what: 'Redesign a screen that exists.' },
  new: { size: 'full', near: 'mixed', what: 'Design a new screen from scratch.' },
  system: { size: 'regular', near: 'yours', what: 'Design inside an existing design system. Its rules in system.md are never broken.' },
}
const SCREENS = { computer: { name: 'Computer', w: 1280, h: 800 }, phone: { name: 'Phone', w: 390, h: 844, touch: true } }
const id2 = n => String(n).padStart(2, '0')

export class Board {
  constructor(dir) { this.dir = resolve(dir); if (!existsSync(join(this.dir, 'board.json'))) throw new Error(`${this.dir} is not a board. Run this from the folder that "new" printed`) }
  at(...p) { return join(this.dir, ...p) }
  get about() { return json(this.at('board.json'), {}) }
  get here() { const a = this.about; return { dir: this.dir, run: basename(this.dir), title: a.title, project: a.project, private: a.private } }
  get plan() { return json(this.at('rounds.json'), { sizes: [], rounds: {} }) }
  get picks() { return json(this.at('picks.json'), {}) }
  get sent() { return json(this.at('sent.json'), {}) }
  get rounds() { return Object.keys(this.plan.rounds) }
  round(r) { const it = this.plan.rounds[r]; if (!it) throw new Error(`there is no round ${r}. This board has ${this.rounds.join(' ')}`); return it }

  // every planned design, finished or not
  designs(r) {
    const { designs, designers } = this.round(r), sizes = this.about.sizes ?? [], last = Object.keys(designs).length === 1, sent = this.sent, angles = soft(this.at(r, 'angles.json'), {}), asks = this.asks(r), met = soft(this.at(r, 'met.json'), {}), looked = time(this.at(r, 'met.json'))
    return Object.entries(designs).map(([id, d]) => {
      const dir = this.at(r, id), page = join(dir, 'index.html'), shots = sizes.map((s, i) => join(dir, `shot${i ? '-' + s.name.toLowerCase() : ''}.png`)), maker = designers.find(m => m.ids.includes(id))
      let info = {}, check
      try { info = json(join(dir, 'design.json'), {}) ?? {} } catch { info = { idea: 'design.json is broken' } }
      try { check = json(join(dir, 'check.json')) } catch {}
      const made = time(page), fix = sent[`${r}/${id}`], checked = made && check?.v === made ? Date.parse(check.at) : 0, seen = looked > made && Array.isArray(met?.[id]) ? met[id] : []
      return { id, kind: d.kind, built: !!d.built, title: line(info.title, 80), idea: line(info.idea, 600), from: line(info.from, 300), ai: maker?.ai ?? '', skill: maker?.skill ?? '', maker: maker ? `${maker.ai}, ${maker.skill}` : '',
        knobs: knobs(info.knobs), choices: last ? choices(info.choices) : [], asks: last ? info.choices : undefined, state: !made ? 'waiting' : checked && !check.problems.length ? 'ready' : 'draft', made, checked, problems: checked ? check.problems.length : 0, angle: line(angles?.[id], 240),
        wants: asks.map((ask, i) => ({ ask, met: seen[i] === true ? true : seen[i] === false || typeof seen[i] === 'string' ? false : null, why: typeof seen[i] === 'string' ? line(seen[i], 200) : '' })),
        fix: !fix ? '' : Date.parse(check?.fixed) > Date.parse(fix.at) ? 'done' : Date.now() - Date.parse(fix.at) > 15 * 6e4 ? 'late' : 'now',
        shot: made && shots.every(existsSync) ? Math.max(...shots.map(f => statSync(f).mtimeMs)) : 0 } // they are taken one by one, and a page that asks too early keeps a broken picture
    })
  }

  // --- what the person said, as text for the thread ---------------------------------------------------------------------
  // or only what is about one design, without the judging
  said(r, only) {
    const p = this.picks[r] ?? {}, all = this.designs(r), sent = this.sent, about = x => !only || x === only, name = id => { const d = all.find(d => d.id === id); return `${id} "${d?.title || 'Untitled'}" (${d?.maker ?? '?'})` }, out = []
    const by = v => only ? [] : Object.entries(p.vote ?? {}).filter(([, x]) => x === v).map(([id]) => id), quote = t => JSON.stringify(String(t).slice(0, 300))
    const base = by('yes').length > 1 && by('yes').includes(p.base) && p.base, fixed = (id, note) => all.find(d => d.id === id)?.fix === 'done' && sent[`${r}/${id}`].note === note.trim() ? ' (already changed in the design)' : ''
    if (p.note?.trim() && !only) out.push(`NOTE on the round: ${p.note.trim()}`)
    for (const id of by('yes')) out.push(`KEPT ${name(id)}${!base ? '' : id === base ? '. This is the BASE: every new design starts from it' : '. Borrow from it, the base stays the base'}`)
    for (const x of (p.parts ?? []).filter(x => about(x.id))) out.push(`PART of ${name(x.id)}: ${quote(x.label)}${x.note?.trim() ? '. Note: ' + x.note.trim() : ''}\n     in ${r}/${x.id}/index.html at ${x.selector}`)
    for (const [id, note] of Object.entries(p.notes ?? {})) if (note.trim() && about(id)) out.push(`NOTE on ${name(id)}: ${note.trim()}${fixed(id, note)}`)
    for (const [id, set] of Object.entries(p.knobs ?? {})) if (about(id)) for (const [v, value] of Object.entries(set)) { const k = all.find(d => d.id === id)?.knobs.find(k => k.var === v); out.push(`SLIDER on ${name(id)}: ${k?.name ?? v} set to ${value}${k?.unit ?? ''} (${v})`) }
    for (const [id, set] of Object.entries(p.choices ?? {})) if (about(id)) for (const c of all.find(d => d.id === id)?.choices ?? []) { const o = c.options.find(o => o.value === set[c.key]); if (o) out.push(`CHOSE on ${name(id)}: ${c.name} is ${o.name} (data-${c.key}="${o.value}")`) }
    for (const [id, list] of Object.entries(p.words ?? {})) if (about(id)) for (const w of list) out.push(`WORDS on ${name(id)}: ${quote(w.from)} now says ${quote(w.to)}\n     in ${r}/${id}/index.html at ${w.selector}`)
    if (by('no').length) out.push(`HID ${by('no').map(name).join(', ')}`)
    return out.join('\n')
  }
  saidText() { return this.rounds.map(r => [r, this.said(r)]).filter(([, t]) => t).map(([r, t]) => `Round ${r.slice(1)}\n${t}`).join('\n\n') || 'nothing picked yet' }
  // since when a fresh model compares the round, or 0 when none does
  checking(r) { const at = time(this.at(r, 'review.md')); return at > time(this.at(r, 'met.json')) ? at : 0 }
  // what every design of a round has to do, as the thread wrote it down from the notes
  asks(r) { const l = soft(this.at(r, 'asks.json'), []); return (Array.isArray(l) ? l : []).map(x => line(x, 200)).filter(Boolean).slice(0, 12) }
  // the size the next round gets when nobody says otherwise
  nextSize() { return this.plan.sizes[this.rounds.length] ?? 1 }

  // What this board adds to the history. Makers count in round 1 only, because later rounds go to makers that already won.
  // The one built for them is counted apart for the same reason.
  remember() {
    const { title, project, private: secret } = this.about, picks = this.picks, p = picks.r1 ?? {}, makers = {}, said = []
    const picked = id => p.vote?.[id] === 'yes' || !!p.parts?.some(x => x.id === id)
    let built
    if (Object.keys(p.vote ?? {}).length || p.parts?.length) for (const d of this.designs('r1').filter(d => d.made && d.maker)) {
      if (d.built) { built = { shown: 1, picked: Number(picked(d.id)) }; continue }
      const m = makers[d.maker] ??= { shown: 0, picked: 0 }; m.shown++; if (picked(d.id)) m.picked++
    }
    for (const r of this.rounds) for (const d of this.designs(r)) {
      const { vote = {}, parts = [], notes = {} } = picks[r] ?? {}, mine = parts.filter(x => x.id === d.id).map(x => ({ label: x.label, note: x.note ?? '' }))
      const how = vote[d.id] === 'yes' ? 'kept' : vote[d.id] === 'no' ? 'hid' : mine.length ? 'took a part of' : notes[d.id] ? 'said about' : ''
      if (how) said.push({ how, title: d.title, idea: d.idea, note: notes[d.id] ?? '', parts: mine })
    }
    remember(this.dir, { screen: title, project, private: !!secret, at: new Date().toISOString(), makers, said, built })
  }

  // --- the next, smaller round ------------------------------------------------------------------------------------------
  next(howMany, from = this.rounds.at(-1)) {
    const plan = this.plan, old = this.round(from), p = this.picks[from] ?? {}, pressed = this.sent[from], end = this.rounds.at(-1), again = end !== 'r1' && plan.rounds[end].from === from && !this.designs(end).some(d => d.made), r = again ? end : `r${this.rounds.length + 1}`, n = within(howMany ?? (pressed?.kind === 'done' && pressed.count || (again ? plan.sizes[this.rounds.length - 1] ?? 1 : this.nextSize())))
    // a press that comes in late changes the round that was just set up, instead of adding one more
    const running = again && plan.rounds[r].briefed; if (again) for (const f of ['angles.json', 'asks.json']) rmSync(this.at(r, f), { force: true })
    const points = m => m.ids.reduce((sum, id) => sum + (id === p.base && p.vote?.[id] === 'yes' ? 9 : 0) + (p.vote?.[id] === 'yes' ? 2 : 0) + (p.parts ?? []).filter(x => x.id === id).length, 0), gone = m => m.ids.every(id => p.vote?.[id] === 'no')
    const liked = old.designers.filter(m => points(m)).sort((a, b) => points(b) - points(a)), left = old.designers.filter(m => !gone(m)), makers = (liked.length ? liked : left.length ? left : old.designers).slice(0, n)
    const loved = Object.keys(old.designs).filter(id => p.vote?.[id] === 'yes'), kind = loved.length && loved.every(id => old.designs[id].kind === 'wild') ? 'wild' : 'yours'
    const ids = Array.from({ length: n }, (_, i) => id2(i + 1))
    plan.rounds[r] = { from, at: new Date().toISOString(), designs: Object.fromEntries(ids.map(id => [id, { kind }])), designers: makers.map((m, i) => ({ ...m, n: i + 1, ids: ids.filter((_, k) => k % makers.length === i) })) }
    save(this.at('rounds.json'), plan); mkdirSync(this.at(r), { recursive: true })
    write(this.at(r, 'picks.md'), this.heard(from))
    return (running ? `Round ${r.slice(1)} is dealt again. Cancel every designer that already started on it.\n` : '') + this.show(r)
  }

  heard(from) { return `# What they said about round ${from.slice(1)}\n\n${this.said(from) || 'Nothing. Improve on the round as a whole.'}\n` }
  // what a round has to follow when the person wrote notes: checked again by a fresh model before it is shown
  noted(r) { const { from } = this.round(r); return !!from && /^NOTE |\. Note: /m.test(this.said(from)) }

  show(r) {
    const { designs, designers } = this.round(r), plan = this.plan
    return [`Round ${r.slice(1)}: ${Object.keys(designs).length} designs. Rounds planned: ${plan.sizes.join(', ')}`, ...designers.map(m => `  designer ${m.n}: ${m.ids.map(id => `${id} ${designs[id].built ? 'built for you' : designs[id].kind}`).join(', ').padEnd(24)}  ${m.ai}, ${m.skill}`),
      `Write ${slash(this.at(r, 'angles.json'))}: {"01": "what makes this design different, in two or three sentences", ...}`, ...this.noted(r) ? [`Write ${slash(this.at(r, 'asks.json'))}: ["what they asked for, one thing per line", ...]. Every design has to do all of it`] : [], `Then run: briefs ${r}`].join('\n')
  }

  // One page of instructions per designer, so the thread only has to pass on where it is.
  // going: the round already runs, and only one designer is handed over
  briefs(r, going) {
    const plan = this.plan, { designs, designers, from } = this.round(r), angles = json(this.at(r, 'angles.json'), {}), a = this.about, tool = slash(join(HERE, 'whittle.mjs'))
    const none = Object.keys(designs).filter(id => !designs[id].built && !angles[id]?.trim())
    if (none.length) throw new Error(`${r}/angles.json has no angle for ${none.join(' ')}`)
    if (!going && this.noted(r) && !existsSync(this.at(r, 'asks.json'))) throw new Error(`${r}/asks.json is missing. They wrote notes, so write what they asked for as ["one thing", ...]. Every design gets this list, and each one is checked against it`)
    const asked = soft(this.at(r, 'asks.json'), existsSync(this.at(r, 'asks.json')) ? null : [])
    if (!going && (!Array.isArray(asked) || asked.length > 12 || asked.some(x => typeof x !== 'string'))) throw new Error(`${r}/asks.json has to be a list of at most 12 texts: ["one thing", ...]`)
    // The person can press a button or add a note while the round is being prepared
    const pressed = from && this.sent[from], size = Object.keys(designs).length
    if (!going && ['build', 'stop'].includes(pressed?.kind) && pressed.at > (plan.rounds[r].at ?? '')) throw new Error(`they pressed "${pressed.kind === 'build' ? 'Build this' : 'Stop here'}" on round ${from.slice(1)} after this round was set up. Start no designers, and follow that message`)
    if (!going && pressed?.kind === 'done' && pressed.count && pressed.count !== size && pressed.at > (plan.rounds[r].at ?? '')) throw new Error(`they pressed "Make ${pressed.count}" after this round was set up with ${size}. Run: next ${pressed.count} --from ${from}`)
    if (!going && from && readFileSync(this.at(r, 'picks.md'), 'utf8') !== this.heard(from)) { write(this.at(r, 'picks.md'), this.heard(from)); throw new Error(`they said more since this round was set up. Read ${r}/picks.md again, correct angles.json and asks.json, then run briefs ${r} again`) }
    if (!going) { plan.rounds[r].briefed = new Date().toISOString(); save(this.at('rounds.json'), plan) }
    write(this.at('taste.md'), tasteText(this.here) + '\n')
    for (const id of Object.keys(designs)) mkdirSync(this.at(r, id), { recursive: true })
    const has = f => existsSync(this.at(f))
    // the small files go into the brief, so a designer has everything after two steps
    let room
    const copy = f => { if (!has(f)) return ''; const text = readFileSync(this.at(f), 'utf8').trim(), n = Math.min(2e4, room); room -= Math.min(n, text.length); return `\n### ${f}\n\n\`\`\`\`\n${text.slice(0, n)}\n\`\`\`\`\n${text.length > n ? `${f} is longer than this. Open it for the rest.\n` : ''}` }
    return designers.map(m => {
      room = 6e4 // some agents read no more than this at once
      const file = this.at(r, `brief-${m.n}.md`), wild = m.ids.some(id => designs[id].kind === 'wild'), open = [slash(join(HERE, 'DESIGNER.md')), ...m.path ? [m.path] : [], ...['kit/current.png', 'kit/pictures.png', 'kit/controls.md'].filter(has).map(f => slash(this.at(f)))]
      write(file, `# Your part of the board "${a.title}"

1. Open these now, all in one step. With this brief they are everything you need:
${open.map(f => `   - ${f}`).join('\n')}
2. Follow DESIGNER.md. Run folder: ${slash(this.dir)}
3. The job: ${JOBS[a.job].what}
4. This is round ${r.slice(1)} of ${Math.max(plan.sizes.length, this.rounds.length)}.${from ? ` It is made from what the person said in round ${from.slice(1)}: that is picks.md, copied below. Open every design and part it names.` : ''}
5. ${m.skill === 'no skill' ? 'Design skill: none. Load no design skill or plugin guidance, and use your own judgment.' : `Design skill: ${m.skill}, at ${m.path}`}
6. Sizes that must work: ${a.sizes.map(s => `${s.name} ${s.w} by ${s.h}`).join(', ')}${a.items ? `\n7. The real content is window.${a.items} in kit/data.js` : ''}
${has('kit/app.css') ? '' : '\nThere is no kit/app.css or kit/frame.js. Draw the whole window yourself.\n'}${has('system.md') ? '\nsystem.md holds the design system. No design may break it, and the check compares colors, fonts, corners and controls with it.\n' : ''}${this.asks(r).length ? `\n## What they asked for\n\nEvery design does all of this. A fresh model compares each one with this list before the person sees the round, and sends back what misses one.\n\n${this.asks(r).map(x => '- ' + x).join('\n')}\n` : ''}
## Your designs

${m.ids.map(id => `### ${id}, ${designs[id].built ? 'built for you' : designs[id].kind}\n\n${designs[id].built ? 'Make the one design this person would have asked for. See "Built for you" in DESIGNER.md.' : angles[id].trim()}${designs[id].kind === 'wild' ? '\n\nDo not open taste.md for this one.' : wild ? `\n\nOpen ${slash(this.at('taste.md'))} for this one only.` : ''}`).join('\n\n')}

## Check your work

From the run folder:

- Pictures and faults: \`node "${tool}" shoot ${r} ${m.ids.join(' ')}\`
- Clicking through one: \`node "${tool}" try ${r} ${m.ids[0]} <steps.mjs>\`

## Copies of the small files

Do not open these again, unless it says one is longer.
${[...from ? [`${r}/picks.md`] : [], 'screen.md', 'system.md', ...wild ? [] : ['taste.md'], 'kit/tokens.txt', 'kit/data.js'].map(copy).join('')}`)
      const again = m.thread ? `send to thread ${m.thread}` : `start ${JSON.stringify({ driverKind: m.provider, model: m.model, options: m.options ?? {} })}`
      return `designer ${m.n}, ${m.ai}, ${m.skill}: ${again}\n  task: Read ${slash(file)} and do what it says. Start no other agents.`
    }).join('\n')
  }

  // A page for a model that has seen nothing of this board, because the one that made a design always thinks it did what was asked.
  review(r) {
    const asks = this.asks(r), all = this.designs(r).filter(d => d.made), sizes = this.about.sizes, shots = d => sizes.map((s, i) => slash(this.at(r, d.id, `shot${i ? '-' + s.name.toLowerCase() : ''}.png`))), out = this.at(r, 'met.json')
    if (!asks.length) return 'They asked for nothing in particular, so there is nothing to compare.'
    if (!all.length) throw new Error(`no designs in ${r} yet`)
    write(this.at(r, 'review.md'), `# Does each design do what the person asked for?

You did not make these. Someone asked for the changes below, and these designs are the answer.

## What they asked for

${asks.map((x, i) => `${i + 1}. ${x}`).join('\n')}

## The designs

${all.map(d => `- ${d.id}: ${shots(d).join(' and ')}, page ${slash(this.at(r, d.id, 'index.html'))}`).join('\n')}

## What to do

1. Open every picture. Search the page's code only for what a picture cannot show, such as what a click opens.
2. For every design and every request, decide: would the person who asked see it and say "yes, that is what I meant"? A small change in one corner does not answer a request about the whole thing.
3. Write ${slash(out)}: \`{"01": [true, "The header is still two rows tall"], ...}\`. One entry per request, in the order above: true, or one short sentence that says what is still missing.

Change nothing else, and start no other agents. Reply with the designs that miss something.
`)
    return `Start a small, cheap model with fresh eyes.\n  task: Read ${slash(this.at(r, 'review.md'))} and do what it says.`
  }

  designer(r, n, patch) {
    const plan = this.plan, m = plan.rounds[r]?.designers.find(m => m.n === Number(n))
    if (!m) throw new Error(`round ${r} has no designer ${n}`)
    Object.assign(m, patch); save(this.at('rounds.json'), plan)
  }

  // The chosen design with the sliders and words the person set, plus a page about it.
  finish(r, id) {
    const d = this.designs(r).find(d => d.id === id), p = this.picks[r] ?? {}, a = this.about
    if (!d?.made) throw new Error(`there is no finished design ${id} in ${r}`)
    const set = p.knobs?.[id] ?? {}, chose = d.choices.map(c => ({ ...c, now: c.options.find(o => o.value === p.choices?.[id]?.[c.key]) })), moved = d.knobs.filter(k => k.var in set).map(k => ({ ...k, value: set[k.var] + k.unit })), apply = { knobs: Object.fromEntries(moved.map(k => [k.var, k.value])), words: p.words?.[id] ?? [], choices: Object.fromEntries(chose.map(c => [c.key, (c.now ?? c.options[0]).value])) }, dir = this.at('final', id)
    write(join(dir, 'index.html'), readFileSync(this.at(r, id, 'index.html'), 'utf8') + `\n<script>addEventListener('load', () => { const set = ${JSON.stringify(apply).replaceAll('<', '\\u003c')}; for (const v in set.knobs) document.documentElement.style.setProperty(v, set.knobs[v]); for (const key in set.choices) { document.documentElement.setAttribute('data-' + key, set.choices[key]); dispatchEvent(new CustomEvent('choice', { detail: { key, value: set.choices[key] } })) } for (const w of set.words) try { const t = [...document.querySelector(w.selector)?.childNodes ?? []].find(n => n.nodeType === 3 && n.data.trim()); if (t) t.data = w.to } catch {} })</script>\n`)
    const changes = [...chose.filter(c => c.now).map(c => `- ${c.name}: ${c.now.name} (data-${c.key}="${c.now.value}")`), ...moved.map(k => `- ${k.name}: ${k.value}`), ...apply.words.map(w => `- "${w.from}" now says "${w.to}"`)]
    write(join(dir, 'design.md'), `# ${d.title || 'Untitled'}\n\n${d.idea}\n\n- Screen: ${a.title}\n- Made by: ${d.maker}, round ${r.slice(1)}\n- Picture: shot.png\n- Working page: index.html, which needs ../../kit\n${changes.length ? `\n## Changes made on the board\n\n${changes.join('\n')}\n` : ''}\n## What was said along the way\n\n${this.saidText()}\n`)
    save(this.at('build.json'), { round: r, id, at: new Date().toISOString() })
    return dir
  }

  // How far the build is, as the thread says it: the steps it planned, and the one it is on. One past the last is comparing.
  building(to, say, steps) {
    const f = json(this.at('build.json'))
    if (!f) throw new Error('run finish first')
    if (steps) { f.steps = steps.split('|').map(x => line(x, 80)).filter(Boolean).slice(0, 10); f.now = 1; delete f.done; delete f.say }
    if (!f.steps?.length) throw new Error('say the steps first: building --steps "The list|The details|Saving"')
    const n = Number(to), max = f.steps.length + 1
    if (to === 'done') f.done = new Date().toISOString()
    else if (to !== undefined) { if (!Number.isInteger(n) || n < 1 || n > max) throw new Error(`building <1 to ${max}|done>. ${max} is comparing it with the design`); f.now = n; delete f.done }
    if (say || to !== undefined) f.say = line(say, 200)
    save(this.at('build.json'), f)
    return [...f.steps, 'Compare it with the design'].map((x, i) => `${f.done || i + 1 < f.now ? 'done' : i + 1 === f.now ? 'now ' : '    '}  ${i + 1} ${x}`).join('\n')
  }
  // the same for the page. Nothing when there is no build, or when a round was started after it
  get work() {
    const last = Object.entries(this.sent).filter(([k]) => /^r\d+$/.test(k)).sort((a, b) => a[1].at < b[1].at ? 1 : -1)[0], press = last?.[1].kind === 'build' ? last[1] : null
    let f = soft(this.at('build.json'))
    if (typeof f?.id !== 'string' || typeof f.round !== 'string' || f.steps && !Array.isArray(f.steps) || last && last[1].at > f.at) f = null
    if (!press && !f?.steps) return null
    const at = press?.at ?? f.at, { round, id } = f ?? { round: last[0], id: press.id }
    if (Object.values(this.plan.rounds).some(r => r.at > at)) return null
    const names = ['Save your pick', ...f?.steps?.map(x => line(x, 80)) ?? ['Build it in the app'], 'Compare it with the design'], now = f ? f.now ?? 1 : 0, pic = name => { const all = f ? this.about.sizes.map((s, i) => time(this.at('final', id, `${name}${i ? '-' + s.name.toLowerCase() : ''}.png`))) : [0]; return all.every(at => at > Date.parse(f?.at)) ? Math.max(...all) : 0 }
    return { round, id, at, done: f?.done ?? '', say: line(f?.say, 200), steps: names.map((name, i) => ({ name, is: f?.done || i < now ? 'done' : i === now ? 'now' : '' })), shot: pic('shot'), built: pic('built'), touched: f ? time(this.at('build.json')) : 0 }
  }
}

const time = file => existsSync(file) ? statSync(file).mtimeMs : 0
const line = (x, n) => String(['string', 'number'].includes(typeof x) ? x : '').replace(/\s+/g, ' ').trim().slice(0, n) // a model wrote these, and they end up in messages to the thread
// only a CSS variable and plain numbers get through
const knobs = list => (Array.isArray(list) ? list : []).filter(k => k && /^--[\w-]+$/.test(k.var) && [k.min, k.max].every(Number.isFinite) && k.max > k.min).slice(0, 5).map(k => ({ name: line(k.name ?? k.var, 40), var: k.var, min: k.min, max: k.max, step: Number.isFinite(k.step) && k.step > 0 ? k.step : 1, unit: /^(px|rem|em|%|ms|s|deg|fr|vh|vw)?$/.test(k.unit ?? '') ? k.unit ?? '' : '' }))
// the last design can hold up to five open questions, each with two to five answers that are all built in
const KEY = /^[a-z][a-z\d-]{0,30}$/
const choices = list => (Array.isArray(list) ? list : []).filter(c => c && KEY.test(c.key) && Array.isArray(c.options)).map(c => ({ name: line(c.name ?? c.key, 40), why: line(c.why, 160), key: c.key, options: c.options.filter(o => o && KEY.test(o.value)).slice(0, 5).map(o => ({ name: line(o.name ?? o.value, 24), value: o.value })) })).filter(c => c.options.length > 1).slice(0, 5)
// What is wrong with the questions a designer wrote. Without this the board would leave them out and nobody would know.
export function asked(list, said) {
  const kept = choices(list), plain = t => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim(), heard = plain(said)
  const gone = (Array.isArray(list) ? list : list ? [{ name: 'choices' }] : []).flatMap(c => { const k = kept.find(k => k.key === c?.key && k.name === line(c.name ?? c.key, 99)); return !k ? [line(c?.name, 60)] : c.options.filter(o => !k.options.some(x => x.value === o?.value && x.name === line(o.name ?? o.value, 99))).map(o => `${k.name}: ${line(o?.name, 60)}`) })
  return [...gone.length ? [`the board cannot show ${gone.map(x => `"${x}"`).join(', ')}. A key or value is lowercase letters, digits and dashes. At most 5 questions with 2 to 5 answers, 40 characters for a question and 24 for an answer`] : [],
    ...kept.filter(c => c.why && !heard.includes(plain(c.why))).map(c => `${c.name}: they never said "${c.why}". Copy their words from picks.md, or leave "why" out`)]
}
const within = n => { if (!Number.isInteger(n) || n < 1 || n > 30) throw new Error('a round has 1 to 30 designs'); return n }

// --- starting a board ---------------------------------------------------------------------------------------------------
// The main checkout, so every worktree of a project counts as the same one.
export function projectOf(dir) {
  try { const g = execFileSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); if (basename(g) === '.git') return slash(dirname(g)) } catch {}
  return slash(resolve(dir))
}

// Words after the screen's name, in any order: a size, numbers, close/mixed/wild, models, design skills, or pairs like opus+taste.
export function read(words, job) {
  const said = words.flatMap(w => w.toLowerCase().split(/[\s,]+/)).filter(w => w && w !== 'style'), { all, ais, skills, known } = lineup()
  const ai = w => all.find(a => a.name.toLowerCase() === w), skill = w => known.find(k => k.words.includes(w))
  const sizes = said.filter(w => /^\d+$/.test(w)).map(Number).map(within), named = said.find(w => Object.hasOwn(SIZES, w)), near = said.find(w => ['close', 'mixed', 'wild'].includes(w))
  const pairs = said.filter(w => w.includes('+')).map(w => w.split('+')), loose = said.filter(w => !/^\d+$/.test(w) && !w.includes('+') && w !== named && w !== near)
  // a guess here would spend a whole board on the wrong designers
  const odd = [...loose.filter(w => !ai(w) && !skill(w)), ...pairs.filter(p => p.length !== 2 || !ai(p[0]) || !skill(p[1])).map(p => p.join('+'))]
  if (odd.length) throw new Error(`not known: ${odd.join(', ')}. Models: ${all.map(a => a.name.toLowerCase()).join(' ') || 'none saved yet, run models first'}. Design skills: ${known.map(k => k.words[0]).join(' ')}. Sizes: ${Object.keys(SIZES).join(' ')} or numbers. How far: close mixed wild. A pair is model+skill`)
  if (pairs.length && loose.length) throw new Error('write every designer as model+skill, or none of them')
  if (!all.length) throw new Error('no models saved yet. Run models first')
  const some = (of, usual) => { const l = loose.map(of).filter(Boolean); return l.length ? [...new Set(l)] : usual }
  // one number is the first round, and the rest shrink from there
  const shrink = n => [n, ...SIZES.full.filter(s => s <= n * .6)]
  return { sizes: sizes.length > 1 ? sizes : sizes.length ? shrink(sizes[0]) : SIZES[named ?? JOBS[job].size], near: job === 'system' ? 'yours' : near ?? JOBS[job].near, pairs: pairs.map(([a, s]) => [ai(a), skill(s)]), ais: some(ai, ais), skills: some(skill, skills) }
}

// Every design skill gets a turn before any repeats, and the models alternate over the skills. Up to six designs, each has its own designer.
export function first({ sizes: [n], near, pairs, ais, skills }) {
  const many = n <= 6 ? n : Math.ceil(n / 2), ids = Array.from({ length: n }, (_, i) => id2(i + 1))
  const wild = near === 'wild' ? Math.ceil(n / 2) : near === 'mixed' ? Math.round(n / 4) : 0, close = near === 'close' ? Math.ceil(n * 2 / 3) : 0
  const designers = Array.from({ length: many }, (_, i) => {
    const [ai, skill] = pairs.length ? pairs[i % pairs.length] : [ais[(i + Math.floor(i / skills.length) * (skills.length % ais.length === 0)) % ais.length], skills[i % skills.length]]
    return { n: i + 1, ai: ai.name, provider: ai.provider, model: ai.model, options: ai.options, skill: skill.name, path: skill.path, ids: ids.filter((_, k) => k % many === i) }
  })
  const designs = Object.fromEntries(ids.map((id, i) => [id, { kind: i >= n - wild ? 'wild' : i < close ? 'close' : 'yours' }]))
  // one design made the way this person would ask for it, inside the count, once enough is known about them
  const fan = n >= 6 && !pairs.length && favorite(ais, skills), slot = ids.findLast(id => designs[id].kind === 'yours')
  if (fan && slot) {
    for (const m of designers) m.ids = m.ids.filter(id => id !== slot)
    designs[slot].built = true
    designers.push({ n: 0, ai: fan.ai.name, provider: fan.ai.provider, model: fan.ai.model, options: fan.ai.options, skill: fan.skill.name, path: fan.skill.path, ids: [slot] })
  }
  return { designs, designers: designers.filter(m => m.ids.length).map((m, i) => ({ ...m, n: i + 1 })) }
}

export function start({ title, words, job = 'redesign', screens = 'computer', project = process.cwd(), secret = false }) {
  if (!title?.trim()) throw new Error('new "<screen>" [words]')
  if (!Object.hasOwn(JOBS, job)) throw new Error(`--job is one of ${Object.keys(JOBS).join(' ')}`)
  const sizes = screens.split(',').map(s => { const own = s.match(/^(\d{3,4})x(\d{3,4})$/); return own ? { name: `${own[1]} by ${own[2]}`, w: +own[1], h: +own[2], touch: +own[1] < 600 } : SCREENS[s] })
  if (sizes.includes(undefined)) throw new Error('--screens is computer, phone, both as computer,phone, or a size like 1440x900')
  const plan = read(words, job), base = join(resolve(project), '.whittle'), name = `${new Date().toLocaleDateString('sv')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'screen'}`
  let dir = join(base, name)
  for (let i = 2; existsSync(dir); i++) dir = join(base, `${name}-${i}`)
  mkdirSync(join(dir, 'r1'), { recursive: true }); mkdirSync(join(dir, 'kit'))
  // the folder ignores itself, so a board never shows up in the project's git
  if (!existsSync(join(base, '.gitignore'))) writeFileSync(join(base, '.gitignore'), '*\n')
  save(join(dir, 'board.json'), { title: title.trim(), job, project: projectOf(project), private: secret, sizes, items: '' })
  save(join(dir, 'rounds.json'), { sizes: plan.sizes, rounds: { r1: { at: new Date().toISOString(), ...first(plan) } } })
  return new Board(dir)
}
