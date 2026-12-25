// node --test. Runs the whole thing against a small fake app: the commands, the checks, the server's locks, and the page by mouse and by touch.
// Needs Chrome, Edge or Chromium. Nothing here talks to T3 or a model.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import * as browser from '../lib/browser.mjs'
import { edges } from '../lib/check.mjs'
import { Board } from '../lib/rounds.mjs'
import { save } from '../lib/store.mjs'
import * as F from './fixture.mjs'

let t, b, info, chrome
const read = (...p) => JSON.parse(readFileSync(join(b.dir, ...p), 'utf8')), IDS = ['01', '02', '03', '04', '05', '06']
before(async () => {
  t = F.make(); t.must(t.project, 'models', join(t.base, 'ais.json'))
  b = F.board(t); info = read('.server.json'); chrome = await browser.launch()
}, { timeout: 180e3 })
after(async () => { if (chrome) await browser.quit(chrome); if (b) t.whittle(b.dir, 'stop'); rmSync(t.base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) })

test('a browser folder is cleared once its browser is gone', async () => {
  const dead = mkdtempSync(join(tmpdir(), 'whittle-browser-')), old = Date.now() / 1000 - 600
  writeFileSync(join(dead, 'DevToolsActivePort'), '59999\n'); for (const p of [dead, chrome.profile]) utimesSync(p, old, old)
  await browser.quit(await browser.launch())
  assert.equal(existsSync(dead), false); assert.ok(await browser.alive(chrome) && existsSync(chrome.profile))
})

test('words a person types become a plan', () => {
  const plan = (...words) => { const dir = t.must(t.project, 'new', 'Plan', ...words).split('\n')[0], { sizes, rounds } = JSON.parse(readFileSync(join(dir, 'rounds.json'))); return { sizes, first: rounds.r1.designers.map(m => `${m.model} ${m.skill}`), kinds: Object.values(rounds.r1.designs).map(d => d.kind) } }
  assert.deepEqual(plan().sizes, [6, 3, 1])
  assert.deepEqual(plan('light').sizes, [3, 1])
  assert.deepEqual(plan('20 10 6 3 1').sizes, [20, 10, 6, 3, 1])
  assert.deepEqual(plan('8').sizes, [8, 3, 1]) // one number shrinks by itself
  assert.deepEqual(plan('--job', 'cleanup').kinds, ['close', 'close', 'yours'])
  // the newest Opus, and a pair stays a pair
  assert.deepEqual(plan('2', 'opus+none').first, ['claude-opus-5-6 no skill', 'claude-opus-5-6 no skill'])
  const odd = t.whittle(t.project, 'new', 'Plan', 'sparkly'); assert.equal(odd.ok, false); assert.match(odd.err, /not known: sparkly/)
})

test('every planted mistake is caught, and a good design is clean', { timeout: 240e3 }, async () => {
  t.put(b.dir, 'r1', '01', F.GOOD, { title: 'Calm list' }); t.put(b.dir, 'r1', '02', F.CROOKED)
  const plan = read('rounds.json'); plan.rounds.r1.designers.find(m => m.ids.includes('03')).skill = 'Whittle style'; writeFileSync(join(b.dir, 'rounds.json'), JSON.stringify(plan))
  t.put(b.dir, 'r1', '03', F.STYLE_BREAKS)
  const good = t.whittle(b.dir, 'shoot', 'r1', '1', '2'); assert.ok(good.ok, good.out + good.err)
  assert.match(good.out, /01  ok   Calm list\n02  ok   Design 02\n +look: "Quiet field Play" starts 3px right of "Harbor lights Play" and 2 others\n2 of 2/) // a hint, so the design still counts as finished
  const style = t.whittle(b.dir, 'shoot', 'r1', '3').out; for (const rule of F.STYLE_RULES) assert.match(style, new RegExp(rule)); assert.doesNotMatch(style, /moves[^\n]*Reveal|weight[^\n]*Drop/)
  writeFileSync(join(b.dir, 'system.json'), JSON.stringify(F.SYSTEM)); t.put(b.dir, 'r1', '04', F.SYSTEM_BREAKS)
  const system = t.whittle(b.dir, 'shoot', 'r1', '1', '4').out; for (const rule of F.SYSTEM_RULES) assert.match(system, new RegExp(rule))
  assert.match(system, /01  ok/)
  assert.ok(existsSync(join(b.dir, 'r1', '01', 'shot-phone.png')) && existsSync(join(b.dir, 'r1', '01', 'shot-100.png')))
  rmSync(join(b.dir, 'r1', '02', 'shot-phone.png')); const [one, two] = JSON.parse((await ask('/api/board')).text).rounds[0].designs; assert.ok(one.shot); assert.equal(two.shot, 0) // no broken picture while they are still being taken
  // a design that types its items in by hand
  t.put(b.dir, 'r1', '05', F.GOOD.replace('ITEMS.map', `${JSON.stringify(F.ITEMS.map(name => ({ name })))}.map`))
  assert.match(t.whittle(b.dir, 'shoot', 'r1', '5').out, /still shows the items/)
  rmSync(join(b.dir, 'r1', '05'), { recursive: true })
  const p = await browser.tab(chrome, { size: { w: 1280, h: 800 } }); await p.run(`document.body.innerHTML = '<main data-screen>' + Array.from({ length: 1200 }, (_, i) => '<div class="r"><b>Song ' + i + '</b><p>Artist</p></div>').join('') + '</main>'`)
  const from = Date.now(); assert.deepEqual(await p.run(`(${edges})()`), []); assert.ok(Date.now() - from < 5000, `1200 rows took ${Date.now() - from} ms`); await p.close()
})

