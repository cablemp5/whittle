// What Whittle remembers between boards: settings, design skills, taste and past picks. All of it stays in ~/.whittle.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

export const HERE = dirname(dirname(fileURLToPath(import.meta.url)))
export const HOME = process.env.WHITTLE_HOME ?? join(homedir(), '.whittle')
const SETTINGS = join(HOME, 'settings.json'), TASTE = join(HOME, 'taste.jsonl'), HISTORY = join(HOME, 'history.json')

export const json = (file, or) => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : or
// a model wrote it, or a program was cut off, and a broken file must not take the page down
export const soft = (file, or) => { try { return json(file, or) ?? or } catch { return or } }
export const slash = path => path.replaceAll('\\', '/')
// written beside the old file first, so a crash never leaves half a file. Two boards may save at the same moment
export function write(file, text) { const fresh = `${file}.${process.pid}.new`; mkdirSync(dirname(file), { recursive: true }); writeFileSync(fresh, text); swap(fresh, file) }
// Windows does not replace a file while anyone reads it, which takes a moment
function swap(from, to, left = 80) { try { renameSync(from, to) } catch (e) { if (!left || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25); swap(from, to, left - 1) } }
export const save = (file, data) => write(file, JSON.stringify(data, null, 1))

// --- settings: ais = [{name, provider, model, options}] as last seen in T3, off = names switched off, extra = skills the person added
export const settings = () => ({ ready: false, goForMe: true, auto: false, ownBrowser: false, ais: [], off: [], on: [], extra: [], fetched: {}, ...json(SETTINGS, {}) })
export const change = patch => { const s = { ...settings(), ...patch }; save(SETTINGS, s); return s }

// --- design skills ---------------------------------------------------------------------------------------------------
const NO_SKILL = 'no skill', STYLE = 'Whittle style'
// words are what a person may type. The first path that exists wins, newest first where a folder is *.
const KNOWN = [
  { name: 'Claude design skill', words: ['claude', 'anthropic'], repo: 'https://github.com/anthropics/skills/tree/main/skills/frontend-design', paths: ['.claude/plugins/marketplaces/claude-plugins-official/plugins/frontend-design/skills/frontend-design', '.claude/plugins/cache/claude-plugins-official/frontend-design/*/skills/frontend-design', '.claude/skills/frontend-design', '.agents/skills/frontend-design', '.codex/skills/frontend-design'] },
  { name: NO_SKILL, words: ['none', 'stock', 'noskill'] },
  { name: 'taste', words: ['taste'], repo: 'https://github.com/Leonxlnx/taste-skill/tree/main/skills/taste-skill', paths: ['.claude/plugins/cache/taste-skill/taste-skill/*/skills/taste-skill', '.claude/skills/taste-skill', '.agents/skills/taste-skill', '.codex/skills/taste-skill'] },
  { name: 'impeccable', words: ['impeccable'], repo: 'https://github.com/pbakaus/impeccable/tree/main/.claude/skills/impeccable', paths: ['.claude/plugins/synced/*/impeccable/skills/impeccable', '.claude/plugins/cache/impeccable/impeccable/*/skills/impeccable', '.claude/skills/impeccable', '.agents/skills/impeccable', '.codex/skills/impeccable'] },
  { name: 'Hallmark', words: ['hallmark'], repo: 'https://github.com/Nutlope/hallmark/tree/main/skills/hallmark', extra: true, paths: ['.claude/skills/hallmark', '.agents/skills/hallmark', '.codex/skills/hallmark'] },
  { name: STYLE, words: ['whittle'], extra: true },
]
const folders = dir => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter(d => !d.name.startsWith('.') && d.isDirectory()).map(d => join(dir, d.name)) : []
const newest = pattern => pattern.split('/').reduce((dirs, part) => dirs.flatMap(d => part === '*' ? folders(d) : [join(d, part)]), [homedir()])
  .map(d => join(d, 'SKILL.md')).filter(existsSync).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]

