// A small fake app, a fake t3 command that writes down what it is told, and designs that are right or wrong on purpose.
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const TOOL = join(dirname(dirname(fileURLToPath(import.meta.url))), 'whittle.mjs')
const APP = `<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"><title>Shelf</title><style>
:root { --bg: #18181b; --panel: #27272a; --line: #3f3f46; --text: #fafafa; --soft: #a1a1aa; --accent: #2563eb }
* { box-sizing: border-box; margin: 0 } body { height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 14px/20px Arial, sans-serif }
header { height: 48px; padding: 0 16px; display: flex; align-items: center; border-bottom: 1px solid var(--line) } #screen { flex: 1; min-height: 0; overflow: auto }
button { height: 32px; min-height: 32px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--text); font: inherit }
.row { display: flex; align-items: center; gap: 12px; padding: 10px 16px } .row span { flex: 1 }
button:not(:disabled) { cursor: pointer } .on\\:go:hover { opacity: .9 } @media screen { @media (min-width: 900px) { .row { gap: 14px } } }
</style></head><body><header>Shelf</header><div id="screen"><div class="list on:go"></div></div><script>document.querySelector('.list').innerHTML = '<div class="row" style="display: none">Old</div>' + ['Harbor lights', 'Quiet field', 'Night train'].map(n => '<div class="row"><span>' + n + '</span><button>Remove</button><i class="dev">id 7</i><p style="display: none">mail@home</p></div>').join('') + '<button class="dev">Debug</button>'</script></body></html>`