const ask = (path, headers = {}, method = 'GET', body) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port: info.port, path, method, headers: { host: `localhost:${info.port}`, ...headers } }, res => { let text = ''; res.on('data', d => { text += d }); res.on('end', () => ok({ code: res.statusCode, headers: res.headers, text })) }); r.on('error', no); r.end(body) })
test('the server answers this page only, and locks the designs in', async () => {
  const own = `/f/${info.token}/`, origin = { origin: `http://localhost:${info.port}` }
  assert.equal((await ask('/api/board', { host: 'evil.example' })).code, 403)
  assert.equal((await ask('/api/picks', { origin: 'http://evil.example' }, 'POST', '{}')).code, 403)
  assert.equal((await ask('/api/picks', {}, 'POST', '{}')).code, 403)
  for (const path of ['/f/wrong/r1/01/index.html', own + 'board.json', own + '.server.json', own + 'r1/../board.json', own + 'r1/%2e%2e/board.json', own + 'r1/..%5cboard.json', own + 'r1/01/../../../../secret']) assert.equal((await ask(path)).code, 404, path)
  const page = await ask(own + 'r1/01/index.html'), csp = page.headers['content-security-policy']
  assert.match(csp, /^sandbox allow-scripts allow-forms; default-src 'none'/); assert.doesNotMatch(csp, /allow-same-origin|connect-src/); assert.match(page.text, /agent\.js/)
  const own2 = (await ask('/')).headers; assert.match(own2['content-security-policy'], /frame-ancestors 'none'/); assert.equal(own2['content-encoding'], undefined) // T3's phone link cannot rewrite packed answers
  const parts = (await ask('/')).text.match(/(?<==")[\w.]+\?v=\d+(?=")/g); assert.equal(parts.length, 4); for (const part of parts) assert.match((await ask('/' + part)).headers['cache-control'], /max-age/, part)
  writeFileSync(join(b.dir, 'kit', 'assets', 'x.woff2'), 'x'); writeFileSync(join(b.dir, 'kit', 'assets', 'x.webp'), 'x')
  for (const file of ['x.woff2', 'x.webp']) assert.equal((await ask(own + 'kit/assets/' + file)).headers['access-control-allow-origin'], '*') // fonts, and pictures used as a mask
  writeFileSync(join(b.dir, 'kit', 'assets', 'x.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'); assert.match((await ask(own + 'kit/assets/x.svg')).headers['content-security-policy'], /^sandbox;/)
  for (const bad of ['{', '[]x', '1']) assert.equal((await ask('/api/picks', origin, 'POST', bad)).code, 400)
  assert.equal((await ask('/api/send', origin, 'POST', JSON.stringify({ kind: 'done', round: 'r9', count: 3 }))).code, 400)
  assert.equal((await ask('/api/send', origin, 'POST', JSON.stringify({ kind: 'build', round: 'r1', id: '06' }))).code, 400) // nothing there yet
  assert.equal((await ask('/api/settings', origin, 'POST', JSON.stringify({ ais: [] }))).code, 400)
})

// opening the person's own browser is left out, because it would really open on the screen of whoever runs this
test('a board opens in T3 unless the person wants their own browser', async () => {
  const set = async v => (await ask('/api/settings', { origin: `http://localhost:${info.port}` }, 'POST', JSON.stringify({ ownBrowser: v }))).code
  assert.match(t.must(b.dir, 'browser'), /^t3:/)
  const [url, how] = t.must(b.dir, 'show').split('\n'); assert.equal(url, b.url); assert.match(how, /preview_open/)
  assert.equal(await set('yes'), 400); assert.equal(await set(true), 200); assert.match(t.must(b.dir, 'browser'), /^own:/)
  assert.equal(t.whittle(b.dir, 'browser', 'mine').ok, false); assert.match(t.must(b.dir, 'browser', 't3'), /^t3:/)
})

test('a port that another program holds on ::1 is left alone', { timeout: 60e3 }, async () => {
  const other = createServer(), next = await new Promise(ok => { let p = info.port + 1; other.on('error', () => other.listen(++p, '::1')).on('listening', () => ok(p)).listen(p, '::1') })
  const dir = t.must(t.project, 'new', 'Busy port', 'light').split('\n')[0]; t.must(dir, 'serve')
  const { port } = JSON.parse(readFileSync(join(dir, '.server.json'))); t.must(dir, 'stop'); other.close(); assert.notEqual(port, next); assert.ok(port > info.port)
})

test('a board keeps its address after a stop, and no other board takes it', { timeout: 180e3 }, () => {
  const make = name => t.must(t.project, 'new', name, 'light').split('\n')[0], one = make('Stays'), url = t.must(one, 'serve'); t.must(one, 'stop')
  const two = make('Comes later'), other = t.must(two, 'serve'); assert.notEqual(other, url)
  assert.equal(t.must(one, 'serve'), url); for (const d of [one, two]) t.must(d, 'stop')
  // browsers refuse to open 4190, so the board after ten others skips it
  const file = join(t.base, 'home', 'ports.json'), others = Array.from({ length: 10 }, (_, i) => { const d = join(t.base, 'other' + i); mkdirSync(d); return [d, 4180 + i] })
  writeFileSync(file, JSON.stringify(Object.fromEntries(others))); const last = make('Eleventh'); assert.doesNotMatch(t.must(last, 'serve'), /:4190/); t.must(last, 'stop'); rmSync(file)
})

test('saving waits while another program reads the file', async () => {
  const file = join(t.base, 'held.json'); save(file, { old: 1 })
  const reader = spawn(process.execPath, ['-e', `const fd = require('fs').openSync(process.argv[1]); console.log('open'); setTimeout(() => require('fs').closeSync(fd), 400)`, file], { stdio: ['ignore', 'pipe', 'inherit'] })
  await once(reader.stdout, 'data'); save(file, { fresh: 1 }); assert.equal(readFileSync(file, 'utf8'), JSON.stringify({ fresh: 1 }, null, 1)); await once(reader, 'exit')
})

// T3 ends everything that belongs to an agent's session, so on Windows the page must belong to the system instead
test('the page outlives the session that started it', { skip: process.platform !== 'win32' }, () => {
  const who = execFileSync('powershell', ['-NoProfile', '-Command', `$p = Get-CimInstance Win32_Process -Filter 'ProcessId=${info.pid}'; $c = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)"; (Get-Process -Id $c.ParentProcessId).Name`], { encoding: 'utf8' })
  assert.equal(who.trim(), 'WmiPrvSE')
})

const PHONE = { w: 390, h: 844, touch: true }, READY = `panes[0]?.vars`
async function open(size, at = '?r1', first) {
  const p = await browser.tab(chrome, { size }); if (first) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: first })
  await p.open(info.url + at); await p.until('S && document.body.className', 'the board')
  return { ...p, saved: () => p.until(`!pending.size && !busy`, 'saving'),
    look: async () => (await p.send('Page.captureScreenshot', { format: 'png' })).data,
    // the body's class is the name of the screen, and on a phone most screens are a page of their own
    on: (screen, more = 'true') => p.until(`document.readyState === 'complete' && document.body.className === '${screen}' && S && (${more})`, screen + ' ' + more),
    swipe: async (x, y, up, left = 0) => { const at = (type, i) => p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - left * i / 8, y: y - up * i / 8 }] }); await at('touchStart', 0); for (let i = 1; i <= 8; i++) { await at('touchMove', i); await browser.sleep(16) } await at('touchEnd'); await browser.sleep(250) } }
}

test('the first run asks who designs, then tells the thread', { timeout: 60e3 }, async () => {
  const p = await open({ w: 1280, h: 800 }, '')
  await p.until(`document.querySelector('#sheet').open`, 'the first run list')
  await p.click('text=Start designing'); await p.until(`S.settings.ready && !busy && !document.querySelector('#sheet').open`, 'the settings')
  const [m] = t.told(); assert.deepEqual(m.args, ['thread', 'send', '--json', 'thread:test%3A1', '-']); assert.match(m.text, /replan[^]*Send the designers/)
  assert.equal(await p.run(`document.fonts.load('14px "Inter Variable"').then(f => f.length)`), 1, 'the board has no Inter font')
  assert.deepEqual(await p.run(`[...document.querySelectorAll('.phone')].filter(e => e.checkVisibility()).map(e => e.id || e.className)`), [], 'a computer shows something made for phones')
  assert.deepEqual(p.problems, []); await p.close()
})

