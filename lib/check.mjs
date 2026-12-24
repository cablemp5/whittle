// What a program can judge about a design. Each function in here runs inside the design's own page.

// Every design: does it work and fit?
export const basics = () => {
  const out = [], seen = e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true
  const screen = document.querySelector('[data-screen]')
  if (!screen) return ['no <main data-screen>']
  if (!screen.innerText.trim()) out.push('the screen is empty')
  for (const i of document.images) if (seen(i) && i.complete && !i.naturalWidth) out.push('broken picture: ' + i.getAttribute('src'))
  const small = [...screen.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && seen(e) && parseFloat(getComputedStyle(e).fontSize) < 11)
  if (small.length) out.push(small.length + ' texts under 11px')
  for (const g of screen.querySelectorAll('[role=group], [role=tablist]')) { const box = g.getBoundingClientRect(); if (seen(g) && getComputedStyle(g).overflowX === 'visible' && [...g.querySelectorAll('button')].some(b => seen(b) && b.getBoundingClientRect().bottom > box.bottom + 1)) out.push('buttons stick out of their group: ' + (g.getAttribute('aria-label') ?? g.className)) }
  if (!screen.querySelector('button, a[href], input, [tabindex]')) out.push('nothing to click')
  return out
}

// How far a design can be scrolled sideways. In most apps that happens in the area around the screen, and the window itself never moves.
export const wide = () => {
  let most = document.documentElement.scrollWidth - innerWidth
  for (let e = document.querySelector('[data-screen]'); e && e !== document.documentElement; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) most = Math.max(most, e.scrollWidth - e.clientWidth)
  return most > 1 ? [`wider than the window by ${most}px`] : []
}

// Things in one column that start a few pixels off the edge the others share: stacked neighbors, and the same thing in every row.
// 6 of 97 designs made earlier had one. Not every one is a mistake, so it is a hint and never keeps a design a draft.
export const edges = () => {
  const root = document.querySelector('[data-screen]') ?? document.body, seen = e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true
  const clear = c => /^(rgba\(0, 0, 0, 0\)|transparent)$/.test(c), range = document.createRange(), all = [...root.querySelectorAll('*')].filter(e => !e.parentElement.closest('svg') && seen(e) && e.getBoundingClientRect().width > 0)
  const start = new Map(all.map(e => { // where a person sees it begin: its own box when it has one, or else its words
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), node = [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim())
    if (e.matches('img, svg, button, input, select, canvas, video') || !clear(s.backgroundColor) || parseFloat(s.borderLeftWidth) && !clear(s.borderLeftColor)) return [e, r.left]
    if (!node || !/^(start|left)$/.test(s.textAlign)) return [e, null]
    range.selectNodeContents(node); return [e, range.getClientRects()[0]?.left ?? null]
  }))
  const first = e => start.get(e) ?? Math.min(...[...e.querySelectorAll('*')].map(x => start.get(x)).filter(x => x != null))
  const groups = [], add = l => { l = l.filter(([, x]) => Number.isFinite(x)); if (l.length > 3) groups.push(l) }
  for (const p of [root, ...all]) { const l = [...p.children].filter(e => start.has(e)), at = l.map(e => e.getBoundingClientRect()); if (at.every((r, i) => !i || r.top >= at[i - 1].bottom - 1)) add(l.map(e => [e, first(e)])) }
  const same = new Map(); for (const e of all) if (start.get(e) != null) { const k = [e, e.parentElement, e.parentElement.parentElement].map(x => x?.tagName + '.' + (x?.getAttribute('class') ?? '')).join(); same.set(k, [...same.get(k) ?? [], [e, start.get(e)]]) }
  for (const l of same.values()) add(l)
  const out = new Set(), told = [], name = e => '"' + (e.getAttribute('aria-label') || e.innerText || e.getAttribute('class') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40) + '"'
  const share = (l, x) => { const near = l.filter(([, y]) => Math.abs(y - x) < 5.5), edge = [...new Set(near.map(([, y]) => y))].map(y => near.filter(([, z]) => Math.abs(z - y) < .75)).sort((a, b) => b.length - a.length)[0]; return edge.length > 2 && edge.length >= near.length * .6 && edge }
  for (const l of groups) for (const [x, edge] of [...new Set(l.map(([, x]) => x))].map(x => [x, share(l, x)])) if (edge) for (const [e] of l.filter(([, y]) => y === x)) {
    const off = x - edge[0][1]
    if (Math.abs(off) >= 1.5 && !told.some(x => x.contains(e) || e.contains(x))) told.push(e) && out.add(`${name(e)} starts ${Math.abs(off).toFixed(0)}px ${off < 0 ? 'left' : 'right'} of ${name(edge[0][0])} and ${edge.length - 1} others`)
  }
  return [...out].slice(0, 3)
}

