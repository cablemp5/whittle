// Finds a browser that is already installed and drives it over its own debugging port. Works on Windows, Mac and Linux.
import { spawn } from 'node:child_process'
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

export const sleep = ms => new Promise(r => setTimeout(r, ms))
const { env, platform } = process

function find() {
  const names = { win32: [], darwin: [], linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'] }[platform] ?? []
  const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean)
  const list = [env.WHITTLE_BROWSER,
    ...platform === 'win32' ? ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'Chromium/Application/chrome.exe', 'BraveSoftware/Brave-Browser/Application/brave.exe'].flatMap(p => roots.map(r => join(r, p))) : [],
    ...platform === 'darwin' ? ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].flatMap(n => ['/Applications', join(homedir(), 'Applications')].map(r => join(r, `${n}.app/Contents/MacOS/${n}`))) : [],
    ...names.flatMap(n => (env.PATH ?? '').split(delimiter).map(d => join(d, n)))]
  // a browser that Playwright downloaded for some other tool
  const cache = { win32: join(env.LOCALAPPDATA ?? '', 'ms-playwright'), darwin: join(homedir(), 'Library/Caches/ms-playwright') }[platform] ?? join(homedir(), '.cache/ms-playwright')
  if (existsSync(cache)) for (const d of readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => b.split('-')[1] - a.split('-')[1]))
    list.push(...['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'].map(p => join(cache, d, p)))
  const found = list.find(p => p && existsSync(p))
  if (!found) throw new Error('no browser found. Install Chrome, Edge or Chromium, or set WHITTLE_BROWSER to its program file')
  return found
}

// Starts a browser with an empty profile and waits until it says which port it listens on.
export async function launch({ show = false, keep = false } = {}) {
  // profiles (about 50 MB each) that were still locked when their browser closed. A slow answer means it is in use, only a refusal means it is gone
  for (const d of readdirSync(tmpdir()).filter(d => d.startsWith('whittle-browser-'))) try {
    const old = join(tmpdir(), d), at = join(old, 'DevToolsActivePort')
    if (Date.now() - statSync(old).mtimeMs < 120e3) continue
    const port = existsSync(at) && Number(readFileSync(at, 'utf8').split('\n')[0])
    if (!port || await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(2e3) }).then(() => false, e => e.cause?.code === 'ECONNREFUSED')) rmSync(old, { recursive: true, force: true })
  } catch {}
  const profile = mkdtempSync(join(tmpdir(), 'whittle-browser-')), log = join(profile, 'browser.log'), out = openSync(log, 'a')
  const args = [...show ? [] : ['--headless=new', '--hide-scrollbars', '--mute-audio'], '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--force-color-profile=srgb', 'about:blank']
  // inside containers Chrome cannot set up its own sandbox for the root user
  if (platform === 'linux' && process.getuid?.() === 0) args.unshift('--no-sandbox')
  // with a pipe the browser closes when this process is ended halfway, so none is left behind
  if (!keep) args.unshift('--remote-debugging-pipe')
  const child = spawn(find(), args, { detached: keep, stdio: ['ignore', out, out, ...keep ? [] : ['pipe', 'pipe']], windowsHide: true })
  closeSync(out)
  for (const pipe of child.stdio.slice(3)) pipe.on('error', () => {})
  let failed = ''
  child.on('error', e => { failed = e.message }); child.on('exit', () => { failed ||= 'it closed right away. ' + (existsSync(log) ? readFileSync(log, 'utf8').slice(-300) : '') })
  const file = join(profile, 'DevToolsActivePort')
  for (const end = Date.now() + 30e3; Date.now() < end && !failed; await sleep(50)) {
    const port = existsSync(file) && Number(readFileSync(file, 'utf8').split('\n')[0])
    if (port && await fetch(`http://127.0.0.1:${port}/json/version`).then(r => r.ok, () => false)) { if (keep) child.unref(); return { port, profile, kill: () => child.kill() } }
  }
  child.kill()
  throw new Error('the browser did not start: ' + (failed || 'no answer in 30 seconds'))
}

export const alive = b => !!b && fetch(`http://127.0.0.1:${b.port}/json/version`).then(r => r.ok, () => false)

export async function quit({ port, profile, kill }) {
  const info = await fetch(`http://127.0.0.1:${port}/json/version`).then(r => r.json(), () => null)
  if (info) await new Promise(done => { const ws = new WebSocket(info.webSocketDebuggerUrl); ws.onopen = () => ws.send('{"id":1,"method":"Browser.close"}'); const late = setTimeout(done, 5e3); ws.onclose = ws.onerror = () => { clearTimeout(late); done() } })
  kill?.() // a busy computer can take minutes to close it
  // the profile stays locked for a moment after the browser closes
  for (let i = 0; i < 20; i++) try { return rmSync(profile, { recursive: true, force: true }) } catch { await sleep(150) }
}