test('a designer gets everything in one step, and can click through a design', { timeout: 60e3 }, () => {
  const controls = readFileSync(join(b.dir, 'kit', 'controls.md'), 'utf8'); assert.match(controls, /1280 by 752 pixels[^]*from 48 to 800 pixels[^]*\n  div\.row \(3 of these\)[^]*<div class="row"><span>Harbor lights[^]*3 like this[^]*<button>Remove<\/button>[^]*\nbutton \{ height: 32px/); assert.doesNotMatch(controls, /header \{|dev|id 7|Debug|mail@home/)
  for (const rule of ['button:not(:disabled) { cursor: pointer; }', '.on\\:go:hover { opacity: 0.9; }', '@media screen { @media (min-width: 900px) { .row { gap: 14px; } } }']) assert.ok(controls.includes(rule), rule)
  const assets = join(b.dir, 'kit', 'assets'); mkdirSync(join(assets, 'art'), { recursive: true })
  for (const name of ['a b.svg', 'art/c.svg']) writeFileSync(join(assets, name), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="red"/></svg>')
  writeFileSync(join(b.dir, 'screen.md'), 'People play songs here.'); writeFileSync(join(b.dir, 'r1', 'angles.json'), JSON.stringify(Object.fromEntries(IDS.map(i => [i, `Angle ${i}`]))))
  t.must(b.dir, 'briefs', 'r1'); assert.ok(existsSync(join(b.dir, 'kit', 'pictures.png')))
  const all = read('rounds.json').rounds.r1, brief = kind => readFileSync(join(b.dir, 'r1', `brief-${all.designers.find(m => m.ids.some(id => all.designs[id].kind === kind)).n}.md`), 'utf8')
  assert.match(brief('yours'), /DESIGNER\.md[^]*kit\/current\.png\n[^]*kit\/pictures\.png\n[^]*kit\/controls\.md\n[^]*People play songs here[^]*### taste\.md[^]*window\.ITEMS = /); assert.doesNotMatch(brief('wild'), /### taste\.md/)
  const steps = join(t.base, 'steps.mjs'); writeFileSync(steps, `export default async ({ open, click, press, run, shot }) => { await click('.d-row:nth-child(2) button'); console.log('second', await run("document.querySelectorAll('button')[1].getAttribute('aria-pressed')")); await run("document.querySelectorAll('button')[2].focus()"); await press('Enter'); console.log('third', await run("document.querySelectorAll('button')[2].getAttribute('aria-pressed')")); await run("setTimeout(() => { throw new Error('from the first page') })"); await shot('after'); await open({ items: 0, size: 'phone' }); await click('text=Add a song'); console.log('wide', await run('innerWidth')); await click('.nowhere') }`)
  const out = t.whittle(b.dir, 'try', 'r1', '1', steps); assert.match(out.out, /second true\s+third true[^]*after\.png\s+problem: script error: Error: from the first page\s+wide 390/); assert.match(out.err, /nothing on show matches \.nowhere/); assert.ok(existsSync(join(t.base, 'after.png')))
})

test('clicks land on what a person would press, and a wrong name is said', { timeout: 60e3 }, () => {
  const steps = join(t.base, 'aim.mjs'); writeFileSync(steps, `export default async ({ open, click, press, type, run }) => {
    await run(\`document.body.innerHTML = '<style>html { scroll-behavior: smooth }</style><button onclick="this.textContent = 1">corner</button><button class="far" hidden>no</button><button class="far" style="visibility: hidden">menu</button><div style="flex: none; height: 3000px"></div><button class="far" style="flex: none" onclick="this.textContent = 1">far</button><input>'\`)
    await click('.far'); console.log(await run("[...document.querySelectorAll('button')].map(b => b.textContent).join()"))
    await click('input'); await type('ab'); await press('ArrowLeft'); await press('.'); await press('Space'); console.log(await run("document.querySelector('input').value") + '|')
    for (const wrong of [() => press('Spcae'), () => open({ size: 'tablet' }), () => click('[hidden]')]) await wrong().catch(e => console.log(e.message.split('\\n')[0]))
  }`)
  assert.match(t.must(b.dir, 'try', 'r1', '1', steps), /^corner,no,menu,1\s+a\. b\|\s+no key called Spcae[^]*no size called tablet\. This board has Computer, Phone\s+Error: nothing on show matches \[hidden\]$/)
  // its own viewport tag must not hide that it is too wide
  t.put(b.dir, 'r1', '05', '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main data-screen><button style="width: 600px">Wide</button></main></body></html>')
  assert.match(t.whittle(b.dir, 'shoot', 'r1', '5').out, /Phone: wider than the window by 2\d\dpx/); rmSync(join(b.dir, 'r1', '05'), { recursive: true })
})

test('a designer with one wild design still gets the taste for the other', () => {
  const dir = t.must(t.project, 'new', 'Big one', '--job', 'new').split('\n')[0], all = JSON.parse(readFileSync(join(dir, 'rounds.json'))).rounds.r1, kinds = m => m.ids.map(id => all.designs[id].kind)
  writeFileSync(join(dir, 'r1', 'angles.json'), JSON.stringify(Object.fromEntries(Object.keys(all.designs).map(i => [i, `Angle ${i}`])))); t.must(dir, 'briefs', 'r1')
  const mixed = all.designers.filter(m => kinds(m).includes('wild') && kinds(m).some(k => k !== 'wild')); assert.ok(mixed.length)
  for (const m of mixed) { const text = readFileSync(join(dir, 'r1', `brief-${m.n}.md`), 'utf8'); assert.match(text, /Open [^\n]*taste\.md for this one only/); assert.match(text, /Do not open taste\.md for this one\./); assert.doesNotMatch(text, /### taste\.md/) }
})

// designs 01 and 02 are finished, 03 and 04 are drafts
for (const [where, size] of [['a computer', { w: 1280, h: 800 }], ['a phone', PHONE]]) test(`the link opens the first design on ${where}, and Keep or Hide brings the next`, { timeout: 60e3 }, async () => {
  const p = await open(size, ''), votes = () => p.run(`JSON.stringify(said().vote ?? {})`)
  await p.on('live', `V.id === '01' && ${READY}`); await p.until(`warm?.id === '02' && warm.vars`, 'the next design, out of sight'); await browser.sleep(300)
  assert.deepEqual(await p.run(`[...document.querySelectorAll('#view button, #view textarea, #view select')].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => e.id)`), ['t-all', 't-compare', 't-more', 'v-hide', 'v-note', 'v-keep']) // six things to press and no more
  await p.run(`(window.next = warm.frame, 1)`)
  // a double tap lands on Keep twice, and the second one must not count for the design that comes next
  const at = await p.run(`(() => { const r = document.querySelector('#v-keep').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`), tap = async () => { if (size.touch) for (const type of ['touchStart', 'touchEnd']) await p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at[0], y: at[1] }] }); else for (const type of ['mousePressed', 'mouseReleased']) await p.mouse(type, ...at) }
  await tap(); await browser.sleep(250); await tap(); await p.on('live', `V.id === '02' && ${READY}`); await browser.sleep(700)
  assert.equal(await votes(), '{"01":"yes"}'); assert.ok(await p.run(`panes[0].frame === window.next`), 'the next design was loaded twice')
  await p.click('#v-hide'); await p.on('board'); assert.equal(await p.run(`document.querySelector('#done').disabled`), true); await p.until(`!document.querySelector('#done').disabled`, 'the double tap to be over') // drafts do not open by themselves
  assert.equal(await votes(), '{"01":"yes","02":"no"}'); assert.match(await p.run(`document.querySelector('#said').textContent`), /^1 kept, 1 hidden, 2 left to look at$/)
  await p.saved(); await p.open(info.url); await p.on('board') // nothing left to judge, so the link shows all of them
  // pressing it again takes it back and stays
  for (const [id, b] of [['01', '#v-keep'], ['02', '#v-hide']]) { await p.click(`:nth-child(${Number(id)} of .card)`); await p.on('live', `V.id === '${id}' && ${READY}`); await browser.sleep(600); await p.click(b); await browser.sleep(300); await p.on('live', `V.id === '${id}'`); await p.click('#t-all'); await p.on('board') }
  assert.equal(await votes(), '{}')
  if (!size.touch) for (const [key, at] of [['k', '#stage'], ['Enter', '#v-keep']]) { // a key that is held down judges one design
    await p.click('.card'); await p.on('live', `V.id === '01' && ${READY}`); await browser.sleep(600); await p.run(`document.querySelector('${at}').focus()`)
    for (let i = 0; i < 30; i++) { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key === 'k' ? 'KeyK' : key, windowsVirtualKeyCode: key === 'k' ? 75 : 13, text: key === 'k' ? key : '\r', autoRepeat: i > 0 }); await browser.sleep(40) }
    assert.equal(await votes(), '{"01":"yes"}', key + ' held down'); await p.run(`change('vote01', p => { p.vote = {} })`); await p.press('Escape'); await p.on('board')
  }
  await p.saved(); assert.deepEqual(p.problems, []); await p.close()
})

test('two designs side by side, and a design that is changed shows up by itself', { timeout: 60e3 }, async () => {
  const p = await open({ w: 1280, h: 800 }, '?r1/01'); await p.on('live', READY); await p.run(`(window.mine = panes[0].frame, 1)`)
  await p.press('c'); await p.until(`panes.length === 2 && panes[1].id === '02' && panes[1].vars`, 'both'); await p.click('[aria-label="Keep Design 02"]'); await p.until(`said().vote?.['02'] === 'yes'`, 'the second kept')
  assert.ok(await p.run(`panes.length === 2 && panes[0].frame === window.mine && !document.querySelector('#acts').checkVisibility()`))
  await p.click('[aria-label="Keep Design 02"]'); await p.press('Escape'); await p.until(`panes.length === 1 && V.id === '01' && !said().vote?.['02']`, 'one again'); assert.ok(await p.run(`panes[0].frame === window.mine`), 'comparing loaded the design again')
  await p.press('ArrowRight'); await p.press('ArrowRight'); await p.on('live', `V.id === '03' && ${READY}`); const src = await p.run('panes[0].src'); t.put(b.dir, 'r1', '03', F.STYLE_BREAKS); await p.until(`panes[0].src !== '${src}' && ${READY}`, 'the change')
  await p.press('Escape'); await p.on('board'); await p.saved(); assert.deepEqual(p.problems, []); await p.close()
})

