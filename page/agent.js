// Runs inside each locked design. It talks to the board page through messages only, because neither side can reach the other.
(() => {
  const board = window.parent
  if (board === window) return // opened by itself, such as for a picture
  const say = (what, data) => board.postMessage({ whittle: what, ...data }, '*')
  let mode = '', chain = [], level = 0, box = null
  const root = document.documentElement
  const words = e => [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim())
  const path = x => { const p = []; for (; x.parentElement && x.tagName !== 'BODY'; x = x.parentElement) { if (x.id) { p.unshift('#' + CSS.escape(x.id)); break } p.unshift(x.tagName.toLowerCase() + `:nth-child(${[...x.parentElement.children].indexOf(x) + 1})`) } return p.join(' > ') }
  const find = s => { try { return document.querySelector(s) } catch { return null } }

  // the piece of a part that can be seen: a list that scrolls hides the rest
  function shown(e) {
    const r = e.getBoundingClientRect(), edge = 2 / (mark.scale || 1), cut = [r.left, r.top, r.right, r.bottom], to = (l, t, r, b) => [l, t, r, b].forEach((v, i) => { cut[i] = Math[i < 2 ? 'max' : 'min'](cut[i], v) })
    for (let s = getComputedStyle(e); s.position !== 'fixed' && (e = s.position === 'absolute' ? e.offsetParent : e.parentElement) && e !== root && e !== document.body;) { s = getComputedStyle(e); if (s.overflow !== 'visible') { const q = e.getBoundingClientRect(); to(q.left, q.top, q.right, q.bottom) } }
    to(edge, edge, innerWidth - edge, innerHeight - edge)
    return { x: cut[0], y: cut[1], w: Math.max(1, cut[2] - cut[0]), h: Math.max(1, cut[3] - cut[1]) }
  }
  // Runs on every frame while a part is marked, because things move. An app can zoom its whole page, and that zooms the box too, so the box is placed by where it really lands.
  function mark() {
    const e = mode && chain[level]
    cancelAnimationFrame(mark.next)
    if (!e?.isConnected) { box?.remove(); box = null; return }
    if (!box) { box = document.createElement('div'); root.append(box); box.at = { x: 0, y: 0, w: 100, h: 100 }; place(box.at, 1) }
    const want = shown(e), is = box.getBoundingClientRect(), k = is.width / box.at.w || 1, to = { x: box.at.x + (want.x - is.x) / k, y: box.at.y + (want.y - is.y) / k, w: want.w / k, h: want.h / k }
    if (Object.keys(to).some(i => Math.abs(to[i] - box.at[i]) > .05)) place(box.at = to, k)
    mark.next = requestAnimationFrame(mark)
  }
  function place({ x, y, w, h }, k) { const line = 2 / (mark.scale || 1) / k; box.style.cssText = `all:initial;position:fixed;pointer-events:none;z-index:2147483647;box-sizing:border-box;left:${x}px;top:${y}px;width:${w}px;height:${h}px;outline:${line}px solid #346bf1;background:rgb(52 107 241/.14);border-radius:${2 * line}px` }
  // the words under the pointer, or the closest ones within a finger's width. An invisible button often covers a whole card, so what is around it counts too
  function nearWords(x, { clientX: a, clientY: b }) {
    if (words(x)) return x
    const away = e => { const r = e.getBoundingClientRect(); return Math.hypot(Math.max(r.left - a, 0, a - r.right), Math.max(r.top - b, 0, b - r.bottom)) }
    for (; x; x = x.parentElement) { const near = [...x.querySelectorAll('*')].filter(e => words(e) && !e.matches('script, style')).map(e => [away(e), e]).filter(([d]) => d < 24).sort((a, b) => a[0] - b[0]).find(([, e]) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })); if (near) return near[1] }
    return null
  }
  // each step up must be a visibly bigger area
  function aim(x, e) {
    if (mode === 'words') x = nearWords(x, e)
    if (x === aim.at) return
    aim.at = x; chain = []; level = 0
    if (mode === 'words') { if (x) chain = [x] }
    else for (let size = 0; x && x !== root && x !== document.body; x = x.parentElement) { const r = x.getBoundingClientRect(), s = shown(x), a = s.w * s.h; if (r.width >= 24 && r.height >= 16 && a > size * 1.15) { chain.push(x); size = a } }
    mark(); say('spot', { on: !!chain.length, up: chain.length > 1, down: false })
  }
  function step(d) { if (!chain.length) return; level = Math.max(0, Math.min(chain.length - 1, level + d)); mark(); say('spot', { on: true, up: level < chain.length - 1, down: level > 0 }) }
  function take() {
    const e = chain[level]
    if (!e) return
    const text = (e.getAttribute('aria-label') || e.innerText || e.getAttribute('alt') || e.getAttribute('title') || '').trim().replace(/\s+/g, ' ')
    if (mode === 'words') say('words', { selector: path(e), text: words(e).data.trim().slice(0, 300) })
    else say('part', { selector: path(e), label: text.slice(0, 48) || 'Picture or shape' })
  }
  function set(to) { mode = to; chain = []; aim.at = null; root.style.cursor = to === 'part' ? 'crosshair' : ''; mark() }

  // while picking, nothing in the design reacts
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation() }
  addEventListener('pointermove', e => { if (mode && e.pointerType === 'mouse') { e.stopImmediatePropagation(); aim(e.target, e) } }, true)
  for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'submit']) addEventListener(t, e => { if (mode) { if (t !== 'pointerdown' && t !== 'pointerup') stop(e); else e.stopImmediatePropagation() } }, true)
  addEventListener('click', e => { if (!mode) return; stop(e); if (e.pointerType === 'mouse' || mode === 'words' || e.detail === 0) { aim(e.target, e); take() } else aim(e.target, e) }, true)
  addEventListener('wheel', e => { if (mode === 'part') { stop(e); step(e.deltaY < 0 ? 1 : -1) } }, { capture: true, passive: false })
  addEventListener('keydown', e => { if (e.key === 'Escape' && (mode || !e.defaultPrevented)) say('escape') })

  // a sideways swipe moves to the next design, unless the finger is on something that scrolls sideways itself
  let from = null
  root.style.overscrollBehaviorX = 'none' // else Chrome also goes a page back
  addEventListener('touchstart', e => { const slides = e.composedPath().some(x => x.scrollWidth > x.clientWidth + 1 && x.nodeType === 1 && /auto|scroll/.test(getComputedStyle(x).overflowX)) || e.target.matches?.('input[type=range]'); from = e.touches.length === 1 && !slides && !mode ? [e.touches[0].screenX, e.touches[0].screenY] : null }, { capture: true, passive: true })
  addEventListener('touchend', e => { if (!from || e.touches.length) return; const x = e.changedTouches[0].screenX - from[0], y = e.changedTouches[0].screenY - from[1]; from = null; if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 2) say('swipe', { to: x < 0 ? 1 : -1 }) }, { capture: true, passive: true })

  addEventListener('message', e => {
    if (e.source !== board || !e.data?.board) return
    const m = e.data
    if (m.board === 'mode') { mark.scale = m.scale; set(m.mode) }
    if (m.board === 'step') step(m.by)
    if (m.board === 'take') take()
    if (m.board === 'slider') root.style.setProperty(m.var, m.value)
    if (m.board === 'unslide') root.style.removeProperty(m.var)
    if (m.board === 'choice') { root.setAttribute('data-' + m.key, m.value); dispatchEvent(new CustomEvent('choice', { detail: { key: m.key, value: m.value } })) }
    if (m.board === 'write') { const t = find(m.selector) && words(find(m.selector)); if (t) t.data = m.text }
  })
  const ready = () => say('ready', { vars: Object.fromEntries([...new URLSearchParams(location.search).getAll('var')].map(v => [v, parseFloat(getComputedStyle(root).getPropertyValue(v))])) })
  document.readyState === 'complete' ? ready() : addEventListener('load', ready)
})()