export const ITEMS = ['Harbor lights', 'Quiet field', 'Night train', 'Paper boats']
const page = (css, body, js = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>x</title><link rel="stylesheet" href="../../kit/app.css"><style>${css}</style></head><body><main data-screen>${body}</main><script src="../../kit/frame.js"></script><script src="../../kit/data.js"></script><script>${js}</script></body></html>`
const LIST = `const l = document.querySelector('.d-list'); l.innerHTML = ITEMS.map((i, n) => '<div class="d-row"><span>' + i.name + '</span><button aria-pressed="' + !n + '">Play</button></div>').join('') || '<p>Songs you add show up here.</p><button>Add a song</button>'; l.onclick = e => { const b = e.target.closest('button'); if (b) for (const x of l.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b) }`
export const GOOD = page(':root { --gap: 12px } .d-title { padding: 16px 16px 8px; font-size: 20px; line-height: 28px } .d-list { padding: 0 16px } .d-row { display: flex; align-items: center; gap: var(--gap); min-height: 48px } .d-row span { flex: 1 } .d-row button { height: 44px; min-height: 44px }', '<h1 class="d-title">Your songs</h1><div class="d-list"></div>', LIST)
// one row starts 3 pixels off
export const CROOKED = GOOD.replace('</style>', '.d-row:nth-child(2) { padding-left: 3px } </style>').replace('Your songs', 'Songs')
// the last design with an open question. In the wrong one the page starts without an answer, and the second answer does nothing
const ROWS = { name: 'Rows', why: 'calm, keep it', key: 'rows', options: [{ name: 'Roomy', value: 'roomy' }, { name: 'Tight', value: 'tight' }] }
export const QUESTION = { choices: [ROWS, { name: 'Order', key: 'order', options: ['By name', 'By date', 'Most played', 'Last added', 'Longest first'].map((name, i) => ({ name, value: 'o' + i })) }] }
export const BAD_QUESTION = { choices: [{ ...ROWS, why: 'too crammed', options: [...ROWS.options, { name: 'Very round', value: 'very_round' }] }, { name: 'Bad key', key: 'a b"', options: ROWS.options }] }
export const ASKS = GOOD.replace('<html lang="en">', '<html lang="en" data-rows="roomy" data-order="o0">').replace('</style>', ':root[data-rows=tight] .d-list { width: 50%; background: #2563eb } ' + [1, 2, 3, 4].map(n => `:root[data-order=o${n}] .d-title { padding-left: ${16 + n * 20}px } `).join('') + '</style>')
// something that never stops moving does not hide an answer that changes nothing
export const DULL = ASKS.replace(':root[data-rows=tight] .d-list', '.never').replace('</style>', '@keyframes turn { to { rotate: 1turn } } .d-title::after { content: ""; display: inline-block; width: 40px; height: 9px; background: #2563eb; animation: turn 1.3s linear infinite } </style>')
// one of every mistake the Whittle style check looks for
export const STYLE_BREAKS = page('.up { text-transform: uppercase } .grad { background: linear-gradient(red, blue); height: 20px } .glow { box-shadow: 0 0 20px #3b82f6; width: 90px } .left { border-left: 3px solid #3b82f6 } .box { border: 1px solid #555; padding: 6px } .fill { background: #2563eb } .tiny { height: 18px; min-height: 18px } .jump:hover { margin-left: 8px } .lift:hover { transform: translateY(-4px) } .wide { width: 600px } .bold { width: 90px } .bold[aria-pressed=true] { font-weight: 700 }',
  '<h1>Songs</h1><p class="up">Your music</p><p>4 songs · 2 albums</p><p>01</p><div class="grad"></div><div class="glow">Now</div><p class="left">Tip</p><div class="box"><div class="box">Inner</div></div><button class="fill">Play</button><button class="fill">Save</button><button class="tiny">Close</button><button class="jump">Jump</button><button class="lift">Lift</button><div><button aria-pressed="false" onclick="this.nextElementSibling.hidden = false">Reveal</button><span hidden>Only now</span></div><div><button aria-pressed="false" onclick="this.nextElementSibling?.remove()">Drop</button><span>Gone soon</span></div><div class="wide">Wide</div><button class="bold" aria-pressed="false" onclick="this.setAttribute(\'aria-pressed\', true)">Pick</button><button><svg class="lucide-sparkles" viewBox="0 0 24 24" width="16" height="16"><path d="M12 3v18"/></svg>Magic</button>')
export const STYLE_RULES = ['all caps', 'separator character', 'padded number', 'gradient', 'glow', 'colored left border', 'bordered box inside', 'filled buttons', 'smaller than', 'moves on hover: "Jump"', 'moves on hover: "Lift"', 'font weight changes when selected', 'Phone: wider than the window by 2\\d\\dpx', 'sparkles']
export const SYSTEM = { colors: ['#18181b', '#27272a', '#3f3f46', '#fafafa', '#a1a1aa', '#2563eb', 'rgba(0, 0, 0, .08)'], fonts: ['Arial'], radii: [8, 999], controls: { button: { heights: [32, 44], radii: [8] } } }
export const SYSTEM_BREAKS = page('.a { color: #ff5500 } .b { font-family: Georgia } .c { border-radius: 3px; background: var(--panel) } .d { height: 50px; min-height: 50px } .e { border-radius: 20px } .f { background: #000 } .g { width: 120px; height: 120px; border-radius: 50%; background: rgb(0 0 0 / .05) }', '<h1>Songs</h1><p class="a">One</p><p class="b">Two</p><div class="c">Three</div><div class="f">Black</div><div class="g">Round</div><button class="d">Four</button><button class="e">Five</button>')
export const SYSTEM_RULES = ['color', 'font', 'corner', 'button height', 'button corner'].map(r => `${r} not in the design system`).concat('#000000 \\(1x\\)', 'corner not in the design system: 3px \\(1x\\)\n')

export function make() {
  const base = mkdtempSync(join(tmpdir(), 'whittle-test-')), project = join(base, "my %TEMP% & app's"), told = join(base, 'told.txt'), broken = join(base, 'broken')
  mkdirSync(project)
  writeFileSync(join(base, 'app.html'), APP)
  writeFileSync(join(base, 't3.mjs'), `#!/usr/bin/env node\nimport { appendFileSync, existsSync, readFileSync } from 'node:fs'\nif (existsSync(${JSON.stringify(broken)})) { console.error('T3 is closed'); process.exit(1) }\nappendFileSync(${JSON.stringify(told)}, JSON.stringify({ args: process.argv.slice(2), text: readFileSync(0, 'utf8') }) + '\\n')\n`)
  writeFileSync(join(base, 't3.cmd'), `@node "%~dp0t3.mjs" %*\r\n`); chmodSync(join(base, 't3.mjs'), 0o755)
  writeFileSync(join(base, 'ais.json'), JSON.stringify([{ name: 'Opus', provider: 'claudeAgent', model: 'claude-opus-5-5', options: { effort: 'high' } }, { name: 'Opus', provider: 'claudeAgent', model: 'claude-opus-5-6', options: { effort: 'high' } }, { name: 'Astra', provider: 'codex', model: 'gpt-6.3-astra', options: { reasoningEffort: 'high' } }, { name: 'Neon', provider: 'antigravity', model: 'gemini-4-neon', options: {} }]))
  const env = { ...process.env, WHITTLE_HOME: join(base, 'home'), T3CODE_CLI_PATH: join(base, process.platform === 'win32' ? 't3.cmd' : 't3.mjs'), T3CODE_THREAD_ID: 'thread:test%3A1' }
  const whittle = (cwd, ...args) => { const r = spawnSync(process.execPath, [TOOL, ...args], { cwd, env, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr.trim() } }
  const must = (cwd, ...args) => { const r = whittle(cwd, ...args); if (!r.ok) throw new Error(`${args.join(' ')}: ${r.err || r.out}`); return r.out }
  const put = (dir, round, id, html, info) => { mkdirSync(join(dir, round, id), { recursive: true }); writeFileSync(join(dir, round, id, 'index.html'), html); writeFileSync(join(dir, round, id, 'design.json'), JSON.stringify({ title: `Design ${id}`, idea: 'Songs in one calm list.', knobs: [{ name: 'Space', var: '--gap', min: 4, max: 40, step: 4, unit: 'px' }], ...info })) }
  return { base, project, env, app: pathToFileURL(join(base, 'app.html')).href, whittle, must, put, broken, told: () => existsSync(told) ? readFileSync(told, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [] }
}

// a board with the real screen copied in and running
export function board(t, words = ['6', '3', '1'], opts = ['--screens', 'computer,phone']) {
  const dir = t.must(t.project, 'new', 'Song list', ...words, ...opts).split('\n')[0]
  t.must(dir, 'open', t.app); t.must(dir, 'capture', '--slot', '#screen', '--hide', '#screen .dev'); t.must(dir, 'close')
  writeFileSync(join(dir, 'kit', 'data.js'), `window.ITEMS = ${JSON.stringify(ITEMS.map((name, i) => ({ id: 's' + i, name })))}\n`)
  const about = JSON.parse(readFileSync(join(dir, 'board.json'))); writeFileSync(join(dir, 'board.json'), JSON.stringify({ ...about, items: 'ITEMS' }))
  return { dir, url: t.must(dir, 'serve') }
}