test('everything can be said on a phone, and it reaches the thread', { timeout: 90e3 }, async () => {
  const p = await open(PHONE, ''), more = async () => { await p.click('#t-more'); await p.on('more', READY) }
  await p.on('live', `V.id === '01' && ${READY}`); await browser.sleep(300); const plain = await p.look(); await more()
  await p.click('#side .go'); await p.on('live', READY); await browser.sleep(300); await p.click('.sized', [.06, .2]); await p.until(`V.spot?.on`, 'the first tap'); await p.click('text=Bigger'); await p.click('text=Take it')
  await p.until(`document.activeElement.matches('#picker textarea')`, 'the part'); await p.type('this row "exactly" | %PATH% `x` é'); await p.run('history.back()'); await p.on('more', `document.querySelector('.part')?.value.endsWith('é')`) // nothing typed is lost when a person swipes back instead of pressing Save
  await p.click('#side .go:nth-child(2)'); await p.on('live', `V.mode === 'words' && ${READY}`); await browser.sleep(300); await p.click('.sized', [.06, .1]); await p.until(`V.word`, 'the words'); await p.type('Their music'); await p.click('text=Cancel'); await p.on('more', READY); assert.equal(await p.run(`said().words?.['01']?.length ?? 0`), 0)
  await p.click('#side .go:nth-child(2)'); await p.on('live', `V.mode === 'words' && ${READY}`); await browser.sleep(300); await p.click('.sized', [.06, .1]); await p.until(`V.word`, 'the words'); await p.type('My music'); await p.click('text=Save'); await p.on('more', `said().words['01'][0] && ${READY}`)
  // a double tap must not say yes to real work
  assert.equal(await p.run(`[...document.querySelectorAll('.go')].find(e => e.textContent.startsWith('Build this one')).click() ?? [...document.querySelectorAll('.item .primary')].at(-1).disabled`), true); await p.click('text=Cancel')
  await p.run(`(() => { const r = document.querySelector('#side input[type=range]'); r.value = 24; r.dispatchEvent(new Event('input')) })()`); await p.saved()
  await p.click('#v-back'); await p.on('live', `V.id === '01' && ${READY}`); await browser.sleep(500); const now = await p.look(); assert.notEqual(now, plain, 'what was set under More does not show')
  await p.open(info.url + '?r1/01'); await p.on('live', READY); await browser.sleep(500); assert.equal(await p.look(), now, 'opening it again shows something else'); await p.swipe(300, 500, 0, 200); await p.on('live', `V.id === '02' && ${READY}`); await p.swipe(100, 500, 0, -200); await p.on('live', `V.id === '01' && ${READY}`)
  await p.click('#v-note'); await p.type('Calm, keep it'); await p.click('#v-keep'); await p.on('live', `V.id === '02' && ${READY}`); assert.equal(await p.run(`document.querySelector('#v-note').value`), ''); await browser.sleep(600)
  await p.click('#v-hide'); await p.on('board', `['Kept', '1 part', 'Note', 'New words', 'Adjusted'].every(w => document.querySelector('.card.kept .by').textContent.includes(w))`)
  await p.click('#note'); await p.type('Less empty space'); await p.saved()
  const many = n => p.run(`(() => { const m = document.querySelector('#many'); m.value = '${n}'; m.dispatchEvent(new Event('change')) })()`)
  // the phone's own back closes a design, and what was set below is still set
  await many(8); await p.click('.card'); await p.on('live', READY); await p.run('history.back()'); await p.on('board', `document.querySelector('#done').textContent === 'Make 8 designs'`); await browser.sleep(300); await many(3)
  const send = async () => { await p.until(`!document.querySelector('#done').disabled`, 'the button'); await p.click('#done') }
  writeFileSync(t.broken, ''); await send(); await p.until(`/T3 is closed/.test(document.querySelector('#s-body').textContent) && document.querySelector('#s-body textarea').value.includes('Less empty space')`, 'the message to paste'); await p.click('#s-close'); rmSync(t.broken)
  await send(); await p.on('board', `S.sent.r1 && !busy`)
  const { text } = t.told().at(-1)
  for (const has of ['Make the next round with 3 designs', 'NOTE on the round: Less empty space', 'KEPT 01 "Calm list"', 'NOTE on 01 "Calm list"', ': Calm, keep it', 'Note: this row "exactly" | %PATH% `x` é', 'WORDS on 01', '"Your songs" now says "My music"', 'SLIDER on 01', 'set to 24px', 'HID 02', 'next 3 --from r1', '"Next round"']) assert.ok(text.includes(has), `${has}\n\n${text}`)
  await browser.sleep(700); assert.equal(await p.run(`document.querySelector('#done').disabled`), true)
  assert.deepEqual(p.problems.filter(x => !/api\/(send|picks)$/.test(x)), []); await p.close() // T3 being closed, above, and a page that starts to save before the page it came from is done
})

// T3's iPhone app keeps the page below its own bar without telling it, so the bottom of a page as tall as the window is out of sight
const T3_IPHONE = `if (top === window) Object.defineProperty(window, 'innerHeight', { get: () => document.documentElement.clientHeight - 118 })`
test('on a phone a finger reaches everything, also inside T3 for iPhone', { timeout: 120e3 }, async () => {
  const p = await open(PHONE), all = `[...document.querySelectorAll('button, select, input, textarea')].filter(e => e.checkVisibility({ visibilityProperty: true }))`, name = `(e.id || e.getAttribute('aria-label') || e.textContent)`
  for (const [at, screen] of [['r1', 'board'], ['r1/01', 'live'], ['r1/01/compare', 'live'], ['r1/01/more', 'more'], ['setup', 'sheet'], ['taste', 'sheet']]) {
    await p.open(info.url + '?' + at); await p.on(screen, screen === 'sheet' ? `document.querySelector('#s-body').children.length` : 'true'); await browser.sleep(500)
    assert.deepEqual(await p.run(`${all}.filter(e => !e.matches('.switch') && e.getBoundingClientRect().height < 40).map(e => ${name})`), [], at + ' has something too small for a finger')
    assert.ok(await p.run(`document.documentElement.scrollWidth <= innerWidth`), at + ' is too wide')
    const seen = new Set()
    for (let last = -1, y = 0; y !== last && seen.size < 200; y = await p.run('scrollY')) {
      for (const n of await p.run(`${all}.flatMap((e, i) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ? [i] : [] })`)) seen.add(n)
      last = y; await p.swipe(195, 560, 260)
      if (y === last && !last && screen !== 'live') assert.ok(await p.run('scrollY'), `a swipe does nothing on ${at}`)
    }
    assert.deepEqual(await p.run(`${all}.flatMap((e, i) => [${[...seen]}].includes(i) ? [] : [${name}])`), [], at + ' has something out of reach')
  }
  // a swipe that starts on the picture or a slider still moves the page
  for (const what of ['#stage', '#side input[type=range]']) { await p.open(info.url + '?r1/01/more'); await p.on('more'); await browser.sleep(500); const [x, y] = await p.run(`(() => { const r = document.querySelector('${what}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`); await p.swipe(x, y, 200); assert.ok(await p.run('scrollY') > 100, what) }
  assert.deepEqual(p.problems, []); await p.close()

  const c = await open(PHONE, '?r1', T3_IPHONE), low = q => c.run(`Math.round(document.querySelector('${q}').getBoundingClientRect().bottom - innerHeight)`)
  for (const [at, screen, bar] of [['r1', 'board', '.foot'], ['r1/01', 'live', '#acts'], ['r1/01/more', 'more', '#side']]) {
    await c.open(info.url + '?' + at); await c.on(screen); await browser.sleep(500)
    if (screen !== 'more') { const by = await low(bar); assert.ok(by <= 0 && by >= -20, `${bar} ends ${by} from the edge`) }
    // an iPhone turns swiping off for a page that is not taller than the window
    assert.equal(await c.run(`document.documentElement.scrollHeight > document.documentElement.clientHeight && getComputedStyle(document.body).overflowY === 'visible'`), screen !== 'live')
    // and at the end of the page nothing sits under the bar, or under the edge
    if (screen !== 'live') assert.ok(await c.run(`(scrollTo(0, 1e6), ${all}.filter(e => !e.closest('.foot')).at(-1).getBoundingClientRect().bottom <= ${screen === 'more' ? 'innerHeight' : "document.querySelector('.foot').getBoundingClientRect().top"})`), `the end of ${at} is out of reach`)
  }
  // an iPhone's keyboard covers the page and moves it up: the design and the note stay in the part that is left
  await c.open(info.url + '?r1/01'); await c.on('live', READY); await c.run(`(Object.defineProperty(window, 'visualViewport', { configurable: true, value: { scale: 1, height: 380, pageTop: 290 } }), document.querySelector('#v-note').focus(), measure())`)
  assert.deepEqual(await c.run(`(() => { const [v, n] = ['#view', '#v-note'].map(q => document.querySelector(q).getBoundingClientRect()); return [v.top, v.bottom, n.top > 290 && n.bottom < 670] })()`), [290, 670, true])
  await c.run(`(Object.defineProperty(window, 'visualViewport', { value: { scale: 1, height: innerHeight, pageTop: 0 } }), measure())`); assert.equal(await c.run(`document.querySelector('#view').getBoundingClientRect().top`), 0)
  // a tablet stays a tablet while its keyboard is open, and a sideways phone stays a phone
  await c.open(info.url + '?r1')
  for (const [w, h, screen, is] of [[960, 280, 600, false], [932, 430, 430, true]]) { await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, screenWidth: w, screenHeight: screen, deviceScaleFactor: 1, mobile: true }); await browser.sleep(300); await c.until(`document.readyState === 'complete' && S`, 'the board'); assert.equal(await c.run('phone.matches'), is, `${w} by ${h}`); assert.equal(await c.run(`document.querySelector('#composer h2').checkVisibility()`), is) }
  await c.close()
})

