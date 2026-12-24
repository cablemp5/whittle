// Copies a screen out of a running app, so designs start from the real thing.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { measure } from './check.mjs'
import { save } from './store.mjs'

// Runs in the page: a copy of the DOM and its CSS, with every local picture and font as data, so it lives without the app.
const grab = async (slot, hide) => {
  if (!document.querySelector(slot)) throw new Error('nothing matches --slot ' + slot)
  const doc = document.documentElement.cloneNode(true)
  const live = [...document.documentElement.querySelectorAll('*')], copy = [...doc.querySelectorAll('*')], assets = {}
  const b64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob) })
  const draw = (src, w, h) => { const k = Math.min(1, 900 / w), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/webp', .86)) }
  let n = 0
  const save = async (url, el) => {
    if (!url || url.startsWith('data:') || url.startsWith('#')) return url
    if (assets[url]) return assets[url].path
    try {
      let blob = el ? await draw(el, el.videoWidth || el.naturalWidth || el.width, el.videoHeight || el.naturalHeight || el.height) : await (await fetch(url)).blob()
      if (!el && /^image\/(png|jpe?g|webp|gif)/.test(blob.type)) { const b = await createImageBitmap(blob); blob = await draw(b, b.width, b.height) }
      const ext = { 'image/webp': 'webp', 'image/svg+xml': 'svg' }[blob.type] ?? (url.split('?')[0].match(/\.(\w{2,5})$/)?.[1] || 'bin')
      const name = decodeURIComponent(url.split('?')[0].split('/').pop()).replace(/\.\w+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40)
      assets[url] = { path: `assets/${++n}-${name || 'image'}.${ext}`, data: await b64(blob) }
      return assets[url].path
    } catch { return url }
  }
  const css = async text => {
    for (const u of new Set([...text.matchAll(/url\("?([^")]+)"?\)/g)].map(m => m[1]))) { const p = await save(u); if (p !== u) text = text.replaceAll(u, p) }
    return text
  }
  // screens the app keeps mounted but hidden are left out
  const gone = new Set(live.filter(a => a.closest('body') && getComputedStyle(a).display === 'none'))
  for (let i = 0; i < live.length; i++) {
    const a = live[i], b = copy[i]
    if (gone.has(a.parentElement)) { gone.add(a); continue }
    if (gone.has(a)) { b.setAttribute('data-gone', ''); continue }
    if (a.matches('video, canvas')) {
      const img = document.createElement('img'), s = getComputedStyle(a)
      for (const at of a.attributes) if (!['src', 'width', 'height'].includes(at.name)) img.setAttribute(at.name, at.value)
      img.style.cssText += `;width:${s.width};height:${s.height};object-fit:${s.objectFit}`
      img.setAttribute('src', await save(a.currentSrc || 'canvas-' + i, a)); b.replaceWith(img)
    } else if (a.matches('img')) { b.setAttribute('src', await save(a.currentSrc || a.src)); b.removeAttribute('srcset'); b.removeAttribute('loading') }
    else if (a.matches('input')) { b.setAttribute('value', a.value); b.toggleAttribute('checked', a.checked) }
    if (b.getAttribute('style')?.includes('url(')) b.setAttribute('style', await css(b.getAttribute('style')))
  }
  let sheets = ''
  for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) try { sheets += [...s.cssRules].map(r => r.cssText).join('\n') + '\n' } catch {}
  sheets = await css(sheets)
  for (const e of doc.querySelectorAll('script, style, link, iframe, vite-error-overlay, [data-gone]' + (hide ? ', ' + hide : ''))) e.remove()
  const attrs = e => Object.fromEntries([...e.attributes].map(a => [a.name, a.value]))
  const body = doc.querySelector('body'), hole = body.querySelector(slot), full = body.innerHTML, screen = hole.innerHTML
  hole.innerHTML = ''; hole.setAttribute('data-whittle-slot', '')
  const tokens = [...document.body.computedStyleMap()].filter(([k]) => k.startsWith('--')).map(([k]) => k + ': ' + getComputedStyle(document.body).getPropertyValue(k).trim() + ';').join('\n')
  return { css: sheets, tokens, full, screen, frame: body.innerHTML, html: attrs(document.documentElement), body: attrs(document.body), title: document.title,
    assets: Object.values(assets), lost: [...new Set([...full.matchAll(/src="(https?:[^"]+|\/[^"]+)"/g)].map(m => m[1]))] }
}

// Runs in the page: each kind of control on the screen once, with the CSS that draws it. Otherwise every designer digs through the whole stylesheet for the same thing.
const controls = (slot, hide) => {
  const root = document.querySelector(slot), rules = [], css = new Set(), kinds = new Map(), off = e => !!hide && !!e.closest(hide)
  const walk = (list, wrap = x => x) => { for (const r of list) if (r.selectorText) rules.push([r, wrap]); else if (r.cssRules && (!r.media || /width/.test(r.media.mediaText) || matchMedia(r.media.mediaText).matches)) walk(r.cssRules, r.media ? x => wrap(`@media ${r.media.mediaText} { ${x} }`) : wrap) }
  for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) try { walk(s.cssRules) } catch {}
  // how it looks when pressed or pointed at belongs to the same control
  const state = /(?<!\\)::?(before|after|placeholder|marker|selection|hover|focus-visible|focus-within|focus|active|disabled|enabled|checked|-(webkit|moz)-[\w-]+)(?![\w-])/
  const still = s => s.replace(/:not\([^()]*\)/g, n => state.test(n) ? '' : n).replace(new RegExp(state, 'g'), '').replace(/:(is|where|has)\([\s,>+~]*\)/g, '').trim()
  for (const e of root.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=switch], [role=tab], [role=checkbox]')) {
    if (!e.checkVisibility() || e.closest('[aria-hidden=true]') || off(e)) continue
    // a switch often takes its look from an element around it that holds nothing else
    let out = e; while (out.parentElement !== root && out.parentElement.childElementCount === 1 && out.parentElement.classList.length) out = out.parentElement
    const key = [e.tagName, e.type, ...['role', 'aria-checked', 'aria-pressed', 'aria-selected'].map(a => e.getAttribute(a)), e.checked, ...[...e.classList, ...out.classList].sort()].join(' '), k = kinds.get(key)
    if (k) k.count++; else kinds.set(key, { e: out, count: 1 })
  }
  const most = [...kinds.values()].sort((a, b) => b.count - a.count).slice(0, 20), at = e => e.tagName.toLowerCase() + [...e.classList].map(c => '.' + c).join('')
  // the block that repeats most is what the screen is a list of
  const groups = new Map(), alike = e => { let g = groups.get(e.parentElement); if (!g) { g = {}; for (const x of e.parentElement.children) if (x.checkVisibility() && !off(x)) g[at(x)] = (g[at(x)] ?? 0) + 1; groups.set(e.parentElement, g) } return g[at(e)] }
  const row = [...root.querySelectorAll('[class]')].filter(e => e.checkVisibility() && e.childElementCount && !e.closest('svg') && !off(e) && alike(e) > 2).sort((a, b) => alike(b) * b.offsetWidth - alike(a) * a.offsetWidth)[0]
  let room = 4e4 // the rarest controls go without
  for (const e of [...row ? [row] : [], ...most.map(k => k.e)]) {
    const nodes = [e, ...e.querySelectorAll('*')].filter(x => !off(x)); for (let p = e.parentElement; p && p !== root; p = p.parentElement) nodes.push(p)
    for (const [r, wrap] of rules) {
      if (room < 0) break
      const fit = r.selectorText.split(/,(?![^(]*\))/).map(s => s.trim()).filter(s => { const q = still(s); try { return q && !q.startsWith('*') && nodes.some(n => n.matches(q)) } catch { return false } })
      if (!fit.length) continue
      const rule = wrap((fit.join(', ') + r.cssText.slice(r.selectorText.length)).replace(/url\("data:[^"]*"\)/g, 'url(...)').replace(/\s+/g, ' '))
      if (!css.has(rule)) { css.add(rule); room -= rule.length }
    }
  }
  // the copied screen leaves these out too
  const skip = x => off(x) || x.matches('script, style, iframe') || !x.ownerSVGElement && getComputedStyle(x).display === 'none'
  const html = (e, most = 1200) => { const c = e.cloneNode(true), copy = [...c.querySelectorAll('*')]; [...e.querySelectorAll('*')].forEach((x, i) => { if (skip(x)) copy[i].remove() }); for (const x of [c, ...c.querySelectorAll('[src]')]) x.removeAttribute('src'); if (c.outerHTML.length > 900) for (const s of c.querySelectorAll('svg')) s.innerHTML = ''; return c.outerHTML.replace(/\s+/g, ' ').slice(0, most) }
  const box = root.getBoundingClientRect(), s = getComputedStyle(root), up = [], mine = [], tree = []
  for (let y = Math.max(0, Math.ceil(box.top)); y < Math.min(innerHeight, box.bottom); y++) if (root.contains(document.elementFromPoint(box.left + box.width / 2, y))) mine.push(y)
  const walkDown = (e, deep) => { let last; for (const x of e.children) { if (tree.length >= 90 || x.tagName === 'svg' || off(x) || !x.checkVisibility()) continue; const again = alike(x) > 2 && at(x) === last; last = at(x); if (again) continue; tree.push('  '.repeat(deep) + at(x) + (alike(x) > 2 ? ` (${alike(x)} of these)` : '')); if (deep < 7) walkDown(x, deep + 1) } }
  walkDown(root, 0)
  for (let p = root; p && p !== document.documentElement; p = p.parentElement) up.unshift(at(p))
  return { room: `${Math.round(box.width)} by ${Math.round(box.height)} pixels in a window of ${innerWidth} by ${innerHeight}. It sits in ${up.join(' > ')}, with display ${s.display}, padding ${s.padding} and overflow ${s.overflow}. ${mine.length ? `People see the part from ${mine[0]} to ${mine.at(-1) + 1} pixels down the window. The rest is under the app's own bars.` : ''}`,
    tree: tree.join('\n'), row: row && html(row, 3e3),
    list: most.map(({ e, count }) => ({ count, html: html(e), size: `${Math.round(e.getBoundingClientRect().width)} by ${Math.round(e.getBoundingClientRect().height)}` })), css: [...css], cut: room < 0 }
}
const sheet = c => `# The controls on the real screen

Your \`<main data-screen>\` gets ${c.room}

## How the real screen is built

\`\`\`
${c.tree}
\`\`\`
${c.row ? `\nOne of the blocks that repeat:\n\n\`\`\`html\n${c.row}\n\`\`\`\n` : ''}
## Its controls

