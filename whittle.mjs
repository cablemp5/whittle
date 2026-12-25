#!/usr/bin/env node
// Whittle: many working designs of one screen, carved down to one. Run "new" from the project, and everything else from the folder it prints.
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as browser from './lib/browser.mjs'
import { capture } from './lib/capture.mjs'
import * as check from './lib/check.mjs'
import { Board, asked, first, read, start } from './lib/rounds.mjs'
import { openOwn, running, serve, server, show, stop } from './lib/server.mjs'
import { addSkill, change, json, learn, lessons, lineup, save, score, settings, skills, slash, soft, tasteText } from './lib/store.mjs'

const HELP = `
Set up
  models <file.json>                  saves the models T3 can use: [{"name": "Opus", "provider": "claudeAgent", "model": "claude-opus-5-5", "options": {"effort": "high"}}, ...]
  skills                              the design skills on this computer, and which are switched on
  skill <github address|folder>       adds a design skill, and says whether it is on
  auto [on|off]                       may Whittle start by itself for a new screen or a redesign?
  browser [t3|own]                    where "show" opens a board: T3's browser, or the person's own

A board
  new "<screen>" [words]              words: light regular full, numbers like 20 10 6 3 1, close mixed wild, models, design skills, pairs like opus+taste
      --job cleanup|redesign|new|system   --screens computer|phone|computer,phone|1440x900   --project <folder>   --private
  replan [words]                      deals round 1 again, before any designer started
  open <address> [--show]             opens the running app in a browser. --show makes the window visible, for signing in
  eval <js|@file.js>                  runs JavaScript in it     seed <storage.json>   loads saved browser storage     look <file.png>   takes a picture
  capture --slot <css> [--hide <css>] copies the screen on show into kit/
  close                               closes that browser
  serve | stop                        the board page
  show                                opens the board page for the person, or says how

A round
  briefs <round>                      writes one brief per designer and says whom to start
  sent <round> <designer> <thread>    remembers which T3 thread a designer runs in
  give <round> <designer> <model>     hands a designer's work to another model
  shoot <round> [designs]             pictures and checks. Run by the designers
      --fixed                         tells the board that the change they asked for is in the design
  try <round> <design> <steps.mjs>    clicks through a design. Run by the designers
  review <round>                      has a fresh model compare every design with what the person asked for
  sheet <round>                       small pictures of the round for the chat, as sheet.html
  picks                               everything the person said
  vote <yes|no|base> <round> <designs|all>   saves a pick typed in the thread. base: the one the next round starts from
  next [count] [--from <round>]       sets up the next round. Again before a design is there: sets up the same round anew
  finish <round> <design>             writes the chosen design with its sliders and words to final/

The build
  building --steps "a|b|c"            the steps you plan, shown on the board. Then: building 2 ["one sentence"], and building done
  built <design> [pictures]           takes a picture of the open app at every size, and puts it beside the design

Taste
  learn <like|dislike> <lesson|number> <their words>
  taste                               what is known, as the designers read it
  score                               which models and design skills get picked
`.trim()

const args = process.argv.slice(2), cmd = args.shift()
const flag = name => { const i = args.indexOf('--' + name); return i < 0 ? undefined : args.splice(i, 2)[1] }
const has = name => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1) }
const here = () => new Board(process.cwd())
const live = async () => { const b = json('.browser.json'); if (!await browser.alive(b)) throw new Error('no app is open. Run: open <address>'); return b }
const inApp = async (fn, size = here().about.sizes[0]) => { const t = await browser.tab(await live(), { fresh: false, size }); try { return await fn(t) } finally { await t.close() } }
const ids = list => list.flatMap(x => x.split(',')).filter(Boolean).map(x => x.padStart(2, '0'))