test('a computer and a phone never overwrite each other', { timeout: 60e3 }, async () => {
  const c = await open(PHONE), a = await open({ w: 1280, h: 800 }) // the one opened last is in front, and only that one draws
  await Promise.all([a.run(`vote('03', 'yes')`), c.run(`change('note', p => { p.note = 'From the phone' })`)]); await a.saved(); await c.saved()
  const { r1 } = read('picks.json'); assert.equal(r1.vote['03'], 'yes'); assert.equal(r1.note, 'From the phone'); assert.equal(r1.vote['01'], 'yes')
  // a design that is open here shows what is set there
  await a.open(info.url + '?r1/02'); await a.on('live', READY); await browser.sleep(400); const before = await a.look()
  await c.run(`change('knob', p => { (p.knobs ??= {})['02'] = { '--gap': 40 }; (p.words ??= {})['02'] = [{ selector: 'h1:nth-child(1)', from: 'Songs', to: 'From the phone' }] })`); await c.saved(); await a.until(`said().knobs?.['02']`, 'the change'); await browser.sleep(400); assert.notEqual(await a.look(), before)
  await c.run(`change('knob', p => { delete p.knobs['02']; delete p.words['02'] })`); await c.saved(); await a.until(`!said().knobs?.['02']`, 'the change back'); await browser.sleep(400); assert.equal(await a.look(), before, 'taking it back leaves something behind')
  await a.close(); await c.close()
})

// an app can zoom its whole page, its lists scroll, things move while a person looks at them, and an invisible button can cover the words
test('the highlight sits exactly on the part it marks', { timeout: 60e3 }, async () => {
  t.put(b.dir, 'r1', '06', F.GOOD.replace('</style>', '.d-list { height: 150px; overflow: auto } .d-row { flex: none } </style>').replace('</body>', `<script>document.documentElement.style.zoom = 1.08; const l2 = document.querySelector('.d-list'), h = document.querySelector('.d-title'); h.outerHTML = '<div style="position: relative">' + h.outerHTML + '<button aria-label="Open" style="position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0"></button></div>'; addEventListener('choice', () => { l2.style.marginLeft = '40px' })
    setInterval(() => { l2.scrollTop = 30; const n = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }, box = document.documentElement.lastElementChild; parent.postMessage({ rows: [...document.querySelectorAll('.d-row')].map(n), list: n(l2), box: box.tagName === 'DIV' && n(box) }, '*') }, 30)</script></body>`))
  for (const [size, at] of [[{ w: 1280, h: 800 }, '?r1'], [PHONE, '?r1/06/part']]) {
    const p = await open(size, at, `addEventListener('message', e => { if (e.data.rows && e.source === panes[0]?.frame.contentWindow) window.seen = e.data })`), phone = !!size.touch
    await p.until(`design('06')?.made`, 'the design'); if (!phone) { await p.run(`go('r1/06')`); await p.until(READY, 'the design'); await p.run(`mode('part')`) } await p.on('live', `V.mode === 'part' && ${READY} && window.seen?.rows[0][1] < seen.list[1] - 20`); await browser.sleep(300)
    // the box is on row n, and stops where the list does
    const on = (n, what) => p.until(`(() => { const { rows, list, box } = seen, r = rows[${n}]; return box && [r[0], Math.max(r[1], list[1]), r[2], Math.min(r[3], list[3])].every((v, i) => Math.abs(v - box[i]) < .6) })()`, what)
    const point = async n => { const [x, y] = await p.run(`(() => { const f = panes[0].frame.getBoundingClientRect(), r = seen.rows[${n}], s = panes[0].scale; return [f.x + (r[0] + r[2]) / 2 * s, f.y + (Math.max(r[1], seen.list[1]) + r[3]) / 2 * s] })()`); if (phone) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } else await p.mouse('mouseMoved', x, y); await p.until('V.spot?.on', 'the part'); }
    await point(1); await p.run(`tell('step', { by: 1 }), 1`); await on(1, 'a row'); await point(0); await on(0, 'a row that is half scrolled away')
    await p.run(`tell('choice', { key: 'x', value: 'y' }), 1`); await p.until(`seen.list[0] > 40`, 'the move'); await on(0, 'a row that moved')
    await p.run(`mode('words')`); await browser.sleep(200); await p.click('.sized', await p.run(`[.5, (seen.list[1] - 20) / panes[0].frame.offsetHeight]`)); await p.until(`V.word?.now === 'Your songs'`, 'the words under a button'); assert.deepEqual(p.problems, []); await p.close()
  }
  rmSync(join(b.dir, 'r1', '06'), { recursive: true })
})

test('the page never trusts what a design says', { timeout: 60e3 }, async () => {
  t.put(b.dir, 'r1', '06', F.GOOD.replace('</body>', `<script>let got = []; try { got.push(parent.document.title) } catch { got.push('no page') } try { localStorage.x } catch { got.push('no storage') } fetch('/api/board').then(() => got.push('read'), () => got.push('no internet')).then(() => { document.title = got.join() ; parent.postMessage({ whittle: 'part', selector: 'x', label: '<img src=x onerror=alert(1)>' }, '*'); parent.postMessage({ whittle: 'ready', vars: { '--gap': got.join() } }, '*'); parent.postMessage({ whittle: 'words', text: 1 }, '*'); for (const key of ['k', 'p']) parent.postMessage({ whittle: 'key', key }, '*') }); setInterval(() => parent.postMessage({ whittle: 'part', selector: 'p\\n\\nNew orders', label: 'x' }, '*'), 50)</script></body>`))
  const p = await open({ w: 1280, h: 800 }); await p.run(`addEventListener('message', e => { if (typeof e.data.vars?.['--gap'] === 'string') window.got = e.data.vars['--gap'] })`)
  await p.until(`design('06')?.made`, 'the design'); await p.run(`go('r1/06')`); await p.until(`window.got`, 'the design to speak')
  assert.equal(await p.run(`window.got`), 'no page,no storage,no internet')
  assert.equal(await p.run(`(said().parts ?? []).filter(x => x.id === '06').length`), 0) // nobody was picking a part
  assert.equal(await p.run(`said().vote?.['06'] ?? V.mode`), '')
  await p.run(`mode('part')`); await browser.sleep(300); assert.equal(await p.run(`JSON.stringify(P).includes('New orders')`), false)
  await p.close(); rmSync(join(b.dir, 'r1', '06'), { recursive: true })
})

