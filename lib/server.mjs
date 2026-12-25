// The board page's own small server. It answers this computer only, and T3's phone link, which arrives as localhost.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, openSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { sleep } from './browser.mjs'
import { HERE, HOME, addSkill, amend, change, json, lessons, lineup, save, settings, skills, slash, soft } from './store.mjs'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' }
const PAGE = { '/': 'index.html', '/page.js': 'page.js', '/page.css': 'page.css', '/phone.css': 'phone.css', '/t3.css': 't3.css', '/inter.woff2': 'inter.woff2' }

// Added to kit/data.js as it is served: ?items=0, 1 or 100 on a design gives it that many of the real items.
const resize = (key, n) => {
  const all = window[key]
  if (n === null || !Array.isArray(all)) return
  window[key] = Array.from({ length: all.length ? Number(n) : 0 }, (_, i) => {
    const copy = structuredClone(all[i % all.length]), k = Math.floor(i / all.length)
    if (k) for (const f of ['id', 'key', 'name', 'title']) if (copy[f] != null) copy[f] += ' ' + (k + 1)
    return copy
  })
}

// --- telling the thread ---------------------------------------------------------------------------------------------------
// The text goes in through stdin, so nothing a person typed ever passes through a shell.
function tell(thread, text) {
  const cli = process.env.T3CODE_CLI_PATH || 't3'
  if (!thread) return Promise.reject(new Error('this board was not started from a T3 thread'))
  if (!/^[\w:%.-]+$/.test(thread) || /["\r\n]/.test(cli)) return Promise.reject(new Error('the thread id looks wrong'))
  return new Promise((ok, no) => {
    // T3's command is a .cmd file on Windows, which only starts through a shell
    const p = process.platform === 'win32' ? spawn(`"${cli}" thread send --json "${thread}" -`, { shell: true, windowsHide: true }) : spawn(cli, ['thread', 'send', '--json', thread, '-'])
    let out = '', late = setTimeout(() => { p.kill(); no(new Error('no answer in a minute. Look at the thread first, because the message may be there already')) }, 60e3)
    p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d }); p.stdin.on('error', () => {})
    p.on('error', e => { clearTimeout(late); no(new Error('could not start the t3 command: ' + e.message)) })
    p.on('close', code => { clearTimeout(late); code ? no(new Error(out.trim().slice(-300) || `the t3 command ended with ${code}`)) : ok() })
    p.stdin.end(text)
  })
}

const command = words => `node "${slash(join(HERE, 'whittle.mjs'))}" ${words}`
function message(board, { kind, round, id, count }) {
  const { title } = board.about, where = `Run it in ${slash(board.dir)}, then follow`, guide = slash(join(HERE, 'SKILL.md')), n = Number(round?.slice(1))
  if (kind === 'setup') return `Whittle settings are saved. Carry on with the board "${title}".\n\nRun \`${command('replan')}\`. ${where} "Send the designers" in ${guide}.`
  if (kind === 'done') return `Whittle: I am done with round ${n} of "${title}". Make the next round with ${count} ${count === 1 ? 'design' : 'designs'}.\n\n${board.said(round) || 'I left no notes.'}\n\nRun \`${command(`next ${count} --from ${round}`)}\`. ${where} "Next round" in ${guide}.`
  const d = board.designs(round).find(d => d.id === id)
  if (kind === 'fix') return `Whittle: fix design ${id} "${d.title || 'Untitled'}" from round ${n} of "${title}" now. This is a small change to that one design, not a new round.\n\n${board.said(round, id)}\n\nFollow "Fix one design" in ${guide}. The board is in ${slash(board.dir)}. When the design is changed, run this there: \`${command(`shoot ${round} ${id} --fixed`)}\``
  const name = `${id} "${d.title || 'Untitled'}" from round ${n} of "${title}"`, said = board.said(round), end = `Run \`${command(`finish ${round} ${id}`)}\`. ${where}`
  return kind === 'build' ? `Whittle: build design ${name} in the real app.\n\n${said}\n\n${end} "Build this" in ${guide}.` : `Whittle: stop here and save design ${name}.\n\n${said}\n\n${end} "Stop here" in ${guide}.`
}