// Go for me uses the four that are not extra. A skill the person added, Hallmark and the Whittle style start switched off.
export function skills() {
  const { on, off, extra, fetched } = settings(), got = k => existsSync(fetched[k.name] ?? '') ? fetched[k.name] : null
  const list = KNOWN.map(k => ({ ...k, path: k.name === STYLE ? join(HERE, 'whittle-style.md') : k.paths?.map(newest).find(Boolean) ?? got(k) }))
    .concat(extra.map(e => ({ ...e, words: [e.name.toLowerCase().replace(/\s+/g, '-')], extra: true, added: true, path: existsSync(e.path) ? e.path : null })))
  return list.map(s => ({ name: s.name, words: s.words, repo: s.repo, scripts: s.scripts, added: !!s.added, usual: !s.extra, here: s.name === NO_SKILL || !!s.path, path: s.path && slash(s.path), on: s.extra ? on.includes(s.name) : !off.includes(s.name) }))
}

const SCRIPT = /\.(m?[jt]s|cjs|py|sh|ps1|bat|cmd|rb|pl|php|lua|exe|dll|so|dylib)$/i
const walk = (dir, left = { n: 2e4 }) => readdirSync(dir, { withFileTypes: true }).flatMap(d => {
  if (--left.n < 0) throw new Error('that folder holds too much. Choose the folder of the skill itself')
  return d.name === '.git' || d.isSymbolicLink() ? [] : d.isDirectory() ? walk(join(dir, d.name), left) : [join(dir, d.name)]
})

// Adds a skill from a GitHub page or a folder, switched off, and says where it came from and how many scripts it holds.
export function addSkill(from) {
  const url = from.trim().match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(?:tree|blob)\/([\w.-]+)(?:\/(.+?))?)?\/?$/)
  let root = resolve(from.trim())
  if (url) {
    const [, owner, repo, branch, inside = ''] = url, folder = /\.md$/i.test(inside) ? dirname(inside) : inside, part = folder && folder !== '.', to = join(HOME, 'skills', [owner, repo, ...part ? [folder.replace(/[^\w-]+/g, '-')] : []].join('-')), old = to + '.old', drop = dir => rmSync(dir, { recursive: true, force: true })
    mkdirSync(dirname(to), { recursive: true }); if (existsSync(to)) { drop(old); renameSync(to, old) }
    // the copy that is already here stays when the new one does not arrive
    const git = (...a) => execFileSync('git', a, { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, timeout: 120e3 })
    // only the folder that was asked for: some of these repos are over 100 MB
    try {
      git('clone', '--quiet', '--depth', '1', '--filter=blob:none', ...part ? ['--sparse'] : [], ...branch ? ['--branch', branch] : [], '--', `https://github.com/${owner}/${repo}`, to)
      if (part) git('-C', to, 'sparse-checkout', 'set', '--', folder)
      root = resolve(to, inside)
      if (!existsSync(root)) throw new Error(`nothing at ${from}`)
      if (!(realpathSync(root) + sep).startsWith(realpathSync(to) + sep)) throw new Error('that address leaves its own repo')
    } catch (e) { drop(to); if (existsSync(old)) renameSync(old, to); throw e }
    drop(old)
  } else if (/^https?:/.test(from.trim())) throw new Error('only GitHub addresses and folders on this computer work')
  if (!existsSync(root)) throw new Error(`nothing at ${from}`)
  if (statSync(root).isFile()) root = dirname(root)
  // a skill inside another skill's folder is a part of it. The same skill is often packed once per coding tool, and one copy is enough
  const all = walk(root).filter(f => basename(f) === 'SKILL.md').sort((a, b) => a.split(/[\\/]/).length - b.split(/[\\/]/).length)
  const found = all.filter(f => !all.some(g => g !== f && f.startsWith(dirname(g) + sep)))
  if (!found.length) throw new Error('there is no SKILL.md in there')
  const known = skills().filter(k => !k.added), usual = known.find(k => k.repo && k.repo === from.trim() && !k.here), names = new Set()
  const added = found.flatMap(path => {
    const said = readFileSync(path, 'utf8').match(/^name:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? basename(dirname(path)), own = said.replace(/[,+]/g, ' ').trim().slice(0, 40)
    if (names.has(own.toLowerCase())) return []
    names.add(own.toLowerCase())
    const name = usual?.name ?? (known.some(k => k.name.toLowerCase() === own.toLowerCase()) ? `${own} (added)` : own)
    return [{ name, path, repo: url ? `https://github.com/${url[1]}/${url[2]}` : slash(root), scripts: walk(dirname(path)).filter(f => SCRIPT.test(f)).length }]
  }).slice(0, usual ? 1 : 20)
  const s = settings(), mine = added.map(a => a.name)
  // one of the usual skills that was missing takes its usual place. Anything else joins the list switched off
  change(usual ? { fetched: { ...s.fetched, [usual.name]: added[0].path } } : { extra: [...s.extra.filter(e => !mine.includes(e.name)), ...added], on: s.on.filter(n => !mine.includes(n)) })
  return added
}