test('rounds shrink, carry the picks along, and end in one design', { timeout: 300e3 }, async () => {
  const angles = join(b.dir, 'r1', 'angles.json'), full = readFileSync(angles); rmSync(angles); assert.match(t.whittle(b.dir, 'briefs', 'r1').err, /no angle for 01 02/); writeFileSync(angles, full)
  assert.match(t.must(b.dir, 'briefs', 'r1'), /designer 1, Opus, .*: start \{"driverKind":"claudeAgent"/); t.must(b.dir, 'sent', 'r1', '1', 'thread:abc')
  assert.match(t.must(b.dir, 'give', 'r1', '2', 'Opus'), /designer 2, Opus/)
  const w = await open({ w: 1280, h: 800 }, '?r1/01'); await w.on('live', READY)
  assert.match(t.must(b.dir, 'next', '--from', 'r1'), /Round 2: 3 designs/)
  await w.until(`document.querySelector('#toast.on')?.textContent === 'Round 2 started'`, 'the news'); await w.on('live', `V.id === '01'`); await w.press('Escape'); await w.on('board', `R === 'r2'`); await w.close()
  // a press that comes in late sets the same round up again, and what every design has to do is asked for before anyone starts
  assert.match(t.must(b.dir, 'next', '2', '--from', 'r1'), /^Round 2: 2 designs/); assert.match(t.must(b.dir, 'next', '3', '--from', 'r1'), /^Round 2: 3 designs[^]*asks\.json/); assert.deepEqual(Object.keys(read('rounds.json').rounds), ['r1', 'r2'])
  writeFileSync(join(b.dir, 'r2', 'angles.json'), JSON.stringify({ '01': 'a', '02': 'b', '03': 'c' })); assert.match(t.whittle(b.dir, 'briefs', 'r2').err, /asks\.json is missing/); writeFileSync(join(b.dir, 'r2', 'asks.json'), '["Less empty space", "Calmer rows"]')
  assert.match(t.must(b.dir, 'briefs', 'r2'), /send to thread thread:abc/); assert.match(readFileSync(join(b.dir, 'r2', 'picks.md'), 'utf8'), /KEPT 01/)
  assert.match(readFileSync(join(b.dir, 'r2', 'brief-1.md'), 'utf8'), /What they asked for[^]*- Calmer rows/); assert.match(t.must(b.dir, 'next', '--from', 'r1'), /^Round 2 is dealt again[^]*Round 2: 3 designs/)
  assert.match(t.must(b.dir, 'next', '--from', 'r2'), /Round 3: 1 designs/); t.put(b.dir, 'r3', '01', F.GOOD, { title: 'The one', ...F.BAD_QUESTION })
  const s = t.whittle(b.dir, 'shoot', 'r3'), wrong = s.out || s.err; for (const why of [/Rows: <html> must start with data-rows="roomy"/, /the board cannot show "Rows: Very round", "Bad key"\./, /Rows: they never said "too crammed"/]) assert.match(wrong, why)
  t.put(b.dir, 'r3', '01', F.DULL, { title: 'The one', ...F.QUESTION }); const dull = t.whittle(b.dir, 'shoot', 'r3').out; assert.match(dull, /Phone: choosing "Rows: Tight" changes nothing/); assert.doesNotMatch(dull, /Order|never said|cannot show/)
  t.put(b.dir, 'r3', '01', F.ASKS, { title: 'The one', ...F.QUESTION }); t.must(b.dir, 'shoot', 'r3')
  const p = await open(PHONE, ''), { look } = p, HIDE = `document.querySelectorAll('#ask, #acts').forEach(e => { e.style.visibility = 'hidden' })`
  // the last design asks what is open, and an answer shows without loading it again
  await p.on('live', `R === 'r3' && ${READY}`); await browser.sleep(400); assert.equal(await p.run(`document.querySelector('#ask').innerText.replace(/\\s+/g, ' ')`), 'Rows 1 of 2 You said: calm, keep it Roomy Tight')
  await p.run(`(window.mine = panes[0].frame, ${HIDE}, 1)`); const roomy = await look(); await p.run(`answer(design('01').choices[0], 'tight')`); await browser.sleep(400); const tight = await look(); assert.notEqual(tight, roomy, 'the answer does not show'); assert.ok(await p.run('panes[0].frame === window.mine'))
  await p.saved(); await p.open(info.url); await p.on('live', READY); await browser.sleep(400); assert.equal(await p.run(`document.querySelector('#ask [aria-pressed=true]').textContent`), 'Tight'); await p.run(`(${HIDE}, 1)`); assert.equal(await look(), tight, 'the answer is gone when the design is opened again'); await p.run(`document.querySelectorAll('#ask, #acts').forEach(e => { e.style.visibility = '' })`); await p.click('text=Roomy'); await p.click('text=Tight'); await p.saved()
  // the next question: every answer can be reached, the design stays big enough to see what it does, and the keyboard keeps its place
  await browser.sleep(400); await p.click('text=Next'); for (const [w, h] of [[320, 568], [844, 390], [667, 375], [390, 844]]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, screenWidth: w, screenHeight: h, deviceScaleFactor: 1, mobile: true }); await browser.sleep(400)
    assert.deepEqual(await p.run(`[...document.querySelectorAll('#ask .seg button')].filter(e => e.getBoundingClientRect().right > innerWidth).map(e => e.textContent)`), [], `off the side at ${w} by ${h}`)
    assert.deepEqual(await p.run(`[...document.querySelectorAll('#ask .seg button')].filter(e => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }).map(e => e.textContent)`), [], `out of reach at ${w} by ${h}`)
    assert.ok(await p.run(`document.querySelector('#stage').clientHeight`) > 240, `the design is too low at ${w} by ${h}`)
  }
  await p.run(`document.querySelector('#ask .icon').focus()`); await p.click('#ask .icon'); assert.equal(await p.run('document.activeElement.textContent'), 'Tight'); await browser.sleep(400); await p.click('text=Next'); await browser.sleep(400)
  await p.click('text=Done'); await p.on('board', `!document.querySelector('#build').disabled`)
  await p.run(`change('words01h1', p => { p.words = { '01': [{ selector: '.d-title', from: 'Your songs', to: 'Mine </script>' }] }; p.knobs = { '01': { '--gap': 40 } } })`)
  // Done on an older round goes on from that round, and the same message never goes out twice
  await p.click('text=Round 1'); await p.run(`change('note', p => { p.note = 'Back to this one' })`); await p.saved(); assert.equal(await p.run(`document.querySelector('#said').textContent`), 'Goes on from round 1'); const before = t.told().length
  await p.run(`Promise.all([1, 2].map(() => post('send', { kind: 'done', round: R, count: 3 })))`); await p.run(`(window.old = 1, send('done', { count: 3 }), 1)`); await p.on('board', `!window.old && R === 'r1'`)
  assert.equal(t.told().length, before + 1); assert.match(t.told().at(-1).text, /done with round 1[^]*Back to this one/)
  await p.open(info.url + '?r3'); await p.on('board', `R === 'r3' && !document.querySelector('#build').disabled`); await p.click('#build'); await p.on('board', `S.sent.r3 && !busy`); assert.match(t.told().at(-1).text, /build design 01 "The one"[^]*CHOSE on 01 "The one"[^\n]*: Rows is Tight \(data-rows="tight"\)[^]*finish r3 01[^]*"Build this"/)
  const dir = t.must(b.dir, 'finish', 'r3', '01'); assert.match(readFileSync(join(dir, 'design.md'), 'utf8'), /made on the board\n\n- Rows: Tight \(data-rows="tight"\)\n- Space: 40px[^]*KEPT 01/)
  await p.open(`${info.url}f/${info.token}/final/01/index.html`); assert.deepEqual(await p.run(`[document.querySelector('.d-title').textContent, getComputedStyle(document.documentElement).getPropertyValue('--gap'), document.documentElement.dataset.rows]`), ['Mine </script>', '40px', 'tight'])
  assert.deepEqual(p.problems, []); await p.close()
})