${c.list.map(k => `${k.count} like this, ${k.size} pixels:\n\n\`\`\`html\n${k.html}\n\`\`\``).join('\n\n')}

## The CSS in app.css that draws them

\`\`\`css
${c.css.join('\n')}
\`\`\`
${c.cut ? '\nThat is not all of it. Search app.css for a class that is missing here.\n' : ''}`

const page = (g, inner) => `<!doctype html>\n<html ${Object.entries(g.html).map(([k, v]) => `${k}="${v.replaceAll('"', '&quot;')}"`).join(' ')}>\n<head><meta charset="utf-8"><title>${g.title}</title><link rel="stylesheet" href="app.css"></head>\n<body ${Object.entries(g.body).map(([k, v]) => `${k}="${v.replaceAll('"', '&quot;')}"`).join(' ')}>\n${inner}\n</body></html>\n`

// Runs in each design: puts the design's <main data-screen> inside the app's real window, so every design has the same true header.
const mount = g => {
  const own = document.querySelector('[data-screen]')
  if (!own) throw new Error('this design has no <main data-screen>')
  for (const [k, v] of Object.entries(g.html)) document.documentElement.setAttribute(k, v)
  for (const [k, v] of Object.entries(g.body)) document.body.setAttribute(k, v)
  const box = document.createElement('div')
  box.innerHTML = g.frame.replaceAll('assets/', '../../kit/assets/')
  box.querySelector('[data-whittle-slot]').append(own)
  document.body.prepend(...box.childNodes)
}