// --- which models --------------------------------------------------------------------------------------------------------
const version = model => (model.match(/\d+/g) ?? []).map(Number)
const newer = (a, b) => { const [x, y] = [version(a.model), version(b.model)]; for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0); return 0 }
// The newest of each family T3 lists, so "Opus" always means the latest one.
export function families(ais) {
  const by = new Map()
  for (const a of ais) by.set(a.name, [...by.get(a.name) ?? [], a])
  return [...by.values()].map(l => l.toSorted(newer)[0])
}
export function lineup() {
  const s = settings(), all = families(s.ais), usual = all.filter(a => /^(opus|astra)$/i.test(a.name)), chosen = all.filter(a => !s.off.includes(a.name))
  const known = skills().filter(k => k.here), on = known.filter(k => s.goForMe ? k.usual : k.on)
  const easy = { ais: usual.length ? usual : all, skills: known.filter(k => k.usual) }
  return { all, easy, ais: s.goForMe ? easy.ais : chosen.length ? chosen : all, skills: on.length ? on : known.filter(k => k.name === NO_SKILL), known }
}

// --- your taste: one line per decision {at, run, screen, project, name, private, how, rule, words} -------------------
// A line that cannot be read stays in the file as it is and counts for nothing.
const rows = () => existsSync(TASTE) ? readFileSync(TASTE, 'utf8').split(/\r?\n/).filter(Boolean).map(text => { try { return { text, ...JSON.parse(text) } } catch { return { text } } }) : []
export const decisions = () => rows().filter(d => d.rule)
// a private project's lessons stay in that project
const mayUse = (d, here) => d.project === here.project || !d.private
// Lines as lessons, the most repeated first. When someone changes their mind, the newest answer wins and its count starts over.
// What was said in this project stands on its own: another project never overrules it.
export function lessons(here) {
  const by = new Map()
  for (const d of decisions().filter(d => mayUse(d, here)).sort((a, b) => a.at < b.at ? -1 : 1)) {
    const mine = d.project === here.project, key = `${mine} ${d.rule}`, old = by.get(key), same = old?.how === d.how
    by.set(key, { rule: d.rule, how: d.how, words: d.words, at: d.at, times: same ? old.times + 1 : 1, screens: [...new Set([...same ? old.screens : [], d.screen])], mine, turned: !!old && (!same || old.turned) })
  }
  return [...by.values()].filter(l => l.mine || !by.has(`true ${l.rule}`)).sort((a, b) => b.mine - a.mine || b.times - a.times || (a.at < b.at ? 1 : -1))
}
export function learn(here, how, rule, words) {
  const known = /^\d+$/.test(rule ?? '') ? lessons(here)[rule - 1]?.rule : rule?.trim()
  if (!['like', 'dislike'].includes(how) || !known || !words?.trim()) throw new Error('learn <like|dislike> <lesson, or its number in the list> <their words>')
  mkdirSync(HOME, { recursive: true })
  appendFileSync(TASTE, JSON.stringify({ at: new Date().toISOString(), run: here.run, screen: here.title, project: here.project, private: !!here.private, how, rule: known, words: words.trim() }) + '\n')
}
// Fixing or removing a lesson rewrites the file, so a removed one is really gone. Lines this project may not see are left alone.
export function amend(here, rule, to) {
  write(TASTE, rows().flatMap(({ text, ...d }) => d.rule !== rule || !mayUse(d, here) ? [text] : to ? [JSON.stringify({ ...d, rule: to })] : []).map(l => l + '\n').join(''))
}