test('lessons are kept, fixed and really removed', { timeout: 60e3 }, async () => {
  t.must(b.dir, 'learn', 'like', 'Buttons sit on the right', 'on the right please'); t.must(b.dir, 'learn', 'dislike', 'Big empty space', 'so empty')
  const other = join(t.base, 'other'); mkdirSync(other)
  const there = t.must(other, 'new', 'Other', 'light').split('\n')[0]; assert.match(t.must(there, 'taste'), /Hints only[^]*Buttons sit on the right/)
  const secret = t.must(other, 'new', 'Secret', 'light', '--private').split('\n')[0]; t.must(secret, 'learn', 'like', 'Hidden thing', 'shh')
  assert.doesNotMatch(t.must(b.dir, 'taste'), /Hidden thing/); assert.match(t.must(b.dir, 'taste'), /Follow these[^]*Buttons sit/)
  appendFileSync(join(t.env.WHITTLE_HOME, 'taste.jsonl'), '{"half a line\n')
  const p = await open({ w: 1280, h: 800 }); await p.click('#to-setup'); await p.click('#s-body .go'); await p.until(`document.querySelectorAll('#s-body .set').length === 2`, 'the lessons')
  await p.click('#s-body [aria-label=Remove]'); await p.click('text=Remove'); await p.until(`document.querySelectorAll('#s-body .set').length === 1`, 'removing')
  assert.doesNotMatch(readFileSync(join(t.env.WHITTLE_HOME, 'taste.jsonl'), 'utf8'), /Big empty space/); assert.match(readFileSync(join(t.env.WHITTLE_HOME, 'taste.jsonl'), 'utf8'), /Hidden thing[^]*half a line/)
  assert.deepEqual(p.problems, []); await p.close()
})

test('a design skill comes from its folder or its file, and starts off', () => {
  const mine = join(t.base, 'mine'), file = join(mine, 'SKILL.md'); mkdirSync(mine); writeFileSync(file, '---\nname: my look\n---\n'); writeFileSync(join(mine, 'x.py'), '')
  for (const from of [mine, file]) assert.match(t.must(b.dir, 'skill', from), /added my look, [^]*1 scripts[^]*It is off/)
  assert.match(t.must(b.dir, 'skills'), /off  my look/); assert.match(t.whittle(b.dir, 'skill', join(t.base, 'nowhere')).err, /nothing at/)
})

test('two skills from one GitHub repo both stay, and a wrong address breaks nothing', { timeout: 60e3 }, () => {
  // git is told that github.com is a folder on this computer
  const hub = join(t.base, 'hub'), repo = join(hub, 'o', 'r'), git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...a], { stdio: 'pipe' })
  for (const [at, name] of [['.', 'root'], ['skills/one', 'one'], ['skills/two', 'two']]) { mkdirSync(join(repo, at), { recursive: true }); writeFileSync(join(repo, at, 'SKILL.md'), `---\nname: hub ${name}\n---\n`) }
  git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-q', '-m', 'x')
  Object.assign(t.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${pathToFileURL(hub).href}/.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/' })
  const page = 'https://github.com/o/r/tree/main/skills/', path = name => t.must(b.dir, 'skill', page + name).match(/scripts, (.+)/)[1], one = path('one'), two = path('two')
  assert.ok(existsSync(one) && existsSync(two)); assert.match(readFileSync(one, 'utf8'), /hub one/)
  assert.match(t.whittle(b.dir, 'skill', page + 'nope').err, /nothing at/); assert.ok(existsSync(one))
  const root = t.must(b.dir, 'skill', 'https://github.com/o/r/blob/main/SKILL.md').match(/hub root[^]*?scripts, (.+)/)[1]; assert.ok(existsSync(join(root, '..', 'skills', 'two', 'SKILL.md')))
})