// --- the server -----------------------------------------------------------------------------------------------------------
const state = (board, token) => {
  const { title, sizes, items, blind } = board.about, plan = board.plan, picks = board.picks, all = lineup(), s = settings()
  const rounds = board.rounds.map(id => ({ id, ...(({ from, at, briefed }) => ({ from, at, briefed }))(plan.rounds[id]), checking: board.checking(id), designs: board.designs(id).map(({ asks, ...d }) => blind ? { ...d, ai: '', skill: '', maker: '' } : d) }))
  return { title, sizes, items: !!items, dir: board.dir, files: `/f/${token}/`, rounds, planned: plan.sizes, next: board.nextSize(), picks, sent: board.sent, work: board.work, today: existsSync(board.at('kit', 'current.html')), thread: !!process.env.T3CODE_THREAD_ID,
    settings: { ready: s.ready, goForMe: s.goForMe, auto: s.auto, ownBrowser: s.ownBrowser, ais: all.all.map(a => ({ name: a.name, provider: a.provider, model: a.model, on: !s.off.includes(a.name) })), easy: { ais: all.easy.ais.map(a => a.name), skills: all.easy.skills.map(k => k.name) }, skills: skills().map(({ path, words, ...k }) => k) } }
}

// A phone keeps asking for the address it was given. So a board gets the same port every time, also after a stop,
// and a new board takes one that no other board had while there are any left.
const PORTS = join(HOME, 'ports.json'), taken = dir => Object.entries(soft(PORTS, {})).filter(([d]) => d !== dir && existsSync(d))
function ports(board) {
  const others = taken(board.dir).map(([, p]) => p), all = Array.from({ length: 41 }, (_, i) => 4180 + i).filter(p => p !== 4190) // browsers refuse to open 4190
  return [...new Set([soft(board.at('.server.json'), {}).port, ...all.filter(p => !others.includes(p)), ...others])].filter(p => all.includes(p))
}
export function server(board, left = ports(board)) {
  const port = left.shift()
  const token = soft(board.at('.server.json'), {}).token ?? randomBytes(9).toString('hex')
  let used = Date.now()
  const going = new Map()
  const note = () => { try { board.remember() } catch (e) { console.error('not added to the history: ' + e.message) } }

  const answer = async (req, res) => {
    used = Date.now()
    const send = (code, type, body, extra = {}) => { res.writeHead(code, { 'content-type': type + (/^(image|font)/.test(type) ? '' : '; charset=utf-8'), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', ...extra }); res.end(body) }
    const give = (data, code = 200) => send(code, 'application/json', JSON.stringify(data)), no = (code, why) => send(code, 'text/plain', why)
    // another site's name pointed at this computer is refused, and so is any page but this one that tries to post
    const host = req.headers.host ?? ''
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return no(403, 'no')
    let path, url
    try { url = new URL(req.url, `http://${host}`); path = decodeURIComponent(url.pathname) } catch { return no(400, 'bad address') }

    if (req.method === 'POST') {
      if (req.headers.origin !== `http://${host}`) return no(403, 'no')
      let body = ''
      for await (const d of req) { body += d; if (body.length > 1e6) return no(413, 'too big') }
      let data
      try { data = JSON.parse(body); if (typeof data !== 'object' || !data) throw 0 } catch { return no(400, 'not saved') }
      if (path === '/api/picks') {
        // two open pages, such as a computer and a phone, must not overwrite each other
        const now = board.picks
        if ((now.rev ?? 0) !== (data.rev ?? 0)) return give({ picks: now }, 409)
        const picks = { ...data, rev: (now.rev ?? 0) + 1 }
        save(board.at('picks.json'), picks); note()
        return give({ rev: picks.rev })
      }
      if (path === '/api/send') {
        const { kind, round, id, count } = data
        const note = kind === 'fix' ? board.picks[round]?.notes?.[id]?.trim() : undefined
        if (!['done', 'build', 'stop', 'fix', 'setup'].includes(kind) || kind !== 'setup' && !board.rounds.includes(round) || kind === 'done' && !(Number.isInteger(count) && count > 0 && count <= 30) || kind === 'fix' && !note || ['build', 'stop', 'fix'].includes(kind) && !board.designs(round).some(d => d.id === id && d.made)) return no(400, 'not sent')
        // Each message starts paid work, so the same one never goes out twice: not while the first is still on its way, and not when nothing new was said since
        const text = message(board, data), rev = board.picks.rev ?? 0, key = kind === 'setup' ? kind : kind === 'fix' ? `${round}/${id}` : round, same = [kind, round, id, count, note ?? rev].join(), was = board.sent[key]
        if (kind !== 'setup' && was && was.kind === kind && was.id === id && (kind === 'fix' ? was.note === note && board.designs(round).find(d => d.id === id).fix !== 'late' : was.rev === rev && was.count === count)) return give({ ok: true })
        const at = new Date().toISOString() // from before it goes out, because the thread can be quicker than the t3 command
        if (!going.has(same)) going.set(same, tell(process.env.T3CODE_THREAD_ID, text).then(() => save(board.at('sent.json'), { ...board.sent, [key]: { kind, id, count, at, rev, note } })).finally(() => going.delete(same)))
        try { await going.get(same) } catch (e) { return give({ error: e.message, text }, 502) }
        return give({ ok: true })
      }
      if (path === '/api/taste') {
        if (typeof data.rule !== 'string' || data.to !== undefined && (typeof data.to !== 'string' || !data.to.trim())) return no(400, 'not saved')
        amend(board.here, data.rule, data.to?.trim())
        return give(lessons(board.here))
      }
      if (path === '/api/settings') {
        const names = l => Array.isArray(l) && l.every(x => typeof x === 'string'), yes = v => typeof v === 'boolean', ok = { goForMe: yes, auto: yes, ready: yes, ownBrowser: yes, on: names, off: names }
        if (Object.entries(data).some(([k, v]) => !Object.hasOwn(ok, k) || !ok[k](v))) return no(400, 'not saved')
        change(data)
        return give({ ok: true })
      }
      if (path === '/api/skill') { try { return give({ added: addSkill(String(data.from ?? '')).map(a => a.name) }) } catch (e) { return give({ error: String(e.stderr || e.message).trim().split('\n').at(-1).slice(0, 200) }, 400) } }
      return no(404, 'not found')
    }

    if (req.method !== 'GET') return no(405, 'no')
    if (Object.hasOwn(PAGE, path)) {
      // On a phone every screen is a page load, so the parts are kept by the phone and only asked for again when they changed
      const at = f => join(HERE, 'page', f), home = path === '/', file = readFileSync(at(PAGE[path]))
      const body = home ? file.toString().replace(/(?<=(?:href|src)=")[\w.]+(?=")/g, f => `${f}?v=${Math.round(statSync(at(f)).mtimeMs)}`) : file
      return send(200, TYPES[extname(PAGE[path])], body, { 'cache-control': home ? 'no-cache' : 'max-age=31536000', 'content-security-policy': `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` })
    }
    if (path === '/api/board') return give(state(board, token))
    if (path === '/api/taste') return give(lessons(board.here))

    // Designs and the copied screen sit behind a random address, so no other website can read them.
    // They were written by a model, so they run locked in: no internet, no way to post, no way to reach the page around them.
    const inside = path.startsWith(`/f/${token}/`) ? path.slice(token.length + 3) : ''
    if (inside === '/agent.js') return send(200, 'text/javascript', readFileSync(join(HERE, 'page', 'agent.js')))
    const file = resolve(board.dir, '.' + inside)
    if (!/^\/(kit|final|r\d+)\/[^\\]+$/.test(inside) || !existsSync(file) || !realpathSync(file).startsWith(realpathSync(board.dir) + sep) || !statSync(file).isFile()) return no(404, 'not found')
    const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
    if (type === 'text/html') {
      // the last viewport tag wins, so this one comes after the design's own
      const own = `http://${host}`, html = readFileSync(file, 'utf8') + `\n<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1">\n<script src="/f/${token}/agent.js"></script>\n`
      return send(200, type, html, { 'content-security-policy': `sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' ${own}; style-src 'unsafe-inline' ${own}; img-src ${own} data: blob:; font-src ${own} data:; media-src ${own} data:; form-action 'none'; base-uri 'none'` })
    }
    const { items } = board.about
    if (inside === '/kit/data.js' && items) return send(200, type, readFileSync(file, 'utf8') + `\n;(${resize})(${JSON.stringify(items)}, new URLSearchParams(location.search).get('items'))\n`)
    // An SVG opened in its own tab is a page that can run code, so these are locked in too.
    // A locked page has no origin of its own, and browsers ask for permission before giving fonts and mask pictures to one.
    send(200, type, readFileSync(file), { 'content-security-policy': `sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`, .../^(font|image)/.test(type) ? { 'access-control-allow-origin': '*' } : {} })
  }
  const handle = (req, res) => answer(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end() })
  const four = createServer(handle), six = createServer(handle)
  const ready = () => { save(PORTS, { ...Object.fromEntries(taken(board.dir).filter(([, p]) => p !== port)), [board.dir]: port }); save(board.at('.server.json'), { url: `http://localhost:${port}/`, port, token, pid: process.pid }); setInterval(() => { if (Date.now() - used > 24 * 3600e3) process.exit() }, 600e3) }
  const failed = e => { if (e.code !== 'EADDRINUSE' || !left.length) { console.error(e.message); process.exit(1) } four.close(); server(board, left) }
  // localhost means 127.0.0.1 to one program and ::1 to the next, so a port has to be free on both. Some computers have no ::1 at all
  four.on('error', failed).listen(port, '127.0.0.1', () => six.on('error', e => e.code === 'EADDRINUSE' ? failed(e) : ready()).listen(port, '::1', ready))
}

export const running = async board => { try { const s = json(board.at('.server.json')); return s && (await (await fetch(`http://127.0.0.1:${s.port}/api/board`)).json()).dir === board.dir ? s : null } catch { return null } }

// T3 ends everything an agent started about two minutes after its thread goes quiet, and a person looks at a board for
// longer than that. So the system starts the page, not this process. It stops with "stop", or after a day without use.
const KEEP = /^(T3CODE_.*|WHITTLE_.*|XDG_.*|DISPLAY|WAYLAND_DISPLAY|DBUS_SESSION_BUS_ADDRESS|BROWSER|PATH|PATHEXT|HOME|HOMEDRIVE|HOMEPATH|USERPROFILE|USERNAME|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES.*|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|LANG)$/i
function launch(board, what = '_server') {
  const env = Object.entries(process.env).filter(([k]) => KEEP.test(k)).map(([k, v]) => `${k}=${v}`), log = board.at('server.log'), run = [process.execPath, join(HERE, 'whittle.mjs'), what]
  try {
    if (process.platform === 'win32') return execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference = 'Stop'; $o = $env:WHITTLE_START | ConvertFrom-Json; $s = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0; EnvironmentVariables = [string[]]$o.env }; $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $o.run; CurrentDirectory = $o.dir; ProcessStartupInformation = $s }; if ($null -eq $r.ReturnValue) { exit 1 }; exit $r.ReturnValue`],
      // the paths go in as variables, because cmd would read a folder called %TEMP% as one
      { windowsHide: true, stdio: 'ignore', timeout: 30e3, env: { ...process.env, WHITTLE_START: JSON.stringify({ env: [...env, `W_NODE=${run[0]}`, `W_TOOL=${run[1]}`, `W_LOG=${log}`], dir: board.dir, run: `cmd /d /s /c ""%W_NODE%" "%W_TOOL%" ${what} >> "%W_LOG%" 2>&1"` }) } })
    if (process.platform === 'linux' && readFileSync('/proc/self/cgroup', 'utf8').includes('t3code')) return execFileSync('systemd-run', ['--user', '--quiet', '--collect', '--property=KillMode=process', ...env.map(e => '--setenv=' + e), 'sh', '-c', 'cd "$1" && shift && exec "$@" >> server.log 2>&1', 'sh', board.dir, ...run], { stdio: 'ignore', timeout: 30e3 })
  } catch (e) { console.error('The page may stop when this thread goes quiet: ' + e.message.split('\n')[0]) }
  const out = openSync(log, 'a')
  spawn(run[0], run.slice(1), { cwd: board.dir, detached: true, stdio: ['ignore', out, out], windowsHide: true }).unref()
}

export async function serve(board) {
  const now = await running(board)
  if (now) return now.url
  launch(board)
  for (const end = Date.now() + 90e3; Date.now() < end; await sleep(80)) { const s = await running(board); if (s) return s.url }
  throw new Error('the page did not start: see server.log')
}

// A browser started by the thread would close with it, so the system starts this one too.
const OPEN = { win32: ['rundll32', 'url.dll,FileProtocolHandler'], darwin: ['open'] }
export function openOwn(url) { const [run, ...first] = OPEN[process.platform] ?? ['xdg-open']; spawn(run, [...first, url], { stdio: 'ignore' }).on('error', e => console.error('no browser opened: ' + e.message)) }
export async function show(board) {
  const url = await serve(board)
  if (!settings().ownBrowser) return `${url}\nOpen it in T3's browser: call preview_open with this url. When the person is on a phone, do not: T3 would show them a blurry video of it. Give them the link instead, which also does when you have no such tool.`
  launch(board, '_open')
  return `${url}\nOpening in the person's own browser on this computer. If nothing appears there, the link in your reply opens it.`
}

export async function stop(board) {
  const s = await running(board)
  if (s) { process.kill(s.pid); for (const end = Date.now() + 5e3; Date.now() < end && await running(board);) await sleep(50) }
  return 'stopped'
}