const lines = list => list.map(({ n, how, rule, times, screens, at, turned, words }) => `${String(n).padStart(2)}  ${how}s  ${rule}\n      ${times}x, ${screens.join(', ')}, last ${at.slice(0, 10)}${turned ? ', changed their mind' : ''}: "${words}"`).join('\n')
export function tasteText(here) {
  const all = lessons(here).map((l, i) => ({ ...l, n: i + 1 })), mine = all.filter(l => l.mine), other = all.filter(l => !l.mine)
  return [mine.length && `Follow these. They come from this project.\n${lines(mine)}`, other.length && `Hints only. They come from other projects, which may need different things.\n${lines(other)}`, earlier(here)].filter(Boolean).join('\n\n') || 'nothing learned yet'
}

// --- past boards {run folder: {screen, project, private, at, makers, said, built}} -----------------------------------
export const history = () => { try { return json(HISTORY, {}) } catch { console.error('cannot read ' + HISTORY); return {} } }
// reads the file itself, so a damaged history stops here and is never written over
export const remember = (run, entry) => { const all = json(HISTORY, {}); if (entry.said.length) all[run] = entry; else delete all[run]; save(HISTORY, all) }
export const count = (runs, name = m => m) => {
  const sum = {}
  for (const run of runs) for (const [k, v] of Object.entries(run.makers)) { const m = sum[name(k)] ??= { shown: 0, picked: 0 }; m.shown += v.shown; m.picked += v.picked }
  return sum
}
function earlier(here) {
  const runs = Object.entries(history()).filter(([run, e]) => run !== here.dir && e.project === here.project).map(([, e]) => e).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 6)
  return runs.length ? 'Earlier boards in this project\n' + runs.flatMap(e => [`${e.screen}, ${e.at.slice(0, 10)}`, ...e.said.map(s => `  ${s.how} "${s.title}": ${s.idea}${s.parts.map(x => `\n    the part: ${x.label}${x.note ? '. They said: ' + x.note : ''}`).join('')}${s.note ? '\n    they said: ' + s.note : ''}`)]).join('\n') : ''
}
export function score() {
  const runs = Object.values(history()), rows = of => Object.entries(count(runs, of)).sort(([, a], [, b]) => b.picked / b.shown - a.picked / a.shown).map(([k, m]) => `  ${k.padEnd(30)} ${m.picked} of ${m.shown} picked`)
  return [`${runs.length} boards`, 'Models', ...rows(m => m.split(', ')[0]), 'Design skills', ...rows(m => m.split(', ')[1] ?? m), 'Together', ...rows(), 'Built for you', `  ${runs.filter(r => r.built?.picked).length} of ${runs.filter(r => r.built).length} picked`].join('\n')
}
// The maker picked most, four average results added to each so one lucky pick does not beat a long record. Null until there is enough to go on.
export function favorite(ais, list) {
  const runs = Object.values(history()), picks = Object.values(count(runs)).reduce((n, m) => n + m.picked, 0)
  if (runs.length < 3 || picks < 3) return null
  const rate = of => { const sum = count(runs, of), all = Object.values(sum), base = all.reduce((n, m) => n + m.picked, 0) / Math.max(1, all.reduce((n, m) => n + m.shown, 0)); return name => ((sum[name]?.picked ?? 0) + 4 * base) / ((sum[name]?.shown ?? 0) + 4) }
  const ai = rate(m => m.split(', ')[0]), skill = rate(m => m.split(', ')[1] ?? m), best = (l, f) => l.reduce((a, b) => f(b.name) > f(a.name) ? b : a)
  return { ai: best(ais, ai), skill: best(list, skill) }
}