export async function tab({ port }, { fresh = true, size = { w: 1280, h: 800 } } = {}) {
  const base = `http://127.0.0.1:${port}/json`
  const page = fresh ? await (await fetch(`${base}/new?about:blank`, { method: 'PUT' })).json() : (await (await fetch(base)).json()).find(p => p.type === 'page')
  if (!page) throw new Error('the browser has no open page')
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(), problems = []
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('the browser is not answering')) })
  ws.onclose = () => { for (const w of waiting.values()) w.no(new Error('the browser closed')); waiting.clear() }
  let id = 0, loading = false
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); return m.error ? w?.no(new Error(m.error.message)) : w?.ok(m.result) }
    if (m.method === 'Runtime.exceptionThrown') problems.push('script error: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).split('\n')[0])
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !m.params.response.url.endsWith('/favicon.ico')) problems.push(`missing file: ${m.params.response.url.replace(/^https?:\/\/[^/]+\/f\/\w+\//, '')}`)
    if (m.method === 'Log.entryAdded' && /Content Security Policy|sandboxed|CORS policy/.test(m.params.entry.text)) problems.push('blocked: ' + m.params.entry.text.split('. ')[0].slice(0, 160))
    if (m.method === 'Page.loadEventFired') loading = false
  }
  const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; waiting.set(n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })) })
  const run = async js => {
    const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const until = async (js, what) => { for (const end = Date.now() + 30e3; Date.now() < end; await sleep(100)) if (await run(js).catch(() => false)) return; throw new Error('timed out: ' + what) }
  const shot = async file => writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  const open = async url => {
    loading = true
    const r = await send('Page.navigate', { url })
    if (r.errorText) throw new Error(`${url} did not open: ${r.errorText}`)
    // a dev server builds the whole app on the first visit
    for (const end = Date.now() + 90e3; loading && r.loaderId; await sleep(30)) if (Date.now() > end) throw new Error('timed out: ' + url)
    await run('document.fonts.ready.then(() => 1)')
  }
  let finger = false
  const resize = ({ w, h, touch = false }) => (finger = touch, Promise.all([send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch }), send('Emulation.setTouchEmulationEnabled', { enabled: touch })]))
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 })
  // what = a CSS selector, or text=Words for the button that says exactly that. where = how far across and down it to press
  const point = (what, [x, y] = [.5, .5]) => run(`(() => { const q = ${JSON.stringify(what)}, shown = b => b.checkVisibility({ visibilityProperty: true }), e = q.startsWith('text=') ? [...document.querySelectorAll('button, a, label, summary, [role]')].find(b => shown(b) && b.textContent.trim() === q.slice(5)) : [...document.querySelectorAll(q)].find(shown); if (!e) throw new Error('nothing on show matches ' + q)
    const at = block => { e.scrollIntoView({ block, behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width * ${x}, r.y + r.height * ${y}] }, p = at('nearest')
    return e.contains(document.elementFromPoint(...p)) ? p : at('center') })()`) // a bar that stays in place can cover it
  const hover = async what => { await mouse('mouseMoved', ...await point(what)); await sleep(200) }
  const click = async (what, where) => {
    const [x, y] = await point(what, where)
    if (finger) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } else for (const m of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(m, x, y)
    await sleep(150)
  }
  const type = text => send('Input.insertText', { text })
  const press = async name => {
    const named = { Enter: 13, Escape: 27, Tab: 9, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Delete: 46, Backspace: 8, Home: 36, End: 35, PageUp: 33, PageDown: 34 }
    if (name.length !== 1 && !named[name]) throw new Error(`no key called ${name}. Use one character, or ${Object.keys(named).join(' ')}`)
    const key = name === 'Space' ? ' ' : name, vk = named[key === ' ' ? 'Space' : key] ?? (/^[a-z\d]$/i.test(key) ? key.toUpperCase().charCodeAt(0) : 0), text = key === 'Enter' ? '\r' : key.length === 1 ? key : undefined
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : /^[a-z]$/i.test(key) ? 'Key' + key.toUpperCase() : key, windowsVirtualKeyCode: vk, ...type === 'keyDown' && text ? { text } : {} })
    await sleep(150)
  }
  await Promise.all(['Runtime.enable', 'Network.enable', 'Page.enable', 'Log.enable'].map(m => send(m))); await resize(size)
  return { send, run, until, shot, open, resize, mouse, hover, click, type, press, problems, close: async () => { if (fresh) await fetch(`${base}/close/${page.id}`).catch(() => {}); ws.close() } }
}