// The Whittle style's rules that can be measured. touch says whether this size is a phone.
export const style = ({ touch }) => {
  const out = [], root = document.querySelector('[data-screen]') ?? document.body
  const seen = e => (e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true) && e.getBoundingClientRect().width > 0
  const all = [...root.querySelectorAll('*')].filter(e => !e.closest('svg') || e.tagName === 'svg').filter(seen), css = new Map(all.map(e => [e, getComputedStyle(e)]))
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = c => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data] }
  const vivid = c => { const [r, g, b, a] = rgba(c); return a > 25 && Math.max(r, g, b) - Math.min(r, g, b) > 60 }
  const text = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' ').replace(/\s+/g, ' ').trim()
  const name = e => { const t = (e.getAttribute('aria-label') || e.innerText || e.className?.baseVal || e.className || e.tagName).toString().trim().replace(/\s+/g, ' '); return `"${t.slice(0, 40)}"` }
  const say = (rule, list) => { if (list.length) out.push(`${rule}: ${list.slice(0, 3).map(name).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`) }

  say('all caps', all.filter(e => { const t = text(e); return t && (css.get(e).textTransform === 'uppercase' && /[a-z]{2}/i.test(t) || /\p{Lu}{3,}[\s-]+\p{Lu}{2,}/u.test(t) && t === t.toUpperCase()) }))
  // the character may sit in its own element between two words, so look at whole lines too
  const joined = /\S\s*[·•|∙⋅]\s*\S|\S\s+[/–—]\s+\S/
  const joins = all.filter(e => joined.test(text(e)) || /^[·•|∙⋅/–—]$/.test(text(e)) || ['::before', '::after'].some(p => /^"\s*[·•|∙⋅/–—]\s*"$/.test(getComputedStyle(e, p).content)))
  say('words joined with a separator character', joins)
  say('padded number', all.filter(e => /^0\d$/.test(text(e))))
  say('gradient', all.filter(e => /gradient\(/.test(css.get(e).backgroundImage) || ['::before', '::after'].some(p => { const s = getComputedStyle(e, p); return s.content !== 'none' && /gradient\(/.test(s.backgroundImage) })))
  // a glow is a colored, blurred shadow. A plain dark shadow under a menu is fine
  const glow = v => v !== 'none' && v.split(/,(?![^(]*\))/).some(s => { const c = s.match(/(?:rgba?|oklch|oklab|color|hsla?)\([^)]*\)|#\w+/)?.[0], n = s.replace(c ?? '', '').match(/-?[\d.]+px/g)?.map(parseFloat) ?? []; return c && n[2] >= 6 && !/inset/.test(s) && vivid(c) })
  say('glow', all.filter(e => glow(css.get(e).boxShadow) || css.get(e).textShadow !== 'none' && glow(css.get(e).textShadow) || glow((css.get(e).filter.match(/drop-shadow\((.*)\)/)?.[1]) ?? 'none')))
  const side = (e, s) => css.get(e)[`border${s}Style`] !== 'none' && rgba(css.get(e)[`border${s}Color`])[3] > 12 ? parseFloat(css.get(e)[`border${s}Width`]) : 0
  say('colored left border', all.filter(e => side(e, 'Left') >= 2 && side(e, 'Left') > Math.max(side(e, 'Right'), side(e, 'Top')) && vivid(css.get(e).borderLeftColor)))
  const control = e => e.matches('button, input, select, textarea, a, kbd, img, [role=switch], [role=checkbox], [role=button], [role=tab], [role=tablist], [role=group]') || !!e.closest('button, [role=switch]')
  const boxed = new Set(all.filter(e => !control(e) && ['Left', 'Right', 'Top', 'Bottom'].every(s => side(e, s) > 0)))
  say('bordered box inside another', [...boxed].filter(e => { for (let p = e.parentElement; p && p !== root.parentElement; p = p.parentElement) if (boxed.has(p)) return true; return false }))
  // Lucide's, Tabler's and Heroicons' sparkles, by name or by the start of the drawing
  say('sparkles icon', [...root.querySelectorAll('svg, i, img, use')].filter(e => seen(e) && (/sparkle/i.test(`${e.getAttribute('class')} ${e.getAttribute('data-icon')} ${e.getAttribute('data-lucide')} ${e.getAttribute('aria-label')} ${e.getAttribute('href')} ${e.getAttribute('src')}`) || /M9\.937 15\.5|M11\.017 2\.814|M16 18a2 2 0 0 1 2 2|M9\.813 15\.904/.test(e.innerHTML))).concat(all.filter(e => /[✨❇✦✧]/u.test(text(e)))))
  const filled = all.filter(e => e.matches('button, a, [role=button], input[type=submit]') && !e.matches('[role=switch], [role=tab], [aria-pressed], [aria-selected], [aria-checked], [aria-current]') && vivid(css.get(e).backgroundColor) && rgba(css.get(e).backgroundColor)[3] > 200)
  if (filled.length > 1) say(`${filled.length} filled buttons, and one is the limit`, filled)
  const target = e => { const r = e.getBoundingClientRect(); return e.closest('label')?.getBoundingClientRect() ?? r }, least = touch ? 44 : 28
  say(`smaller than ${least}px to ${touch ? 'tap' : 'click'}`, all.filter(e => e.matches('button, select, input:not([type=hidden]), [role=button], [role=switch], [role=tab]') && !e.disabled && Math.max(target(e).height, parseFloat(getComputedStyle(e, '::after').height) || 0, parseFloat(getComputedStyle(e, '::before').height) || 0) < least - .5))
  return out
}

// Is every color, font, corner and control one the design system has? system = {colors, fonts, radii, controls: {button: {heights, radii}, input: {...}}, allow: {...}}
export const system = rules => {
  const out = [], root = document.querySelector('[data-screen]') ?? document.body, bad = {}
  const seen = e => (e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true) && e.getBoundingClientRect().width > 0
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = c => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data] }
  // Canvas stores see-through colors rounded, so those get more room. A color may be used fainter than the system has it, never stronger
  const allowed = (rules.colors ?? []).map(rgba), near = c => allowed.some(a => a.slice(0, 3).every((v, i) => Math.abs(v - c[i]) <= (c[3] < 250 ? 10 : 3)) && c[3] <= a[3] + 15)
  const fonts = (rules.fonts ?? []).map(f => f.toLowerCase().replace(/["']/g, '').trim())
  const note = (what, value, e) => { (bad[what] ??= new Map()).set(value, (bad[what].get(value) ?? 0) + 1) }
  const hex = c => '#' + c.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName !== 'svg' || !seen(e)) continue
    const s = getComputedStyle(e), words = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()), color = v => { const c = rgba(v); if (c[3] > 12 && !near(c)) note('color', hex(c), e) }
    if (allowed.length) {
      color(s.backgroundColor); if (words) color(s.color)
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== 'none') color(s[`border${side}Color`])
      for (const c of s.backgroundImage.match(/(?:rgba?|oklch|oklab|hsla?)\([^)]*\)/g) ?? []) color(c)
    }
    if (words && fonts.length) { const f = s.fontFamily.split(',')[0].toLowerCase().replace(/["']/g, '').trim(); if (!fonts.includes(f)) note('font', f, e) }
    const box = e.getBoundingClientRect(), least = Math.min(box.height, box.width), round = v => Math.min((parseFloat(v) || 0) * (v.includes('%') ? least / 100 : 1), least / 2), radius = round(s.borderTopLeftRadius)
    const drawn = rgba(s.backgroundColor)[3] > 12 || parseFloat(s.borderTopWidth) > 0 || e.matches('img, video')
    const fits = list => radius < .5 || list.some(r => Math.abs(r - radius) <= .6 || r >= 999 && radius >= least / 2 - .6)
    if (rules.radii?.length && drawn && !fits(rules.radii)) note('corner', Math.round(radius * 10) / 10 + 'px', e)
    for (const [kind, want] of Object.entries(rules.controls ?? {})) if (e.matches(kind)) {
      if (want.heights?.length && !want.heights.some(h => Math.abs(h - box.height) <= 1)) note(kind + ' height', Math.round(box.height) + 'px', e)
      if (want.radii?.length && !fits(want.radii)) note(kind + ' corner', Math.round(radius * 10) / 10 + 'px', e)
    }
  }
  for (const [what, values] of Object.entries(bad)) { const l = [...values].sort((a, b) => b[1] - a[1]); out.push(`${what} not in the design system: ${l.slice(0, 5).map(([v, n]) => `${v} (${n}x)`).join(', ')}`) }
  return out
}

// Every answer to an open question has to work like the design itself, and look different from the first one.
export async function choices(t, list) {
  // something that never stops moving would make any two pictures different
  const out = [], look = async () => { await t.run(`document.getAnimations().forEach(a => { if (a.effect?.getComputedTiming().endTime === Infinity) { a.pause(); a.currentTime = 0 } })`); return (await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data }
  const set = (key, value) => t.run(`(() => { document.documentElement.setAttribute('data-${key}', '${value}'); dispatchEvent(new CustomEvent('choice', { detail: { key: '${key}', value: '${value}' } })) })()`).then(() => t.run(settle))
  for (const { name, key, options: [first, ...rest] } of list) {
    if (await t.run(`document.documentElement.getAttribute('data-${key}')`) !== first.value) out.push(`${name}: <html> must start with data-${key}="${first.value}"`)
    await set(key, first.value); const before = await look()
    for (const o of rest) {
      await set(key, o.value); if (await look() === before) out.push(`choosing "${name}: ${o.name}" changes nothing you can see`)
      out.push(...[...await t.run(`(${basics})()`), ...await t.run(`(${wide})()`)].map(p => `with ${name}: ${o.name}: ${p}`))
    }
    await set(key, first.value)
  }
  return out
}

// The same facts read off the copied screen, as a starting point for the rules.
export const measure = () => {
  const seen = e => (e.checkVisibility?.() ?? true) && e.getBoundingClientRect().width > 0, tally = {}, add = (k, v) => { const m = tally[k] ??= new Map(); m.set(v, (m.get(v) ?? 0) + 1) }
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('svg') || !seen(e)) continue
    const s = getComputedStyle(e), words = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()), clear = /^(rgba\(0, 0, 0, 0\)|transparent)$/, box = e.getBoundingClientRect()
    if (!clear.test(s.backgroundColor)) add('colors', s.backgroundColor)
    if (words) { add('colors', s.color); add('fonts', s.fontFamily.split(',')[0].replace(/["']/g, '').trim()) }
    if (parseFloat(s.borderTopWidth) && s.borderTopStyle !== 'none' && !clear.test(s.borderTopColor)) add('colors', s.borderTopColor)
    const r = parseFloat(s.borderTopLeftRadius) * (s.borderTopLeftRadius.includes('%') ? Math.min(box.height, box.width) / 100 : 1); if (r) add('radii', r >= box.height / 2 - 1 ? 999 : r)
    for (const kind of ['button', 'input']) if (e.matches(kind)) { add(kind + ' heights', Math.round(box.height)); if (r) add(kind + ' radii', r >= box.height / 2 - 1 ? 999 : r) }
  }
  const list = k => [...tally[k] ?? []].sort((a, b) => b[1] - a[1]).map(([v]) => v)
  return { colors: list('colors'), fonts: list('fonts'), radii: list('radii'), controls: Object.fromEntries(['button', 'input'].filter(k => tally[k + ' heights']).map(k => [k, { heights: list(k + ' heights'), radii: list(k + ' radii') }])) }
}

// Hover and select things the way a person would, and see whether anything moves or changes weight.
export async function moves(t) {
  const out = new Set()
  await t.run(`window.__w = (() => {
    const root = document.querySelector('[data-screen]') ?? document.body, seen = e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0
    const inside = r => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
    const pick = (q, n) => [...root.querySelectorAll(q)].filter(e => seen(e) && inside(e.getBoundingClientRect())).slice(0, n)
    const near = e => [e, ...e.parentElement.children, e.parentElement].filter(x => x !== root)
    let last
    const at = (e, again) => (again ? last : last = near(e)).map(x => { const s = getComputedStyle(x), spins = x.getAnimations().some(a => a instanceof CSSAnimation); return [x.offsetLeft, x.offsetTop, x.offsetWidth, x.offsetHeight, s.fontWeight, spins ? '' : [s.transform, s.scale, s.translate].join()] })
    const name = e => '"' + (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40) + '"'
    return { hover: pick('button, a, li, tr, [role=button], [role=option], [role=tab], [tabindex]', 24), choose: pick('[role=tab], [aria-pressed], [aria-selected], [aria-current], [role=option]', 8), at, name }
  })(); 1`)
  const centre = e => `(() => { const r = ${e}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`
  // the thing itself comes first. A highlight that slides behind it may move, and a neighbor may appear or go
  const differ = (a, b) => a[0][5] !== b[0][5] || a.some((x, i) => x[2] && b[i][2] && x.slice(0, 4).some((v, k) => Math.abs(v - b[i][k]) > .6))
  for (const [list, what] of [['hover', 'moves on hover'], ['choose', 'moves when selected']]) for (let i = 0, n = await t.run(`__w.${list}.length`); i < n; i++) {
    const e = `__w.${list}[${i}]`
    if (!await t.run(`${e}.isConnected`)) continue
    await t.mouse('mouseMoved', 1, 1); await t.run(settle)
    const before = await t.run(`__w.at(${e})`), [x, y] = await t.run(centre(e))
    await t.mouse('mouseMoved', x, y)
    if (list === 'choose') { await t.mouse('mousePressed', x, y); await t.mouse('mouseReleased', x, y) }
    await t.run(settle)
    // a design that redraws itself on click made a new element, so there is nothing to compare
    if (!await t.run(`${e}.isConnected`)) continue
    const after = await t.run(`__w.at(${e}, true)`)
    if (differ(before, after)) out.add(`${what}: ${await t.run(`__w.name(${e})`)}`)
    else if (before.some((b, k) => b[2] && after[k][2] && b[4] !== after[k][4])) out.add(`font weight changes ${list === 'hover' ? 'on hover' : 'when selected'}: ${await t.run(`__w.name(${e})`)}`)
  }
  return [...out].slice(0, 3)
}
// two frames, then the end of any short transition
const settle = `new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(async () => { await Promise.race([Promise.allSettled(document.getAnimations().map(a => a.finished)), new Promise(r => setTimeout(r, 350))]); ok(1) })))`