// Pictures and checks for each design, in a browser of its own, so designers never get in each other's way.
// fixed: the change someone asked for with "Fix this one" is in. Only the one who made it knows, and only a clean design counts.
async function shoot([round, ...some], fixed) {
  const board = here(), s = await running(board), { sizes, items } = board.about, want = ids(some)
  if (!s) throw new Error('run serve first')
  if (fixed && !want.length) throw new Error('shoot <round> <design> --fixed')
  const base = `http://127.0.0.1:${s.port}/f/${s.token}`, final = round === 'final'
  const list = final ? want.map(id => ({ id, title: 'final', idea: '-', skill: '' })) : board.designs(round).filter(d => d.made && (!want.length || want.includes(d.id)))
  if (!list.length) throw new Error(`no finished designs ${want.join(' ')} in ${round}`)
  const rules = json(board.at('system.json')), b = await browser.launch()
  let bad = 0
  try {
    for (const d of list) {
      const dir = board.at(round, d.id), found = [], hints = new Set(), info = final ? {} : board.designs(round).find(x => x.id === d.id), url = `${base}/${round}/${d.id}/index.html`
      for (const [i, size] of sizes.entries()) {
        const t = await browser.tab(b, { size }), here = [], shot = name => t.shot(join(dir, `${name}${i ? '-' + size.name.toLowerCase() : ''}.png`))
        try {
          await t.open(url); await browser.sleep(600) // let an entrance finish
          here.push(...await t.run(`(${check.basics})()`), ...await t.run(`(${check.wide})()`)); await shot('shot')
          for (const x of await t.run(`(${check.edges})()`)) hints.add(x)
          if (rules) here.push(...await t.run(`(${check.system})(${JSON.stringify(rules)})`))
          if (d.skill === 'Whittle style') here.push(...await t.run(`(${check.style})(${JSON.stringify({ touch: !!size.touch })})`), ...size.touch ? [] : await check.moves(t))
          if (items) {
            await t.open(url)
            const names = await t.run(`window[${JSON.stringify(items)}]?.length ? window[${JSON.stringify(items)}].slice(0, 5).map(i => typeof i === 'string' ? i : i.name ?? i.title ?? i.label).filter(Boolean) : null`)
            if (!names) here.push(`no window.${items} on the page: load ../../kit/data.js`)
            else for (const n of [0, 1, 100]) {
              await t.open(`${url}?items=${n}`); await browser.sleep(300)
              here.push(...(await t.run(`(() => {
                const out = [], text = document.querySelector('[data-screen]')?.innerText ?? ''
                if (!text.trim()) out.push('blank screen')
                if (${n === 0 && names.length > 0} && ${JSON.stringify(names)}.every(x => text.includes(x))) out.push('still shows the items: read them all from window.${items}')
                return [...out, ...(${check.wide})()] })()`)).map(p => `with ${n} items: ${p}`))
              if (n !== 1) await shot(`shot-${n}`)
            }
          }
          if (d.choices?.length) { await t.open(url); await browser.sleep(600); here.push(...await check.choices(t, d.choices)) }
        } catch (e) { here.push(e.message.split('\n')[0]) }
        found.push(...[...new Set([...here, ...t.problems])].map(p => sizes.length > 1 ? `${size.name}: ${p}` : p)); await t.close()
      }
      if (d.asks) found.push(...asked(d.asks, board.saidText()))
      for (const f of ['title', 'idea']) if (!d[f]) found.push('design.json has no ' + f)
      const problems = [...new Set(found)]
      const at = new Date().toISOString(), file = join(dir, 'check.json')
      save(file, { v: info.made, at, problems, fixed: fixed && !problems.length ? at : soft(file)?.fixed })
      if (problems.length) bad++
      console.log(`${d.id}  ${problems.length ? 'FIX\n' + problems.map(p => '      ' + p).join('\n') : 'ok   ' + d.title}${[...hints].map(x => '\n      look: ' + x).join('')}`)
    }
  } finally { await browser.quit(b) }
  console.log(`${list.length - bad} of ${list.length} are clean`)
  process.exitCode = bad ? 1 : 0
}

// Clicks through one design with a few lines from the designer, who would otherwise write a browser script first.
async function tryOut([round, id, file]) {
  const board = here(), s = await running(board), { sizes } = board.about
  if (!file) throw new Error('try <round> <design> <steps.mjs>, a file with: export default async ({ open, click, hover, press, type, run, shot }) => { ... }')
  if (!s) throw new Error('run serve first')
  const steps = resolve(file), { default: go } = await import(pathToFileURL(steps)), b = await browser.launch(), url = `http://127.0.0.1:${s.port}/f/${s.token}/${round}/${ids([id])[0]}/index.html`
  let t
  const tell = () => { for (const p of new Set(t?.problems)) console.log('problem: ' + p) }
  const open = async ({ items, size } = {}) => { tell(); const to = size ? sizes.find(x => x.name.toLowerCase() === size.toLowerCase()) : sizes[0]; if (!to) throw new Error(`no size called ${size}. This board has ${sizes.map(x => x.name).join(', ')}`); await t?.close(); t = await browser.tab(b, { size: to }); await t.open(items === undefined ? url : `${url}?items=${items}`); await browser.sleep(600) }
  const use = Object.fromEntries(['click', 'hover', 'press', 'type', 'run'].map(k => [k, (...a) => t[k](...a)]))
  try {
    await open()
    await go({ ...use, open, shot: async name => { const out = join(dirname(steps), name + '.png'); await t.shot(out); console.log(slash(out)) } })
  } finally { tell(); await browser.quit(b) }
}