// slot = the element that holds the screen, inside the app's own header and window. hide = things to leave out.
export async function capture(t, run, sizes, { slot, hide }) {
  if (!slot) throw new Error('--slot <css> is required: the element that holds the screen, inside the header and window frame')
  const kit = join(run, 'kit'), g = await t.run(`(${grab})(${JSON.stringify(slot)}, ${JSON.stringify(hide ?? '')})`)
  for (const f of ['assets', 'app.css', 'tokens.txt', 'current.html', 'screen.html', 'frame.js', 'found.json', 'controls.md', 'pictures.png']) rmSync(join(kit, f), { recursive: true, force: true })
  mkdirSync(join(kit, 'assets'), { recursive: true })
  for (const a of g.assets) writeFileSync(join(kit, a.path), Buffer.from(a.data, 'base64'))
  writeFileSync(join(kit, 'app.css'), g.css)
  writeFileSync(join(kit, 'tokens.txt'), g.tokens)
  writeFileSync(join(kit, 'current.html'), page(g, g.full))
  writeFileSync(join(kit, 'screen.html'), g.screen.replaceAll('><', '>\n<'))
  writeFileSync(join(kit, 'frame.js'), `(${mount})(${JSON.stringify({ html: g.html, body: g.body, frame: g.frame })})\n`)
  save(join(kit, 'found.json'), await t.run(`(${measure})()`))
  writeFileSync(join(kit, 'controls.md'), sheet(await t.run(`(${controls})(${JSON.stringify(slot)}, ${JSON.stringify(hide ?? '')})`)))
  if (hide) await t.run(`document.querySelectorAll(${JSON.stringify(hide)}).forEach(e => { e.style.opacity = 0 })`) // not visibility: a child can turn that back on
  for (const [i, s] of sizes.entries()) { await t.resize(s); await t.shot(join(kit, i ? `current-${s.name.toLowerCase()}.png` : 'current.png')) }
  await t.resize(sizes[0])
  return `saved kit/ with ${g.assets.length} pictures and fonts, ${Math.round(g.css.length / 1024)} KB of CSS` + (g.lost.length ? `\nnot saved: ${g.lost.join(', ')}` : '')
}
