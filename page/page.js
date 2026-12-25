// The board page. It shows the rounds, keeps what the person says, and tells the thread when they are done.
// It never starts a model itself. On a phone it is not a "secure" page, so the clipboard and similar are not there.
const $ = s => document.querySelector(s)
// Lucide
const ICONS = { settings: 'M20 7h-9M14 17H5M20 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0', back: 'm12 19-7-7 7-7M19 12H5', next: 'm9 18 6-6-6-6', close: 'M18 6 6 18M6 6l12 12', keep: 'M20 6 9 17l-5-5', hide: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49M14.084 14.158a3 3 0 0 1-4.242-4.242M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143M2 2l20 20', all: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z', more: 'M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0', compare: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 3v18', remove: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', edit: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }
// Simple Icons
const LOGOS = {
  claudeAgent: ['#d97757', 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z'],
  codex: ['currentColor', 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z'],
  antigravity: ['#7ea6ff', 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81'],
}
const svg = (d, fill, label) => {
  const n = t => document.createElementNS('http://www.w3.org/2000/svg', t), s = n('svg'), p = n('path')
  p.setAttribute('d', d); s.setAttribute('viewBox', '0 0 24 24')
  for (const [k, v] of Object.entries(fill ? { fill } : { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v)
  if (label) { const t = n('title'); t.textContent = label; s.append(t); s.setAttribute('role', 'img') } else s.setAttribute('aria-hidden', 'true')
  s.append(p)
  return s
}
const icon = name => svg(ICONS[name])
const h = (tag, props, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) if (typeof v === 'function' || ['value', 'disabled', 'hidden'].includes(k)) e[k] = v; else if (v != null && v !== false) e.setAttribute(k, v)
  e.append(...kids.flat().filter(k => k != null && k !== false))
  return e
}
const press = (e, on) => { if (e.getAttribute('aria-pressed') !== String(!!on)) e.setAttribute('aria-pressed', !!on) }
const upper = name => name.charAt(0).toUpperCase() + name.slice(1)
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const list = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? ''
const phone = matchMedia($('#phone').media), narrow = matchMedia('(max-width: 900px)'), finger = matchMedia('(pointer: coarse)')
if (phone.matches) { ICONS.back = 'm15 18-6-6 6-6'; $('#s-close').dataset.icon = 'back' }
for (const e of document.querySelectorAll('[data-icon]')) e.prepend(icon(e.dataset.icon))

let S, P = {}, R, size, busy = false, kept = {} // S: the board as the server sees it. P: what the person said. R: the round on show. kept: what the last page on this phone knew
let fresh = false // a round started while something was open on top of all designs
let V = null // the open design: {r, id, sub, items, compare, zoom, small, more, ask, mode, word, part, spot}

const round = (r = R) => S.rounds.find(x => x.id === r), designs = () => round().designs, said = (r = R) => P[r] ?? {}, latest = () => S.rounds.at(-1).id
const design = id => designs().find(d => d.id === id), num = d => String(Number(d.id)), title = d => d.title || (d.made ? 'Untitled' : 'Waiting')
const made = () => designs().filter(d => d.made), left = () => designs().filter(d => d.state === 'ready' && !said().vote?.[d.id]) // a design that is still being made never opens by itself
const following = () => { const l = left().filter(d => d.id !== V.id); return l.find(d => d.id > V.id) ?? l[0] }

// --- the server ---------------------------------------------------------------------------------------------------------
const post = (path, body) => fetch('api/' + path, { method: 'POST', body: JSON.stringify(body) })
let last = '', lost = 0
async function poll() {
  let text
  try { const r = await fetch('api/board'); if (!r.ok) return; text = await r.text() } catch { if (++lost === 3) toast('This board stopped running. Ask the thread to open it again. Everything you saved is still there.', true); return }
  if (lost > 2) toast('Connected again')
  lost = 0
  if (text !== last) take(text)
}
function take(text) {
  last = text
  const old = S; S = JSON.parse(text)
  if (old && old.dir !== S.dir) { S = null; pending.clear(); sessionStorage.removeItem('whittle'); return location.reload() } // another board took this address
  if (!pending.size && (S.picks.rev ?? 0) >= (P.rev ?? 0)) P = S.picks
  if (!old) { R = latest(); size ??= phone.matches ? Math.max(0, S.sizes.findIndex(s => s.touch)) : 0; return route() }
  const ready = x => x.rounds.at(-1).designs.every(d => d.state === 'ready'), fixed = S.rounds.flatMap(r => r.designs.filter(d => d.fix === 'done' && old.rounds.find(x => x.id === r.id)?.designs.find(x => x.id === d.id)?.fix === 'now'))
  if (S.work?.done && !old.work?.done) toast('It is built')
  else if (fixed.length) toast(`${title(fixed[0])} is changed`)
  else if (S.rounds.length === old.rounds.length && ready(S) && !ready(old)) toast(`Round ${latest().slice(1)} is ready`)
  if (S.rounds.length > old.rounds.length) { if (R === old.rounds.at(-1).id) where() === R ? turn(latest()) : fresh = true; toast(`Round ${latest().slice(1)} started`) }
  draw()
}

// Every change is a small step that can be done again. If another page saved first, its picks come in and the steps not saved yet go on top.
const pending = new Map()
let line = Promise.resolve(), timer, saving = 0
function change(key, step) { const r = R, onto = p => step(p[r] ??= {}); onto(P); pending.set(r + key, onto); clearTimeout(timer); timer = setTimeout(flush, 300); draw() }
const flush = () => { clearTimeout(timer); return line = line.then(() => push(5)) }
async function push(tries) {
  if (!pending.size) return
  const now = [...pending]
  try {
    saving = 1
    const r = await post('picks', P).finally(() => { saving = 0 })
    if (!r.ok && r.status !== 409) throw new Error(r.status)
    const back = await r.json()
    if (r.status === 409) { P = back.picks; for (const step of pending.values()) step(P); draw(); if (tries) return push(tries - 1); throw new Error('busy') }
    P.rev = back.rev
    for (const [k, step] of now) if (pending.get(k) === step) pending.delete(k)
    draw()
  } catch { toast('Not saved yet. Trying again.'); timer = setTimeout(flush, 3000) }
}
addEventListener('pagehide', () => {
  if (pending.size) fetch('api/picks', { method: 'POST', body: JSON.stringify({ ...P, rev: (P.rev ?? 0) + saving }), keepalive: true }) // it lands after a save that is still on its way
  // shortcut: when another device saved in that same moment, this last step is lost. Keep the unsent steps for the next page if that ever happens
  if (phone.matches && S) try { sessionStorage.whittle = JSON.stringify({ board: JSON.stringify({ ...S, picks: P }), size, ...V ? { items: V.items, zoom: V.zoom, ask: [V.r + V.id, V.ask] } : { items: kept.items, zoom: kept.zoom }, many: [$('#many').dataset.key, $('#many').value], inside }) } catch {}
})

const vote = (id, to) => { const now = said().vote?.[id] === to ? '' : to; change('vote' + id, p => { p.vote ??= {}; if (now) p.vote[id] = now; else delete p.vote[id] }) }

async function send(kind, more = {}) {
  if (busy) return
  const r = R // another page of the board can open while this waits
  busy = true; draw()
  const slow = setTimeout(() => toast('Sending', true), 700)
  await flush()
  if (!pending.size) try {
    const got = await post('send', { kind, round: r, ...more })
    clearTimeout(slow); $('#toast').classList.remove('on')
    if (got.ok) { toast({ done: 'Sent. The next round shows up here.', build: 'Sent. The thread builds it now.', stop: 'Sent. The thread saves this design.', fix: 'Sent. The thread changes this design now.', setup: 'Sent. The designers start now.' }[kind]); await poll(); if (kind === 'fix') {} else if (phone.matches) load(r, true); else if (V) toAll() }
    else if (got.status === 502) byHand(await got.json())
    else throw new Error(got.status)
  } catch { toast('Not sent. Try again.') }
  clearTimeout(slow); busy = false; draw()
}
// T3 could not be reached, so the person can still carry the message over themselves
function byHand({ error, text }) {
  const box = h('textarea', { readonly: '', rows: 12, 'aria-label': 'The message' }); box.value = text
  open('Paste this in the thread', h('p', { class: 'fine' }, `T3 did not take the message: ${error}`), box, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { box.select(); document.execCommand('copy'); toast('Copied') } }, 'Copy')))
}

let hush
// only what sits inside an open dialog shows above it
const seat = () => { const t = $('#toast'), at = !phone.matches && [...document.querySelectorAll('dialog[open]')].at(-1) || document.body; if (t.parentElement !== at) at.append(t) }
function toast(text, stay) { const t = $('#toast'); seat(); t.textContent = text; t.classList.add('on'); clearTimeout(hush); if (!stay) hush = setTimeout(() => t.classList.remove('on'), 4000) }

// --- where we are -------------------------------------------------------------------------------------------------------
// The address says what is open, so a phone's back swipe closes it: r1 is all of round 1, r1/01 is one design,
// and r1/01/compare, part, words and more are that design with something open.
// On a phone every screen that scrolls is a page load of its own. T3's iPhone app lets a page run under its bar, and a page
// there can only get back to its real top by loading. A design by itself fills the window and never scrolls, so going from one
// design to the next needs no load.
const mark = phone.matches ? '?' : '#', LIVE = /^r\d+\/\d\d(\/(compare|part|words))?$/
let inside = null // what the page that loads next may know about this one: {in: it can go back here, all: here is where all designs are}
const where = () => location.hash.slice(1) || location.search.slice(1), screen = () => document.body.className
const put = to => history.replaceState(history.state, '', mark + to)
const turn = r => { R = r; put(r) }
async function load(to, stay) {
  await flush()
  if (pending.size) return // it says so, and trying again saves it
  inside = stay ? history.state : { in: true, all: screen() === 'board' }
  stay ? location.replace(mark + to) : location.assign(mark + to)
}
const still = to => screen() === 'live' && LIVE.test(to)
const go = to => { if (phone.matches && !still(to)) return load(to); history.pushState({ in: true, all: screen() === 'board' }, '', mark + to); route() }
function back() {
  if (history.state?.in) return history.back()
  const up = V?.sub ? `${R}/${V.id}` : R
  if (phone.matches && !still(up)) load(up, true); else { put(up); route() }
}
const toAll = () => history.state?.all && !fresh ? history.back() : go(fresh ? latest() : R)
addEventListener('popstate', () => S && route())
phone.addEventListener('change', () => flush().then(() => location.reload()))
const reveal = d => { if (phone.matches) d.open = true; else d.showModal() }
// The bare link opens the first design nobody has judged yet, or all of them when there is none.
const land = () => { const d = !S.sent[R] && left()[0]; put(!S.settings.ready ? 'setup' : d ? `${R}/${d.id}` : R) }
function route() {
  if (!where()) land()
  const at = where(), want = { setup, taste }[at], [, r, id, sub = ''] = at.match(/^(?:send\/)?(r\d+)(?:\/(\d\d)(?:\/(\w+))?)?$/) ?? [], view = $('#view'), sheet = $('#sheet')
  if (r && round(r)) R = r
  if (fresh && at === R) { fresh = false; turn(latest()) }
  if (id && R === r && design(id)?.made) {
    if (V?.r !== r || V.id !== id) V = { items: kept.items, zoom: kept.zoom, ...V, r, id, ask: kept.ask?.[0] === r + id ? kept.ask[1] : 0 }
    Object.assign(V, { sub, compare: sub === 'compare' ? V.compare || 'first' : '', mode: ['part', 'words'].includes(sub) ? sub : '', word: null, part: null, spot: null })
  } else V = null
  if (V && !view.open) reveal(view)
  if (!V) { if (view.open) view.close(); for (const p of [...panes, warm]) p?.el.remove(); panes = []; warm = null }
  document.body.className = want ? 'sheet' : V ? sub === 'more' ? 'more' : 'live' : 'board'
  if (!V && !want) settle()
  if (want) want(); else if (sheet.open) sheet.close()
  seat(); draw()
}
// The button that starts the next round sits where Keep was a moment ago, so it waits out a double tap.
let settling
function settle() { clearTimeout(settling); settling = setTimeout(() => { settling = 0; draw() }, 600) }
function open(name, ...body) { $('#s-title').textContent = name; $('#s-body').replaceChildren(...body); if (!$('#sheet').open) { reveal($('#sheet')); seat() } if (phone.matches && screen() !== 'sheet') { if (!over()) history.pushState({ ...history.state, over: true }, ''); $('#sheet').scrollIntoView({ block: 'center' }) } }
// on a phone a question opens inside the page, and swiping back closes it instead of leaving the board
const over = () => !!history.state?.over, close = () => { if (over()) history.back(); else { $('#sheet').close(); seat() } }
const shut = () => { if (where() === 'setup' || where() === 'taste' && phone.matches) back(); else if (where() === 'taste') { put(R); route() } else close() }
const escape = () => V.mode || V.part ? end() : V.more && narrow.matches ? more(false) : V.compare ? back() : toAll()
$('#view').addEventListener('cancel', e => { e.preventDefault(); escape() })
$('#sheet').addEventListener('cancel', e => { e.preventDefault(); shut() })
$('#sheet').onclick = e => { if (e.target === e.currentTarget) shut() }
$('#s-close').onclick = shut; $('#to-setup').onclick = () => go('setup')

// T3's iPhone app moves the page down by the height of its own bar and does not tell the page, so 100dvh is taller than what
// is on screen and the bottom of it is out of sight. The window's inner height is right there.
// The iPhone's keyboard covers the page and moves it up, so one design takes the height that is left and follows it down.
function measure() {
  const root = document.documentElement, eye = visualViewport, below = root.clientHeight - innerHeight
  const tall = Math.floor(Math.min(innerHeight, eye?.height ?? innerHeight)), top = document.body.className === 'live' ? Math.round(eye?.pageTop ?? 0) : 0, now = [tall, below, top].join('/')
  if (eye?.scale > 1.01 || measure.last === now) return // zoomed in with two fingers, or nothing changed
  measure.last = now
  for (const [k, v, on] of [['--tall', tall, tall < root.clientHeight], ['--below', below, below > 0], ['--top', top, top > 0]]) if (on) root.style.setProperty(k, v + 'px'); else root.style.removeProperty(k)
}
for (const on of ['resize', 'scroll', 'touchmove', 'touchend', 'pageshow']) addEventListener(on, measure, { passive: true })
for (const on of ['resize', 'scroll']) visualViewport?.addEventListener(on, measure)
if (phone.matches) setInterval(measure, 250) // the first stretch of a swipe there sends no event at all

// --- all designs --------------------------------------------------------------------------------------------------------
const cards = new Map(), scaled = new ResizeObserver(l => { for (const { target: t } of l) if (t.firstChild?.tagName === 'IFRAME') t.firstChild.style.scale = t.clientWidth / S.sizes[size].w })
const suffix = () => size ? '-' + S.sizes[size].name.toLowerCase() : ''
const frame = (src, name, s) => h('iframe', { src, title: name, sandbox: 'allow-scripts allow-forms', style: `width:${s.w}px;height:${s.h}px` })
const address = (r, d, items) => `${S.files}${r}/${d.id}/index.html?v=${Math.round(d.made)}${items ? '&items=' + items : ''}${d.knobs.map(k => '&var=' + k.var).join('')}`
const maker = d => { const l = LOGOS[S.settings.ais.find(a => a.name === d.ai)?.provider]; return d.ai ? [l ? svg(l[1], l[0], d.ai) : h('span', null, d.ai), h('span', null, upper(d.skill))] : [] }
const isBase = id => said().base === id && said().vote?.[id] === 'yes' && Object.values(said().vote).filter(v => v === 'yes').length > 1
const facts = d => { const p = said(), v = p.vote?.[d.id], parts = p.parts?.filter(x => x.id === d.id).length, missed = d.wants?.filter(w => w.met === false).length; return [d.fix === 'now' ? 'Being fixed' : d.made && d.state === 'draft' && (d.problems ? `Fixing ${plural(d.problems, 'thing')}` : 'First draft'), missed && `Misses ${plural(missed, 'note')}`, v && (v === 'yes' ? isBase(d.id) ? 'Base' : 'Kept' : 'Hidden'), parts && plural(parts, 'part'), p.notes?.[d.id]?.trim() && 'Note', p.words?.[d.id]?.length && 'New words', Object.keys(p.knobs?.[d.id] ?? {}).length && 'Adjusted'].filter(Boolean) }

function card(d) {
  const key = R + d.id
  if (!cards.has(key)) {
    const pic = h('div', { class: 'pic' }), name = h('b'), by = h('span', { class: 'by' }), c = { el: h('button', { onclick: () => go(`${R}/${d.id}`) }, pic, h('div', { class: 'about' }, name, by)), pic, name, by }
    cards.set(key, c); scaled.observe(pic)
  }
  const c = cards.get(key), v = said().vote?.[d.id], s = S.sizes[size], look = `${size}${!d.made ? d.angle ?? '' : d.shot ? 'shot' + d.shot : 'live' + d.made}`
  c.el.className = `card ${v === 'yes' ? 'kept' : v === 'no' ? 'hid' : ''}`
  if (c.look !== look) {
    c.look = look; c.el.disabled = !d.made; c.pic.style.setProperty('--ratio', `${s.w} / ${s.h}`)
    if (!d.made) c.pic.replaceChildren(h('div', { class: 'soon' }, h('span', { class: 'is now' }), h('p', null, d.angle || 'Being designed')))
    else if (d.shot) c.pic.replaceChildren(h('img', { src: `${S.files}${R}/${d.id}/shot${suffix()}.png?v=${Math.round(d.shot)}`, alt: '', loading: 'lazy' }))
    else { const f = frame(address(R, d), '', s); f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.scale = c.pic.clientWidth / s.w; c.pic.replaceChildren(f) }
  }
  c.name.textContent = `${num(d)}  ${title(d)}`
  const more = facts(d), by = [d.maker, ...more].join()
  if (c.said !== by) { c.said = by; c.by.replaceChildren(...more.map(t => h('span', { class: t === 'Kept' || t === 'Base' ? 'yes' : '' }, t)), ...maker(d)) }
  return c.el
}

// What is happening right now, on top of the designs. It says only what the files show: a board that went quiet says so.
const ago = at => { const m = Math.floor((Date.now() - at) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${plural(Math.floor(m / 60), 'hour')} ago` }, QUIET = 15 * 6e4
function progress() {
  if (!('work' in S)) return null // a server from before this page
  const r = round(), all = r.designs, w = S.work, sent = S.sent[R], n = Number(R.slice(1)), step = (name, is = '') => ({ name, is })
  if (w?.round === R) return { name: w.done ? 'Built' : w.steps[0].is === 'now' ? 'Waiting for the thread' : 'Building it', at: Date.parse(w.done || w.at), verb: w.done ? 'Finished' : 'Started', say: !w.done && w.touched && Date.now() - w.touched > 2 * QUIET ? `Nothing new for ${ago(w.touched).replace(' ago', '')}. Ask the thread where it stands.` : w.say || (w.steps[0].is === 'now' ? Date.now() - Date.parse(w.at) > 5 * 6e4 ? 'It has not started yet. Open the thread in T3 to see why.' : 'It has your message and starts as soon as it is free.' : ''), steps: w.steps, build: w }
  const next = S.rounds.find(x => x.from === R && !(Date.parse(x.at) < Date.parse(sent?.at)))
  if (sent?.kind === 'done' && !next) return { name: 'Waiting for the thread', at: Date.parse(sent.at), verb: 'Sent', say: Date.now() - Date.parse(sent.at) > 5 * 6e4 ? 'It has not started yet. Open the thread in T3 to see why.' : `It reads what you said, then plans ${sent.count ? plural(sent.count, 'design') : 'the next round'}.`, steps: [step('Read what you said', 'now'), step('Plan the next round'), step('Design')] }
  if (R !== latest() || !r.at) return null
  const ready = all.filter(d => d.state === 'ready').length, asks = all[0].wants?.length, at = Date.parse(r.briefed ?? r.at), touched = Math.max(at, Number(r.checking) || 0, ...all.flatMap(d => [d.made, d.checked ?? 0])), quiet = Date.now() - touched > QUIET
  if (ready === all.length && !r.checking || quiet && all.every(d => d.made)) return null
  const making = ready < all.length, names = [step(r.from ? 'Read what you said' : 'Look at the screen', 'done'), step(`Plan ${plural(all.length, 'design')}`, r.briefed ? 'done' : 'now'), step(making && r.briefed ? `Design, ${ready} of ${all.length} ready` : 'Design', !r.briefed ? '' : making ? 'now' : 'done'), ...asks ? [step('Check your notes', !making && r.briefed ? 'now' : '')] : []]
  return { name: !r.briefed ? `Planning round ${n}` : making ? `Making round ${n}` : 'Checking them against your notes', at, verb: 'Started', say: quiet ? `Nothing new for ${ago(touched).replace(' ago', '')}. Ask the thread whether a designer stopped.` : r.briefed && making ? all.some(d => d.made) ? 'Open any design that has a picture. It gets better while you look.' : 'The first drafts usually show up within a few minutes.' : '', steps: names, bar: r.briefed ? all.map(d => d.state === 'ready' ? 'done' : d.made ? 'now' : '') : null }
}
const panel = h('section', { id: 'work', 'aria-label': 'Progress', hidden: true })
function showProgress() {
  const p = progress(), w = p?.build, key = p ? JSON.stringify([p.name, p.say, p.steps, p.bar, w, size]) : ''
  panel.hidden = !p
  if (!p) { panel.dataset.key = ''; return null }
  if (panel.dataset.key !== key) {
    panel.dataset.key = key; panel.className = w ? 'build' : ''
    const s = S.sizes[size], at = w && `${S.files}final/${w.id}/`, pic = (word, src, alt) => h('button', { type: 'button', class: 'card', 'aria-label': alt, onclick: () => go(`${w.round}/${w.id}`) }, h('div', { class: 'pic', style: `--ratio: ${s.w} / ${s.h}` }, h('img', { src, alt: '' })), h('span', { class: 'by' }, word))
    const d = w && design(w.id), design_ = w && (w.shot ? `${at}shot${suffix()}.png?v=${Math.round(w.shot)}` : d?.shot && `${S.files}${w.round}/${w.id}/shot${suffix()}.png?v=${Math.round(d.shot)}`)
    panel.replaceChildren(...[
      design_ && h('div', { class: 'pics' }, pic('Design', design_, 'Open the design'), !!w.built && pic('Built', `${at}built${suffix()}.png?v=${Math.round(w.built)}`, 'The built screen. Opens the design')),
      h('div', { class: 'what' }, h('div', { class: 'line' }, h('h2', null, p.name), h('span', { class: 'quiet when' })), p.bar && h('div', { class: 'meter', 'aria-hidden': 'true' }, p.bar.map(is => h('i', { class: is }))),
        h('ol', null, p.steps.map(x => h('li', { class: x.is, 'aria-current': x.is === 'now' && 'step' }, h('span', { class: 'is ' + x.is }, x.is === 'done' && svg(ICONS.keep, null, 'Done')), h('span', null, x.name)))), p.say && h('p', { class: 'fine' }, p.say)),
    ].filter(Boolean))
  }
  panel.querySelector('.when').textContent = `${p.verb} ${ago(p.at)}`
  return p
}

const group = (...kids) => h('div', { class: 'group' }, ...kids) // one card on a phone, nothing on a computer
// a list row that opens something, as on T3's phone screens
const row = (name, about, onclick) => h('button', { type: 'button', class: 'go', onclick }, h('div', null, h('span', null, name), about && h('p', null, about)), icon('next'))

function choose(box, options, now, pick) {
  const key = JSON.stringify(options)
  if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...options.map(([v, name]) => h('button', { type: 'button', value: String(v), onclick: () => pick(v) }, name))) }
  for (const b of box.children) press(b, b.value === String(now))
  box.hidden = options.length < 2
}
const fill = (e, text = '') => { if (document.activeElement !== e && e.value !== text) e.value = text }

function draw() {
  if (!S) return
  const all = designs(), one = all.length === 1, ready = all.filter(d => d.state === 'ready').length, grid = $('#grid'), s = S.sizes[size], small = phone.matches
  document.title = $('#title').textContent = S.title
  choose($('#rounds'), S.rounds.map(r => [r.id, S.rounds.length > 4 && small ? r.id.slice(1) : `Round ${r.id.slice(1)}`]), R, r => { turn(r); draw() })
  $('#count').textContent = [small && `Round ${R.slice(1)}`, ready < all.length ? `${ready} of ${all.length} ready` : small && plural(all.length, 'design')].filter(Boolean).join(', ')
  const doing = showProgress(), building = doing?.build
  grid.className = `${s.w < s.h ? 'tall' : ''} ${building && one ? '' : one ? 'one' : all.length < 4 ? 'few' : ''}`
  if (!small || screen() === 'board') {
    const want = [panel, ...building && one ? [] : all.map(card)] // the panel shows the one design itself
    // moving a live design in the page would load it again, so this only happens when the list changed
    if (want.length !== grid.children.length || want.some((e, i) => e !== grid.children[i])) grid.replaceChildren(...want)
  }
  if (V) view()

  const p = said(), sent = S.sent[R], asked = sent?.kind === 'done' && sent.count, many = $('#many'), key = [R, S.next, asked && sent.at].join()
  if (many.dataset.key !== key) { many.dataset.key = key; many.replaceChildren(...[...new Set([S.next, asked || 1, 1, 2, 3, 4, 6, 8, 10, 12, 16, 20])].sort((a, b) => a - b).map(n => h('option', { value: String(n) }, plural(n, 'design')))); many.value = kept.many?.[0] === key ? kept.many[1] : String(one ? 1 : asked || S.next) }
  const old = R !== latest(), same = !!sent && sent.rev === (P.rev ?? 0) && !pending.size && (!asked || asked === Number(many.value)), some = all.some(d => d.made)
  const votes = v => all.filter(d => p.vote?.[d.id] === v).length, open = made().filter(d => !p.vote?.[d.id]).length
  fill($('#note'), p.note)
  $('#said').textContent = same && !old ? { done: 'Sent. The next round shows up here.', build: S.work?.done ? 'Built' : 'Sent. The thread is building it.', stop: 'Sent. The thread saved it.' }[sent.kind]
    : old ? round(latest()).from === R && round(latest()).designs.some(d => d.state !== 'ready') ? `Round ${latest().slice(1)} is already being made` : `Goes on from round ${R.slice(1)}` : !some ? 'Designs show up here' : one ? '' : [votes('yes') && `${votes('yes')} kept`, votes('no') && `${votes('no')} hidden`, open && `${open} left to look at`].filter(Boolean).join(', ')
  $('#size-of').hidden = one; $('#stop').hidden = $('#build').hidden = !one
  $('#done').textContent = one ? 'Another round' : `Make ${plural(Number(many.value), 'design')}`; $('#done').className = one ? '' : 'primary'
  $('#done').disabled = busy || !!settling || !some || same && sent.kind === 'done'; $('#stop').disabled = $('#build').disabled = busy || !!settling || !some || same && sent.kind !== 'done'
  if (!small) return
  $('#how').textContent = one ? 'Build this changes the real app. Another round makes one more design from what you said. Stop here saves this design and builds nothing.' : ''
  measure()
}
$('#many').onchange = draw
$('#note').oninput = e => { const t = e.target.value; change('note', p => { p.note = t }) }
$('#note').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !$('#done').disabled) $('#composer').requestSubmit() }
$('#composer').onsubmit = e => { e.preventDefault(); const yes = made().filter(d => said().vote?.[d.id] === 'yes'); yes.length > 1 ? base(yes) : make() }
const make = () => send('done', { count: Number($('#many').value) })
// Keeping three designs says nothing about which one leads, and a round made from all three at once pleases nobody.
function base(yes) {
  const r = R, pick = id => { if (busy) return; close(); if (R !== r) return; change('base', p => { p.base = id }); make() }, s = S.sizes[size]
  open('Which one is the base?', h('p', { class: 'quiet' }, 'The next designs start from it, and borrow from the others you kept.'),
    h('div', { class: 'bases' }, yes.map(d => h('button', { type: 'button', class: `card ${said().base === d.id ? 'kept' : ''}`, onclick: () => pick(d.id) }, h('div', { class: 'pic', style: `--ratio: ${s.w} / ${s.h}` }, d.shot ? h('img', { src: `${S.files}${R}/${d.id}/shot${suffix()}.png?v=${Math.round(d.shot)}`, alt: '' }) : h('div', { class: 'soon' }, h('p', null, d.idea || 'No picture yet'))), h('div', { class: 'about' }, h('b', null, `${num(d)}  ${title(d)}`))))),
    h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => pick('') }, 'No base, mix them')))
  const all = document.querySelectorAll('#s-body button'); for (const e of all) e.disabled = true
  setTimeout(() => { for (const e of all) e.disabled = false }, 500) // a double tap on the button before must not answer
}
$('#stop').onclick = () => send('stop', { id: designs()[0].id }); $('#build').onclick = () => send('build', { id: designs()[0].id })

// --- one design ----------------------------------------------------------------------------------------------------------
let panes = [], warm = null, fields = [] // warm: the design that comes next, loaded out of sight so it is there at once
const seg = name => h('div', { class: 'seg', role: 'group', 'aria-label': name }), sizes = seg('Screen size'), amount = seg('How many items')
const tell = (what, data, p = panes[0]) => p?.frame.contentWindow?.postMessage({ board: what, ...data }, '*')
// A design shows everything that was said about it, also when it was said on another page of this phone or on another device.
// told: what it shows now, each with the way to undo it
function sync(p) {
  const d = p.vars && round(p.r)?.designs.find(x => x.id === p.id), was = P[p.r] ?? {}, now = {}
  if (!d) return
  for (const k of d.knobs) { const v = was.knobs?.[d.id]?.[k.var]; if (v !== undefined) now[k.var] = [['slider', { var: k.var, value: v + k.unit }], ['unslide', { var: k.var }]] }
  for (const c of d.choices) { const v = was.choices?.[d.id]?.[c.key]; if (v !== undefined) now['?' + c.key] = [['choice', { key: c.key, value: v }], ['choice', { key: c.key, value: c.options[0].value }]] }
  for (const w of was.words?.[d.id] ?? []) now[w.selector] = [['write', { selector: w.selector, text: w.to }], ['write', { selector: w.selector, text: w.from }]]
  for (const k in { ...p.told, ...now }) if (JSON.stringify(now[k]) !== JSON.stringify(p.told[k])) tell(...now[k]?.[0] ?? p.told[k][1], p)
  p.told = now
}

function view() {
  const d = design(V.id), v = said().vote?.[d.id], one = designs().length === 1
  $('#v-title').textContent = V.compare ? 'Compare' : title(d); $('#v-at').textContent = one || V.compare ? '' : `${num(d)} of ${designs().length}`
  choose(sizes, S.sizes.map((x, i) => [i, x.name]), size, i => { size = i; draw() })
  choose(amount, S.items ? [['', 'Real'], ['0', '0'], ['1', '1'], ['100', '100']] : [], V.items ?? '', x => { V.items = x; draw() })
  for (const [b, to, off, on] of [['#v-keep', 'yes', 'Keep', 'Kept'], ['#v-hide', 'no', 'Hide', 'Hidden']]) { $(b).hidden = one; press($(b), v === to); $(b).lastChild.textContent = v === to ? on : off }
  $('#v-next').hidden = !one
  const others = [...S.today ? [['today', 'Current screen']] : [], ...S.rounds.flatMap(r => r.designs.filter(x => x.made && !(r.id === R && x.id === d.id)).map(x => [`${r.id}/${x.id}`, `${S.rounds.length > 1 ? `Round ${r.id.slice(1)}, ` : ''}${num(x)}  ${title(x)}`]))]
  if (V.compare && !others.some(([k]) => k === V.compare)) V.compare = partner(others)
  $('#t-compare').hidden = !others.length; press($('#t-compare'), V.compare)
  $('#view').classList.toggle('more', !!V.more); $('#t-more').setAttribute('aria-expanded', !!V.more)
  // another design's words must never stay in the field, also not while it is being typed in
  const note = $('#v-note'); if (note.dataset.id !== R + d.id) { note.dataset.id = R + d.id; note.value = said().notes?.[d.id] ?? '' } else fill(note, said().notes?.[d.id])
  stage(d, others); side(d); ask(d); picker(); fixing(d)
}
// A small change to this one design, without a round. The note says what, and the thread does it.
function fixing(d) {
  const now = said().notes?.[d.id]?.trim(), was = S.sent[`${R}/${d.id}`], same = !!was && was.note === now, box = $('#fix'), state = same ? d.fix : ''
  box.hidden = !('work' in S) || !now || !!V.compare || S.work?.round === R
  box.firstChild.textContent = state === 'now' ? 'The thread is changing it' : state === 'done' ? 'Changed. Is it right now?' : state === 'late' ? 'Not changed yet. Send it again?' : 'Only a small change?'
  box.lastChild.hidden = state === 'now' || state === 'done'; box.lastChild.disabled = busy
}
$('#fix button').onclick = () => send('fix', { id: V.id })
// what a person most likely wants next to this one: something else they kept, then its neighbor, then what they kept in the round before
function partner(others) {
  const yes = r => Object.entries(P[r]?.vote ?? {}).filter(([, v]) => v === 'yes').map(([id]) => `${r}/${id}`), l = made(), i = l.findIndex(d => d.id === V.id), before = S.rounds[S.rounds.indexOf(round()) - 1]?.id
  return [...yes(R), ...[l[i + 1], l[i - 1]].filter(Boolean).map(d => `${R}/${d.id}`), ...yes(before)].find(k => others.some(([x]) => x === k)) ?? others[0]?.[0]
}
// A pane is only built again when what it shows changed, so typing a note never reloads the design.
function stage(d, others) {
  const [r, id] = V.compare?.split('/') ?? [], c = id && round(r).designs.find(x => x.id === id), old = [...panes, warm].filter(Boolean)
  const get = (src, name, r, d) => old.find(p => p.src === src && p.size === size) ?? (() => {
    const f = frame(src, name, S.sizes[size]), box = h('div', { class: 'box' }, h('div', { class: 'sized' }, f)), cap = h('div', { class: 'cap' })
    return { src, size, name, r, id: d?.id, frame: f, box, cap, el: h('div', null, cap, box) }
  })()
  panes = [get(address(R, d, V.items), title(d), R, d), ...V.compare ? [c ? get(address(r, c, V.items), title(c), r, c) : get(`${S.files}kit/current.html`, 'Current screen')] : []]
  const next = panes[0].vars && !V.compare && screen() !== 'more' && following()
  warm = next ? get(address(R, next, V.items), title(next), R, next) : null
  const want = [...panes, warm].filter(Boolean)
  for (const p of old) if (!want.includes(p)) p.el.remove()
  for (const p of want) { p.el.className = p === warm ? 'pane warm' : 'pane'; p.el.inert = p === warm; p.el.style.order = panes.indexOf(p); p.cap.hidden = !V.compare; if (!p.el.isConnected) $('#stage').append(p.el); sync(p) } // moving one that is there would load it again
  if (V.compare) panes.forEach((p, i) => {
    const mine = p.r === R && designs().length > 1, yes = said().vote?.[p.id] === 'yes', key = JSON.stringify([i, V.compare, others, mine && yes])
    if (p.cap.dataset.key === key) return
    p.cap.dataset.key = key
    const pick = i && h('select', { 'aria-label': 'Compare with', onchange: e => { V.compare = e.target.value; draw() } }, others.map(([k, name]) => h('option', { value: k }, name))); if (pick) pick.value = V.compare
    p.cap.replaceChildren(pick || h('b', null, `${num(d)}  ${p.name}`), ...mine ? [h('button', { 'aria-pressed': String(yes), 'aria-label': `Keep ${p.name}`, onclick: () => vote(p.id, 'yes') }, icon('keep'), yes ? 'Kept' : 'Keep')] : [])
  })
  fit()
}
// On a phone, a phone design runs at its real size. Everything else is scaled to fit, or shown big enough to read and scroll around in.
function fit() {
  if (!V || !panes.length) return
  const s = S.sizes[size], small = phone.matches, page = screen() === 'more', real = !!s.touch && small && !page && !V.compare, zoom = !page && !(small && V.compare) && (V.zoom ?? small)
  $('#stage').className = `${s.w < s.h ? 'across' : ''} ${V.compare ? 'two' : ''}`
  for (const p of [...panes, warm]) if (p) {
    const w = p.box.clientWidth, t = page ? document.documentElement.clientHeight / 2 : p.box.clientHeight, k = Math.min(1, w / s.w, t / s.h), big = small ? Math.max(k, .6, Math.min(1, t / s.h)) : 1
    const scale = real ? 1 : zoom ? big : k, [fw, fh] = real ? [w, t] : [s.w, s.h], sized = p.frame.parentElement
    if (p === panes[0]) V.small = k < 1 && !(small && s.touch)
    p.scale = scale
    Object.assign(p.frame.style, { width: fw + 'px', height: fh + 'px', scale }); Object.assign(sized.style, { width: fw * scale + 'px', height: fh * scale + 'px' })
  }
}
new ResizeObserver(() => { const was = V?.small; fit(); if (V && V.small !== was) draw() }).observe($('#stage'))

// Keep and Hide bring the next design, and after the last one all of them.
let deaf = 0
function decide(to) {
  if (performance.now() < deaf) return // the second half of a double tap, meant for the design before
  const { id } = V, on = said().vote?.[id] !== to
  vote(id, to)
  if (!on) return
  deaf = performance.now() + 560
  setTimeout(() => { if (V?.id !== id || V.compare || said().vote?.[id] !== to) return; $('#v-note').blur(); const next = following(); if (next) show(next); else toAll() }, 160) // long enough to see it was pressed
}
const show = d => { put(`${R}/${d.id}`); route() }
function step(by) { const l = made(), next = l[l.findIndex(d => d.id === V.id) + by]; if (next && !V.sub) show(next) }
function more(on) { V.more = on; draw() }
function mode(to) { V.mode = V.mode === to ? '' : to; V.word = V.part = V.spot = null; tell('mode', { mode: V.mode, scale: panes[0]?.scale }); draw() }
const end = () => phone.matches && ['part', 'words'].includes(V.sub) ? back() : mode('') // that screen was opened for this one thing

// The last design asks what is still open. An answer shows at once, because the design has every answer built in.
function ask(d) {
  const box = $('#ask'), q = d.choices[V.ask], on = !!q && !V.compare && !V.mode && !V.part && screen() === 'live'
  box.hidden = !on; $('#v-next').textContent = d.choices[V.ask + 1] ? 'Next' : 'Done'
  if (!on) return
  const key = JSON.stringify([R, d.id, V.ask, d.choices]), now = said().choices?.[d.id]?.[q.key] ?? q.options[0].value, focused = box.contains(document.activeElement)
  if (box.dataset.key !== key) {
    box.dataset.key = key; box.setAttribute('aria-label', q.name)
    box.replaceChildren(h('div', { class: 'line' }, h('b', null, q.name), d.choices.length > 1 && [h('span', { class: 'quiet' }, `${V.ask + 1} of ${d.choices.length}`), h('button', { class: 'ghost icon', 'aria-label': 'The question before', title: 'Back (left arrow)', disabled: !V.ask, onclick: () => question(-1) }, icon('back'))]),
      q.why && h('p', { class: 'fine' }, `You said: ${q.why}`), h('div', { class: 'seg' }, q.options.map(o => h('button', { value: o.value, onclick: () => answer(q, o.value) }, o.name))))
  }
  for (const b of box.querySelectorAll('.seg button')) press(b, b.value === now)
  if (focused && !box.contains(document.activeElement)) box.querySelector('[aria-pressed=true]')?.focus()
}
function answer(q, value) { const { id } = V; change(`choice${id}${q.key}`, p => { ((p.choices ??= {})[id] ??= {})[q.key] = value }) }
function question(by) { if (design(V.id).choices[V.ask + by]) { V.ask += by; draw(); return true } }

// The bar that takes the buttons' place while picking a part or changing words.
function picker() {
  const box = $('#picker'), key = JSON.stringify([V.mode, V.word, V.part, finger.matches && V.spot]), on = !!(V.mode || V.part)
  box.hidden = !on; $('#acts').hidden = on || !!V.compare
  if (box.dataset.key === key) return
  box.dataset.key = key
  if (V.part) { // it asks about the part right where it was picked, and keeps every letter, because a back swipe asks nothing
    const x = V.part, text = h('textarea', { rows: 1, 'aria-label': `Note on ${x.label}`, placeholder: 'What do you like?', oninput: () => note(x.key, text.value) })
    text.value = x.note; text.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); end() } }
    box.replaceChildren(text, h('button', { onclick: () => { x.fresh ? unpick(x.key) : note(x.key, x.note); end() } }, 'Cancel'), h('button', { class: 'primary', onclick: end }, 'Save')); return text.focus()
  }
  const cancel = h('button', { onclick: end }, 'Cancel'), tip = (tap, click) => box.replaceChildren(h('span', { class: 'quiet' }, finger.matches ? tap : click), cancel)
  if (V.word) {
    const { selector, from, now } = V.word, put = to => reword(V.id, selector, from, to), typed = () => text.value.replace(/\s+/g, ' ').trim(), ok = () => { if (typed()) { put(typed()); end() } }
    const text = h('textarea', { rows: 1, 'aria-label': 'New words', oninput: () => put(typed() || now) })
    text.value = now; text.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok() } }
    box.replaceChildren(text, h('button', { onclick: () => { if (typed() !== now) put(now); end() } }, 'Cancel'), h('button', { class: 'primary', onclick: ok }, 'Save')); text.focus(); text.select()
  } else if (V.mode === 'words') tip('Tap the words to change', 'Click the words to change')
  else if (V.mode && finger.matches && V.spot?.on) box.replaceChildren(cancel, h('button', { disabled: !V.spot.down, onclick: () => tell('step', { by: -1 }) }, 'Smaller'), h('button', { disabled: !V.spot.up, onclick: () => tell('step', { by: 1 }) }, 'Bigger'), h('button', { class: 'primary', onclick: () => tell('take') }, 'Take it'))
  else if (V.mode) tip('Tap the part you like', 'Click the part you like. Scroll to make the area bigger or smaller.')
}
// "from" stays the design's own words, however often they are changed
function reword(id, selector, from, to) {
  change(`words${id}${selector}`, p => { const l = ((p.words ??= {})[id] ?? []).filter(w => w.selector !== selector); p.words[id] = to === from ? l : [...l, { selector, from, to }] })
}
const note = (key, text) => change('partnote' + key, p => { const y = p.parts?.find(y => y.key === key); if (y) y.note = text }), unpick = key => change('part' + key, p => { p.parts = p.parts?.filter(y => y.key !== key) })

// Everything that is not needed for every design. A panel on a computer, and a page of its own on a phone.
function side(d) {
  const p = said(), parts = (p.parts ?? []).filter(x => x.id === d.id), words = p.words?.[d.id] ?? [], zoom = V.zoom ?? phone.matches, key = JSON.stringify([R, d, parts.map(x => x.key), words, V.small, zoom])
  if ($('#side').dataset.key !== key) {
    $('#side').dataset.key = key; fields = []
    const typed = (e, now) => { fields.push(() => fill(e, now())); return e }, drop = (name, fn) => h('button', { class: 'ghost icon', 'aria-label': name, title: name, onclick: fn }, icon('remove'))
    const slider = k => {
      const id = `knob${d.id}${k.var}`, now = () => said().knobs?.[d.id]?.[k.var], out = h('span', { class: 'quiet' })
      const undo = h('button', { class: 'ghost', onclick: () => { change(id, p => { delete p.knobs?.[d.id]?.[k.var] }) } }, 'Reset')
      const range = h('input', { type: 'range', min: k.min, max: k.max, step: k.step, 'aria-label': k.name, oninput: e => { const v = Number(e.target.value); change(id, p => { ((p.knobs ??= {})[d.id] ??= {})[k.var] = v }) } })
      fields.push(() => { const v = now() ?? panes[0]?.vars?.[k.var] ?? k.min; range.value = v; out.textContent = v + k.unit; undo.style.visibility = now() === undefined ? 'hidden' : '' })
      return h('div', { class: 'item' }, h('div', { class: 'line' }, h('span', null, k.name), undo, out), range)
    }
    const part = x => h('div', { class: 'item' }, h('div', { class: 'line' }, h('span', null, x.label), drop('Remove this part', () => unpick(x.key))),
      typed(h('input', { class: 'part', 'aria-label': `Note on ${x.label}`, placeholder: 'What about it?', oninput: e => note(x.key, e.target.value) }), () => said().parts?.find(y => y.key === x.key)?.note))
    const section = (name, ...kids) => h('section', null, name && h('h3', null, name), group(...kids)), item = (name, box) => h('div', { class: 'item' }, h('span', null, name), box), tool = to => () => phone.matches ? go(`${R}/${d.id}/${to}`) : mode(to)
    $('#side').replaceChildren(...[
      (d.knobs.length || S.items || S.sizes.length > 1 || V.small) && section('Adjust', d.knobs.map(slider), S.sizes.length > 1 && item('Screen size', sizes), S.items && item('Items', amount),
        V.small && setting(phone.matches ? 'Big enough to read' : 'Full size', 'Off shows all of it at once', zoom, () => { V.zoom = !zoom; draw() })),
      section('', row('Pick a part you like', 'And say what is good about it', tool('part')), row('Change the words', 'Write your own in the design', tool('words'))),
      d.wants?.length && section('You asked for', d.wants.map(w => h('div', { class: 'want' }, h('span', { class: 'is ' + (w.met ? 'done' : w.met === false ? 'miss' : ''), role: 'img', 'aria-label': w.met ? 'Done' : w.met === false ? 'Missing' : 'Not checked yet' }, w.met ? icon('keep') : w.met === false && icon('close')), h('div', null, w.ask, w.why && h('p', { class: 'fine' }, w.why))))),
      parts.length && section('Parts you like', parts.map(part)),
      words.length && section('Changed words', words.map(w => h('div', { class: 'line' }, h('span', null, w.to, h('p', { class: 'fine' }, `Was: ${w.from}`)), drop('Put the old words back', () => reword(d.id, w.selector, w.from, w.from))))),
      section('About this design', h('div', { class: 'item' }, d.idea && h('p', null, d.idea), h('span', { class: 'by' }, maker(d)), d.from && h('p', { class: 'fine' }, d.from))),
      designs().length > 1 && section('Finish early', sure('Build this one', 'Skip the other rounds', 'This changes the real app now.', 'build'), sure('Stop here', 'Save this design and build nothing', 'This ends the board and saves this design.', 'stop')),
    ].filter(Boolean))
  }
  for (const f of fields) f()
}
// it starts real work, so it asks once more, right in the row
function sure(name, about, ask, kind) {
  const e = h('div'), plain = () => e.replaceChildren(row(name, about, () => {
    const yes = h('button', { class: 'primary', disabled: true, onclick: () => send(kind, { id: V.id }) }, name)
    setTimeout(() => { yes.disabled = false }, 500) // it shows up under the finger, so a double tap must not press it
    e.replaceChildren(h('div', { class: 'item' }, h('p', null, ask), h('div', { class: 'row' }, h('button', { onclick: plain }, 'Cancel'), yes))); e.querySelector('button').focus()
  }))
  plain()
  return e
}

$('#v-back').onclick = back; $('#t-all').onclick = toAll; $('#t-compare').onclick = () => V.compare ? back() : go(`${R}/${V.id}/compare`); $('#t-more').onclick = () => phone.matches ? go(`${R}/${V.id}/more`) : more(!V.more)
$('#v-keep').onclick = () => decide('yes'); $('#v-hide').onclick = () => decide('no'); $('#v-next').onclick = () => { if (performance.now() > deaf && !question(1)) toAll(); deaf = performance.now() + 300 }
$('#shade').onclick = () => more(false); $('#stage').onclick = () => { if (screen() === 'more') back() }
$('#v-note').oninput = e => { const t = e.target.value, { id } = V; change('note' + id, p => { (p.notes ??= {})[id] = t }) }
$('#v-note').onkeydown = e => { if ((e.key === 'Enter' && !e.shiftKey || e.key === 'Escape') && !e.isComposing) { e.preventDefault(); e.target.blur() } } // so K and X work again

function key(k) {
  if (!V || $('#sheet').open) return false
  const press = b => () => { if (!b.hidden && !b.disabled && b.checkVisibility()) b.click() }, q = !V.compare && design(V.id).choices[V.ask]
  if (q?.options[k - 1]) { answer(q, q.options[k - 1].value); return true }
  const does = { ArrowLeft: () => q ? question(-1) : step(-1), ArrowRight: () => q ? question(1) : step(1), k: press($('#v-keep')), x: press($('#v-hide')), p: () => mode('part'), w: () => mode('words'), c: press($('#t-compare')), m: press($('#t-more')), f: () => { V.zoom = !V.zoom; draw() }, Escape: escape }[k.length === 1 ? k.toLowerCase() : k]
  does?.()
  return !!does
}
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return
  if (e.repeat ? /^(\w|Enter)$/.test(e.key) : key(e.key)) e.preventDefault() // a key that is held down must not judge the next design too
})

// Messages from the designs on show. They were written by a model, so everything they say is checked before it is used.
addEventListener('message', e => {
  const p = V && [...panes, warm].find(p => p?.frame.contentWindow === e.source), m = e.data
  if (!p || typeof m?.whittle !== 'string') return
  if (m.whittle === 'ready') {
    const d = round(p.r)?.designs.find(x => x.id === p.id)
    if (!d) return
    p.vars = Object.fromEntries(d.knobs.map(k => [k.var, m.vars?.[k.var]]).filter(([, v]) => Number.isFinite(v))); p.told = {}
    if (p === panes[0] && V.mode) tell('mode', { mode: V.mode, scale: p.scale })
    draw()
  }
  if (p !== panes[0]) return
  const d = design(V.id), text = (x, n) => typeof x === 'string' ? x.slice(0, n) : ''
  // only the kind of address agent.js makes, because it goes into the message to the thread
  const place = /^(#(\\[\da-f]+ |\\\S|[\w-]|[^\x00-\x7f\s])+|[\w-]+:nth-child\(\d+\))( > [\w-]+:nth-child\(\d+\))*$/i
  if (['part', 'words'].includes(m.whittle) && !(text(m.selector, 600) === m.selector && place.test(m.selector))) return
  if (m.whittle === 'spot' && V.mode === 'part') { V.spot = { on: !!m.on, up: !!m.up, down: !!m.down }; picker() }
  if (m.whittle === 'part' && V.mode === 'part') {
    const x = { key: Math.random().toString(36).slice(2), id: d.id, selector: m.selector, label: text(m.label, 60), note: '' }
    mode(''); change('part' + x.key, p => { if (!(p.parts ??= []).some(y => y.id === x.id && y.selector === x.selector)) p.parts.push(x) })
    const y = said().parts.find(y => y.id === x.id && y.selector === x.selector); V.part = { ...y, fresh: y.key === x.key }; draw()
  }
  if (m.whittle === 'words' && V.mode === 'words') { const { selector } = m, now = text(m.text, 300); V.word = { selector, now, from: said().words?.[d.id]?.find(w => w.selector === selector)?.from ?? now }; draw() }
  if (m.whittle === 'escape') key('Escape') // no other key, or a design could press Keep on itself
  if (m.whittle === 'swipe' && !V.mode && (S.sizes[size].touch || !(V.zoom ?? phone.matches))) step(m.to === 1 ? 1 : -1)
})

// --- settings --------------------------------------------------------------------------------------------------------------
const setting = (name, about, on, set) => h('div', { class: 'set' }, h('div', null, h('span', null, name), about && h('p', null, about)), h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': name, onclick: set }, h('i')))
async function save(patch) {
  try { const r = await post('settings', patch); if (!r.ok) throw new Error(r.status); await poll(); if (where() === 'setup') setup(); return true } catch { toast('Not saved. Try again.') }
}
function setup() {
  const s = S.settings, body = $('#s-body'), at = body.scrollTop
  // the usual models and skills are on unless switched off, and everything else is off unless switched on
  const flip = (x, usual) => { const names = [...s.ais, ...s.skills.filter(k => k.usual)].filter(y => !y.on).map(y => y.name), more = s.skills.filter(k => !k.usual && k.on).map(k => k.name), turn = l => l.includes(x.name) ? l.filter(n => n !== x.name) : [...l, x.name]; return save(usual ? { off: turn(names) } : { on: turn(more) }) }
  const from = h('input', { 'aria-label': 'GitHub address or folder', placeholder: 'GitHub address or folder' })
  const add = async (button, address) => {
    if (!address.trim()) return from.focus()
    button.disabled = true
    try { const r = await post('skill', { from: address }), t = await r.json(); if (!r.ok) throw new Error(t.error); await poll(); setup(); toast(`Added ${list(t.added)}`) } catch (e) { toast(`Not added: ${e.message}`); button.disabled = false }
  }
  const skill = k => k.here ? setting(upper(k.name), k.name === 'Whittle style' ? 'Plain, quiet and quick to use' : [k.repo?.replace('https://github.com/', '').replace(/\/tree\/.*/, ''), k.scripts && plural(k.scripts, 'script')].filter(Boolean).join(', '), k.on, () => flip(k, k.usual))
    : h('div', { class: 'set' }, h('div', null, h('span', null, upper(k.name)), h('p', null, 'Not on this computer')), h('button', { onclick: e => add(e.currentTarget, k.repo) }, 'Get it'))
  open(s.ready ? 'Settings' : 'Who should design?', ...[
    h('section', null, group(setting('Go for me', `Uses ${list(s.easy.ais)}, taking turns with ${list(s.easy.skills.map(n => n === 'no skill' ? n : upper(n)))}.`, s.goForMe, () => save({ goForMe: !s.goForMe })))),
    !s.goForMe && h('section', null, h('h3', null, 'Models'), group(s.ais.map(a => setting(a.name, a.model, a.on, () => flip(a, true))))),
    !s.goForMe && h('section', null, h('h3', null, 'Design skills'), group(s.skills.map(skill)), h('form', { class: 'add', onsubmit: e => { e.preventDefault(); add(e.currentTarget.querySelector('button'), from.value) } }, from, h('button', null, 'Add'))),
    h('section', null, group(setting('Open in your own browser', "When off, boards open in T3's browser.", s.ownBrowser, () => save({ ownBrowser: !s.ownBrowser })), setting('Start by itself', 'Opens a board when a task needs a new screen or a redesign.', s.auto, () => save({ auto: !s.auto })))),
    s.ready && h('section', null, group(row('Your taste', 'What Whittle learned from your picks', () => go('taste')))),
    s.ready ? h('p', { class: 'fine' }, 'Models and design skills change from the next board on.')
      : h('div', { class: 'end' }, h('p', { class: 'fine' }, 'The designers see a copy of this screen, so it goes to the companies that run them.'), h('button', { class: 'primary', onclick: async () => { if (await save({ ready: true })) { if (!phone.matches) shut(); send('setup') } } }, 'Start designing')),
  ].filter(Boolean))
  body.scrollTop = at
}

// --- your taste --------------------------------------------------------------------------------------------------------------
async function taste(lessons) {
  open('Your taste')
  try { lessons ??= await (await fetch('api/taste')).json() } catch { return toast('Could not read your taste. Try again.') }
  if (where() !== 'taste') return
  const put = async (rule, to) => { try { const r = await post('taste', { rule, to }); if (!r.ok) throw new Error(r.status); taste(await r.json()) } catch { toast('Not saved. Try again.') } }
  const row = l => {
    const e = h('div', { class: 'set' }), small = (name, i, fn) => h('button', { class: 'ghost icon', 'aria-label': name, title: name, onclick: fn }, icon(i))
    const plain = () => e.replaceChildren(h('div', null, h('span', null, l.rule), h('p', null, `${l.how === 'like' ? 'You like this' : 'You dislike this'}. You said: ${l.words}`)), small('Edit', 'edit', edit), small('Remove', 'remove', ask))
    const ask = () => { e.replaceChildren(h('div', null, 'Remove this for good?'), h('button', { onclick: plain }, 'Cancel'), h('button', { onclick: () => put(l.rule) }, 'Remove')); e.querySelector('button').focus() }
    const edit = () => { const t = h('textarea', { rows: 1, 'aria-label': 'Lesson' }); t.value = l.rule; e.replaceChildren(h('div', null, t), h('button', { onclick: plain }, 'Cancel'), h('button', { onclick: () => t.value.trim() && put(l.rule, t.value) }, 'Save')); t.focus() }
    plain()
    return e
  }
  const part = (name, l) => l.length ? [h('section', null, h('h3', null, name), group(l.map(row)))] : []
  $('#s-body').replaceChildren(...lessons.length ? [...part('From this project', lessons.filter(l => l.mine)), ...part('From other projects', lessons.filter(l => !l.mine)), ...lessons.some(l => !l.mine) ? [h('p', { class: 'fine' }, 'Designers follow what you said in this project. The rest is a hint.')] : []] : [h('p', { class: 'quiet' }, 'Nothing yet. Whittle learns from your notes and what you keep.')])
}

// The page before this one leaves what it knew, so the next screen on a phone is there at once.
function resume() {
  if (!phone.matches) return
  try { kept = JSON.parse(sessionStorage.whittle) } catch { return }
  size = kept.size; delete $('#many').dataset.key; if (kept.inside) history.replaceState(kept.inside, '')
  if (V) Object.assign(V, { items: kept.items, zoom: kept.zoom })
  take(kept.board)
}
addEventListener('pageshow', e => { if (e.persisted) { inside = null; if (screen() === 'board') settle(); resume(); setTimeout(resume, 200) } }) // Chrome can hand over what the last page left a moment late
resume()

;(async function watch() { if (!document.hidden) { await poll(); if (S) showProgress() } setTimeout(watch, 2000) })()
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll() })