// One picture of all the artwork, so nobody has to open the files one by one.
async function pictures(board, s) {
  const root = board.at('kit', 'assets'), out = board.at('kit', 'pictures.png')
  if (!existsSync(root)) return
  const list = readdirSync(root, { recursive: true }).map(slash).filter(f => /\.(webp|png|jpe?g|gif|avif|svg)$/i.test(f)).slice(0, 120)
  if (list.length < 2) return
  const b = await browser.launch()
  try {
    const t = await browser.tab(b, { size: { w: 1280, h: 200 } }), from = `http://127.0.0.1:${s.port}/f/${s.token}/kit/assets/`
    const tall = await t.run(`(async () => {
      document.body.style.cssText = 'margin:8px;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;background:#777;font:11px/14px sans-serif;overflow-wrap:anywhere'
      await Promise.all(${JSON.stringify(list)}.map(f => { const box = document.createElement('div'), i = new Image(); i.src = ${JSON.stringify(from)} + f.split('/').map(encodeURIComponent).join('/'); i.style.cssText = 'width:100%;height:110px;object-fit:contain'; box.append(i, f); document.body.append(box); return i.decode().then(() => box.append(' ' + i.naturalWidth + ' by ' + i.naturalHeight), () => {}) }))
      return document.documentElement.scrollHeight })()`)
    await t.resize({ w: 1280, h: Math.min(tall, 4000) }); await t.shot(out)
  } finally { await browser.quit(b) }
}

async function sheet([round]) {
  const board = here(), s = await running(board), list = board.designs(round).filter(d => d.shot), { w, h } = board.about.sizes[0]
  if (!s || !list.length) throw new Error('run serve and shoot first')
  const b = await browser.launch()
  try {
    const t = await browser.tab(b); await t.open(`http://127.0.0.1:${s.port}/`)
    const tall = Math.round(520 * h / w), small = await t.run(`Promise.all(${JSON.stringify(list.map(d => `/f/${s.token}/${round}/${d.id}/shot.png`))}.map(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 520; c.height = ${tall}; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 520, ${tall}); return c.toDataURL('image/webp', .6) }))`)
    const esc = x => x.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), out = board.at('sheet.html')
    writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>Designs</title><style>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px 12px}figure{margin:0}img{width:100%;display:block;border-radius:var(--radius)}figcaption{font-size:13px;line-height:1.35;margin-top:6px}</style><div>${list.map((d, i) => `<figure><img src="${small[i]}" alt="Design ${Number(d.id)}"><figcaption>${Number(d.id)} ${esc(d.title)}</figcaption></figure>`).join('')}</div>`)
    return slash(out)
  } finally { await browser.quit(b) }
}

// The design and the real screen in one picture, so a difference cannot be missed.
async function built([id, ...files]) {
  const board = here(), { sizes } = board.about, s = await running(board), n = ids([id ?? ''])[0], dir = board.at('final', n ?? ''), name = (what, i) => `${what}${i ? '-' + sizes[i].name.toLowerCase() : ''}.png`, out = join(dir, 'compare.png')
  if (!n || !existsSync(join(dir, 'shot.png'))) throw new Error('run finish and shoot final first')
  if (!s) throw new Error('run serve first')
  if (files.length && files.length !== sizes.length) throw new Error(`give one picture for each size: ${sizes.map(x => x.name).join(', ')}`)
  for (const [i, size] of sizes.entries()) files.length ? copyFileSync(resolve(files[i]), join(dir, name('built', i))) : await inApp(async t => { await browser.sleep(600); await t.shot(join(dir, name('built', i))) }, size)
  const b = await browser.launch()
  try {
    const t = await browser.tab(b, { size: { w: 1600, h: 600 } }), from = `http://127.0.0.1:${s.port}/f/${s.token}/final/${n}/`
    const tall = await t.run(`(async () => {
      document.body.style.cssText = 'margin:12px;display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#777;color:#fff;font:600 18px sans-serif'
      await Promise.all(${JSON.stringify(sizes.flatMap((x, i) => [['Design', 'shot'], ['Built', 'built']].map(([word, f]) => [`${word}${sizes.length > 1 ? ', ' + x.name : ''}`, name(f, i)])))}.map(([word, f]) => { const box = document.createElement('div'), i = new Image(); i.src = ${JSON.stringify(from)} + f + '?' + Date.now(); i.style.cssText = 'display:block;max-width:100%;max-height:1000px;margin-top:6px'; box.append(word, i); document.body.append(box); return i.decode() }))
      return document.documentElement.scrollHeight })()`)
    await t.resize({ w: 1600, h: Math.min(tall, 4000) }); await t.shot(out)
  } finally { await browser.quit(b) }
  if (json(board.at('build.json'))?.steps) board.building(json(board.at('build.json')).steps.length + 1)
  return `${slash(out)}\nOpen it. Fix every difference you cannot explain, then take it again.`
}