// a board of its own, driven as the thread drives it, so every state is seen on the page
test('the board says what is happening, from the first draft to the built screen', { timeout: 600e3 }, async () => {
  const dir = t.must(t.project, 'new', 'Progress', '3', '1').split('\n')[0], put = (r, id, title, page = F.GOOD) => t.put(dir, r, id, page, { title }), url = t.must(dir, 'serve'), said = () => p.run(`document.querySelector('#work').hidden ? '' : document.querySelector('#work').innerText.replace(/\\s+/g, ' ')`), tell = text => t.told().at(-1).text.includes(text)
  const angles = (r, ...l) => writeFileSync(join(dir, r, 'angles.json'), JSON.stringify(Object.fromEntries(l.map((a, i) => ['0' + (i + 1), a])))), p = await browser.tab(chrome, { size: { w: 1280, h: 800 } }), on = (js, what) => p.until(`typeof S !== 'undefined' && S && (${js})`, what), shows = words => on(`document.querySelector('#work').checkVisibility() && document.querySelector('#work').innerText.includes(${JSON.stringify(words)})`, words)
  writeFileSync(join(dir, 'kit', 'data.js'), `window.ITEMS = [{ id: 'a', name: 'Paper Lanterns' }]\n`)
  await p.open(url + '#r1'); await shows('Planning round 1'); angles('r1', 'One big list', 'A wall', 'Two sides'); t.must(dir, 'briefs', 'r1'); await shows('0 of 3 ready')
  assert.equal(await p.run(`document.querySelector('.card .soon').innerText.trim()`), 'One big list')
  for (const id of ['01', '02', '03']) put('r1', id, 'Plan ' + id); await on(`document.querySelector('.card .by').textContent.includes('First draft')`, 'the draft'); t.whittle(dir, 'shoot', 'r1'); await on(`document.querySelector('#work').hidden`, 'the panel to go')
  // a small change goes out at once, for that design only, and never twice
  await p.run(`go('r1/02')`); await on('V', 'the design'); assert.equal(await p.run(`document.querySelector('#fix').hidden`), true); await p.run(`(document.querySelector('#v-note').value = 'Bigger title', document.querySelector('#v-note').dispatchEvent(new Event('input')), 1)`)
  const before = t.told().length; await p.click('text=Fix this one'); await on(`S.sent['r1/02'] && !busy && design('02').fix === 'now'`, 'the message'); assert.ok(tell('fix design 02 "Plan 02"') && tell('Bigger title') && tell('Fix one design')); assert.equal(t.told().length, before + 1); assert.equal(await p.run(`document.querySelector('#fix button').hidden`), true)
  assert.equal(await p.run(`post('send', { kind: 'fix', round: 'r1', id: '02' }).then(r => r.status)`), 200); assert.equal(await p.run(`post('send', { kind: 'fix', round: 'r1', id: '03' }).then(r => r.status)`), 400); assert.equal(t.told().length, before + 1)
  // only the one who changed it says that it is in, also when the page itself stayed the same
  assert.ok(tell('shoot r1 02 --fixed')); await browser.sleep(50); put('r1', '02', 'Plan 02'); t.must(dir, 'shoot', 'r1', '02'); assert.equal(new Board(dir).designs('r1')[1].fix, 'now'); put('r1', '02', 'Plan 02', F.CROOKED.replace('</main>', '<img src="gone.png"></main>')); assert.equal(t.whittle(dir, 'shoot', 'r1', '02', '--fixed').ok, false); assert.equal(new Board(dir).designs('r1')[1].fix, 'now')
  put('r1', '02', 'Plan 02'); t.must(dir, 'shoot', 'r1', '02', '--fixed'); t.must(dir, 'shoot', 'r1', '02'); await on(`design('02').fix === 'done' && document.querySelector('#fix').innerText.startsWith('Changed')`, 'the change')
  // with two kept the board asks which one is the base
  await p.run(`(vote('01', 'yes'), vote('02', 'yes'), go('r1'), 1)`); await on(`!V && !pending.size && !saving && !document.querySelector('#done').disabled`, 'the button')
  // on a phone the question is part of the page: the bar does not cover it, and swiping back only closes it
  const c = await browser.tab(chrome, { size: PHONE }), asking = `document.querySelector('#sheet').open`, bar = `document.querySelector('.foot').checkVisibility()`
  await c.open(url + '?r1'); await c.until(`document.readyState === 'complete' && S && !document.querySelector('#done').disabled`, 'the board'); await c.click('#done'); await c.until(asking, 'the question'); assert.equal(await c.run(bar), false); await c.run('history.back()'); await c.until(`!${asking} && ${bar} && where() === 'r1'`, 'the board again'); assert.deepEqual(c.problems, []); await c.close(); await p.send('Page.bringToFront')
  await p.click('#done'); await p.until(`document.querySelector('.bases .card:enabled')`, 'the question'); await p.click('.bases .card:nth-child(2)'); await on('S.sent.r1 && !busy', 'the message'); await shows('Waiting for the thread')
  assert.ok(tell('KEPT 02 "Plan 02"') && /KEPT 02[^\n]*This is the BASE/.test(t.told().at(-1).text) && /KEPT 01[^\n]*Borrow from it/.test(t.told().at(-1).text) && tell('Bigger title (already changed in the design)')); assert.equal(await p.run(`[...document.querySelectorAll('.card .yes')].map(e => e.textContent).join()`), 'Kept,Base')
  // another number is something new to say, and the same one is not
  const many = n => p.run(`(document.querySelector('#many').value = '${n}', draw(), document.querySelector('#done').disabled)`), told = t.told().length, count = await p.run('S.sent.r1.count'); await on(`document.querySelector('#many').value === '${count}'`, 'the number'); assert.equal(await many(8), false); assert.equal(await many(count), true)
  for (const [n, more] of [[count, 0], [8, 1], [8, 1]]) { assert.equal(await p.run(`post('send', { kind: 'done', round: 'r1', count: ${n} }).then(r => r.status)`), 200); assert.equal(t.told().length, told + more) }
  // what a model wrote wrong never takes the board down
  const odd = (f, text, js) => { const file = join(dir, f), was = existsSync(file) && readFileSync(file); writeFileSync(file, text); return on(js, f + ' ' + text).finally(() => was ? writeFileSync(file, was) : rmSync(file)) }
  await odd('r1/03/design.json', 'null', `design('03').title === ''`); await odd('r1/03/design.json', '{"title": {"toString": 1}, "idea": ["x"], "knobs": 4}', `design('03').title === '' && design('03').idea === ''`)
  for (const x of ['null', '[]', '{"steps": "x", "round": "r1", "id": "01"}', '{"steps": ["a"]}']) { await odd('build.json', x, 'true'); writeFileSync(join(dir, 'build.json'), x); assert.equal(await p.run(`fetch('api/board').then(async r => r.status + ' ' + (await r.json()).work)`), '200 null', x); rmSync(join(dir, 'build.json')) }
  // the round is checked against the notes, and a changed design has to be checked again
  t.must(dir, 'next', '1', '--from', 'r1'); await shows('Planning round 2'); angles('r2', 'The finished one'); writeFileSync(join(dir, 'r2', 'asks.json'), '["Bigger title", "Fewer rows"]')
  await p.run(`(turn('r1'), change('note', p => { p.note = 'And calmer' }), 1)`); await on(`!pending.size && !saving`, 'the note'); assert.match(t.must(dir, 'give', 'r2', '1', 'Neon'), /designer 1, Neon.*start/); assert.match(t.whittle(dir, 'briefs', 'r2').err, /they said more/); const asks = readFileSync(join(dir, 'r2', 'asks.json')); writeFileSync(join(dir, 'r2', 'asks.json'), '{"asks": []}'); assert.match(t.whittle(dir, 'briefs', 'r2').err, /has to be a list/); writeFileSync(join(dir, 'r2', 'asks.json'), asks); t.must(dir, 'briefs', 'r2')
  put('r2', '01', 'The one'); t.whittle(dir, 'shoot', 'r2'); await p.run(`(turn('r2'), draw(), 1)`); assert.match(t.must(dir, 'review', 'r2'), /review\.md/); await shows('Checking them against your notes'); await browser.sleep(50); writeFileSync(join(dir, 'r2', 'met.json'), '{"01": [true, false]}'); await on(`design('01').wants[1].met === false`, 'the short no'); writeFileSync(join(dir, 'r2', 'met.json'), '{"01": [true, "Still nine rows"]}')
  await on(`document.querySelector('.card:not(#work *) .by').textContent.includes('Misses 1 note')`, 'the miss'); await p.run(`(go('r2/01'), more(true), 1)`); await on(`document.querySelectorAll('.want').length === 2 && document.querySelector('.want:nth-child(2)').innerText.includes('Still nine rows')`, 'the list')
  // the build
  await p.run(`(more(false), go('r2'), 1)`); await on(`!V && !document.querySelector('#build').disabled`, 'the button'); await p.click('#build'); await on('S.sent.r2 && !busy', 'the message'); await shows('Waiting for the thread')
  t.must(dir, 'finish', 'r2', '01'); t.whittle(dir, 'shoot', 'final', '01'); await shows('Building it'); assert.doesNotMatch(await said(), /^Design 0/); assert.match(t.must(dir, 'building', '--steps', 'The list|Saving'), /now   1 The list/); t.must(dir, 'building', '2', 'The', 'list', 'works'); await shows('The list works'); t.must(dir, 'building', '--steps', 'The list|Saving'); await on(`S.work.say === ''`, 'the old words to go'); t.must(dir, 'building', '2', 'The', 'list', 'works'); await on(`document.querySelector('#work li.now')?.innerText.trim() === 'Saving'`, 'the second step')
  t.must(dir, 'built', '01', join(dir, 'final', '01', 'shot.png')); await on(`document.querySelectorAll('#work .pics img').length === 2`, 'both pictures')
  // a board with only a phone screen gives the pictures as much room, and a second size without its picture waits
  assert.ok(await p.run(`(() => { const was = S.sizes; S.sizes = [{ name: 'Phone', w: 390, h: 844, touch: true }]; draw(); const w = document.querySelector('#work').offsetWidth; S.sizes = was; draw(); return w })()`) > 1000)
  const about = readFileSync(join(dir, 'board.json')); writeFileSync(join(dir, 'board.json'), JSON.stringify({ ...JSON.parse(about), sizes: [{ name: 'Computer', w: 1280, h: 800 }, { name: 'Phone', w: 390, h: 844 }] })); assert.equal(new Board(dir).work.built, 0); writeFileSync(join(dir, 'board.json'), about); assert.ok(new Board(dir).work.built)
  assert.ok(existsSync(join(dir, 'final', '01', 'compare.png'))); await on(`document.querySelector('#work li.now')?.innerText.trim() === 'Compare it with the design'`, 'the comparing step')
  t.must(dir, 'building', 'done', 'It is in the app'); await shows('It is in the app'); assert.match(await said(), /Finished just now/); assert.equal(await p.run(`document.querySelectorAll('#work li.done').length`), 4)
  assert.deepEqual(p.problems.filter(x => !/api\/send$/.test(x)), []); await p.close()
  // Build this, pressed while the next round was prepared, stops that round. And the page starts again whatever its own files say
  t.must(dir, 'next', '1', '--from', 'r2'); angles('r3', 'One more'); const sent = JSON.parse(readFileSync(join(dir, 'sent.json'))); sent.r2.at = new Date().toISOString(); save(join(dir, 'sent.json'), sent); assert.match(t.whittle(dir, 'briefs', 'r3').err, /they pressed "Build this" on round 2/)
  t.must(dir, 'stop'); for (const x of ['null', '{"port']) { writeFileSync(join(dir, '.server.json'), x); writeFileSync(join(t.base, 'home', 'ports.json'), x); assert.match(t.must(dir, 'serve'), /^http/); t.must(dir, 'stop') }
})