const commands = {
  models: ([file]) => {
    const list = json(resolve(file ?? ''), null)
    if (!Array.isArray(list) || !list.length || list.some(a => !['name', 'provider', 'model'].every(k => typeof a?.[k] === 'string') || !/^[\w. -]+$/.test(a.name))) throw new Error('the file must hold [{"name", "provider", "model", "options"}, ...]')
    change({ ais: list })
    const { all, ais, skills: use } = lineup(), s = settings()
    return `${s.ready ? 'Set up' : 'FIRST RUN: the person has not chosen models and design skills yet'}\nModels: ${all.map(a => `${a.name} (${a.model})`).join(', ')}\n${s.goForMe ? 'Go for me' : 'Their own choice'}: ${ais.map(a => a.name).join(', ')} with ${use.map(k => k.name).join(', ')}`
      + (s.goForMe ? skills().filter(k => k.usual && !k.here).map(k => `\nMissing: ${k.name}. Offer to fetch it: skill ${k.repo}`).join('') : '')
  },
  skills: () => skills().map(k => `${k.on && k.here ? 'on ' : 'off'}  ${k.name.padEnd(22)} ${k.here ? k.path ?? '' : 'not on this computer: ' + k.repo}`).join('\n'),
  skill: ([from]) => { const added = addSkill(from ?? ''), all = skills(); return added.map(a => `added ${a.name}, from ${a.repo}, ${a.scripts} scripts, ${slash(a.path)}\n  ${all.find(k => k.name === a.name)?.on ? 'It is one of the usual ones, so it is on.' : 'It is off until the person turns it on.'}`).join('\n') },
  auto: ([to]) => { if (to) change({ auto: to === 'on' }); return settings().auto ? 'on: start a board for a new screen or a redesign without being asked' : 'off: start a board only when asked' },
  browser: ([to]) => { if (to && !['t3', 'own'].includes(to)) throw new Error('browser [t3|own]'); if (to) change({ ownBrowser: to === 'own' }); return settings().ownBrowser ? "own: boards open in the person's own browser" : "t3: boards open in T3's browser" },
  new: () => {
    const opts = { job: flag('job'), screens: flag('screens'), project: flag('project'), secret: has('private') }, [title, ...words] = args
    const board = start({ ...Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined)), title, words })
    save(board.at('board.json'), { ...board.about, words })
    return `${slash(board.dir)}\n${board.show('r1')}${settings().ready ? '' : '\nFIRST RUN: open the board first, so the person can choose who designs'}`
  },
  replan: words => {
    const board = here(), a = board.about, plan = board.plan
    if (board.rounds.length > 1 || plan.rounds.r1.designers.some(m => m.thread)) throw new Error('round 1 has already started')
    const said = read(words.length ? words : a.words ?? [], a.job)
    save(board.at('rounds.json'), { sizes: said.sizes, rounds: { r1: { at: new Date().toISOString(), ...first(said) } } })
    return board.show('r1')
  },
  open: async () => {
    const show = has('show'), url = args[0]
    if (!/^(https?|file):/.test(url ?? '')) throw new Error('open <address>')
    const size = here().about.sizes[0], old = json('.browser.json')
    const b = await browser.alive(old) ? old : await browser.launch({ show, keep: true })
    save('.browser.json', b)
    const t = await browser.tab(b, { fresh: false, size })
    try { await t.open(url); return `open: ${await t.run('document.title')}` } finally { await t.close() }
  },
  eval: ([js]) => inApp(async t => { const r = await t.run(js.startsWith('@') ? readFileSync(js.slice(1), 'utf8') : js); return typeof r === 'string' ? r : JSON.stringify(r, null, 1) }),
  look: ([file]) => inApp(async t => { await t.shot(resolve(file)); return slash(resolve(file)) }),
  seed: ([file]) => inApp(async t => {
    const raw = json(resolve(file)), data = raw?.data ?? raw
    if (!data) throw new Error('no such file: ' + file)
    await t.run(`(() => { const d = ${JSON.stringify(data)}; for (const k in d) localStorage.setItem(k, typeof d[k] === 'string' ? d[k] : JSON.stringify(d[k])); window.__old = 1; location.reload() })()`)
    await t.until(`!window.__old && document.readyState === 'complete' && document.body.innerText.trim().length > 0`, 'the reload')
    return `loaded ${Object.keys(data).length} entries`
  }),
  capture: () => { const o = { slot: flag('slot'), hide: flag('hide') }; return inApp(t => capture(t, here().dir, here().about.sizes, o)) },
  close: async () => { const b = json('.browser.json'); if (await browser.alive(b)) await browser.quit(b); save('.browser.json', null); return 'closed' },
  serve: async () => await serve(here()) + (process.env.T3CODE_THREAD_ID ? '' : '\nT3CODE_THREAD_ID is not set here, so the page cannot message this thread. Its buttons then show text to paste.'),
  show: () => show(here()),
  stop: () => stop(here()),
  // starting designers answers the first run question too, for someone who said it in the thread
  briefs: async ([r]) => { const board = here(), s = await running(board); if (s) await pictures(board, s).catch(() => {}); const text = board.briefs(r); if (!settings().ready) change({ ready: true }); return text },
  sent: ([r, n, thread]) => { if (!thread) throw new Error('sent <round> <designer> <thread>'); here().designer(r, n, { thread }); return 'saved' },
  give: ([r, n, name]) => { const ai = lineup().all.find(a => a.name.toLowerCase() === name?.toLowerCase()); if (!ai) throw new Error(`no model called ${name}`); here().designer(r, n, { ai: ai.name, provider: ai.provider, model: ai.model, options: ai.options, thread: undefined }); return here().briefs(r, true).split('\ndesigner ').map((l, i) => i ? 'designer ' + l : l).find(l => l.startsWith(`designer ${Number(n)},`)) },
  shoot: list => { const fixed = has('fixed'); return shoot(list, fixed) }, sheet, built, try: tryOut,
  review: ([r]) => here().review(r),
  building: () => { const steps = flag('steps'), [to, ...say] = args; return here().building(to, say.join(' '), steps) },
  picks: () => here().saidText(),
  vote: ([v, r, ...list]) => {
    const board = here(), all = board.designs(r).map(d => d.id), want = list[0] === 'all' ? all : ids(list), odd = want.filter(x => !all.includes(x))
    if (!['yes', 'no', 'base'].includes(v) || !want.length || v === 'base' && want.length > 1 || odd.length) throw new Error(`vote <yes|no|base> <round> <designs|all>${odd.length ? `. Not in ${r}: ${odd.join(' ')}` : ''}`)
    const picks = board.picks; picks.rev = (picks.rev ?? 0) + 1
    const p = picks[r] ??= {}; p.vote ??= {}; for (const id of want) p.vote[id] = v === 'base' ? 'yes' : v
    if (v === 'base') p.base = want[0]
    save(board.at('picks.json'), picks); board.remember()
    return board.said(r)
  },
  next: () => { const from = flag('from'), board = here(); return board.next(args[0] === undefined ? undefined : Number(args[0]), from) },
  finish: ([r, id]) => slash(here().finish(r, ids([id ?? ''])[0])),
  learn: ([how, rule, ...words]) => { const b = here().here; learn(b, how, rule, words.join(' ')); return tasteText(b) },
  taste: () => existsSync('board.json') ? tasteText(here().here) : lessons({}).map(l => `${l.how}s  ${l.rule}`).join('\n') || 'nothing learned yet',
  score: () => score(),
  _server: () => server(here()),
  _open: async () => openOwn((await running(here())).url),
}
try {
  if (!Object.hasOwn(commands, cmd ?? '')) { console.log(HELP); process.exit(cmd && cmd !== 'help' ? 1 : 0) }
  const out = await commands[cmd](args)
  if (typeof out === 'string') console.log(out)
} catch (e) { console.error('ERROR: ' + (process.env.WHITTLE_DEBUG ? e.stack : e.message)); process.exit(1) }
