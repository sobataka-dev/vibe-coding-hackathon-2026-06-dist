import { chromium } from 'playwright'

const WEB = 'http://localhost:3000'
const API = 'http://localhost:4000'
const results = []
const pass = (n, d = '') => { results.push({ n, ok: true, d }); console.log(`PASS  ${n}  ${d}`) }
const fail = (n, d = '') => { results.push({ n, ok: false, d }); console.log(`FAIL  ${n}  ${d}`) }

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Tokyo' })
const page = await ctx.newPage()

// ---- collect console errors / page errors across the whole run ----
const consoleErrors = []
const pageErrors = []
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', (e) => pageErrors.push(e.message))

const noOverflow = async (label) => {
  const o = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }))
  if (o.sw <= o.iw + 1) pass(`layout:no-h-overflow ${label}`, `sw=${o.sw} iw=${o.iw}`)
  else fail(`layout:no-h-overflow ${label}`, `sw=${o.sw} > iw=${o.iw}`)
}

// ============ DESKTOP ============
// list
await page.goto(WEB, { waitUntil: 'networkidle' })
await page.screenshot({ path: 'shots/a-list-desktop.png', fullPage: true })
await noOverflow('list@1280')

// long-title row: title clipped, date single-line, date not overlapping title
try {
  const longRow = page.locator('a', { hasText: 'Detailed Quarterly Business Review' })
  const titleSpan = longRow.locator('span.font-medium').first()
  const dateSpan = longRow.locator('span.text-gray-500').first()
  const clipped = await titleSpan.evaluate(el => el.scrollWidth > el.clientWidth + 1)
  const tb = await titleSpan.boundingBox(); const db = await dateSpan.boundingBox()
  const dateOneLine = db.height < 30
  const noOverlap = (tb.x + tb.width) <= db.x + 1
  if (clipped && dateOneLine && noOverlap) pass('#6 long-title layout', `clipped, date 1-line, no overlap`)
  else fail('#6 long-title layout', `clipped=${clipped} dateH=${Math.round(db.height)} overlap=${!noOverlap}`)
} catch (e) { fail('#6 long-title layout', e.message) }

// #1 date JST
try {
  const txt = await page.locator('a', { hasText: 'Early Morning Standup' }).innerText()
  txt.includes('2026-04-16') ? pass('#1 date JST', '04-16') : fail('#1 date JST', txt.replace(/\n/g, ' '))
} catch (e) { fail('#1 date JST', e.message) }

// #3 pills + sidebar filter
try {
  const pills = await page.$$eval('span.rounded-full', e => e.length)
  pills > 0 ? pass('#3 pills render', `${pills}`) : fail('#3 pills render', '0')
  await page.click('aside button:has-text("acme-corp")')
  await page.waitForTimeout(400)
  const rows = await page.$$eval('a[href^="/meetings/"]:not([href="/meetings/new"])', a => a.length)
  rows === 2 ? pass('#3 tag filter acme-corp', '2 rows') : fail('#3 tag filter acme-corp', `${rows}`)
  await page.screenshot({ path: 'shots/a-tagfilter.png', fullPage: true })
} catch (e) { fail('#3 tags', e.message) }

// #4 search (and combine: search clears tag? test independently)
try {
  await page.goto(WEB, { waitUntil: 'networkidle' })
  await page.fill('input[type=search]', 'Datadog')
  await page.waitForTimeout(400)
  const rows = await page.$$eval('a[href^="/meetings/"]:not([href="/meetings/new"])', a => a.map(x => x.innerText.split('\n')[0]))
  rows.length === 1 && rows[0].includes('Vendor') ? pass('#4 body search', rows[0]) : fail('#4 body search', rows.join('|'))
  // empty-state
  await page.fill('input[type=search]', 'zzzznomatch')
  await page.waitForTimeout(400)
  const empty = await page.locator('text=No meetings found').count()
  empty === 1 ? pass('#4 empty state', 'shown') : fail('#4 empty state', `${empty}`)
  await page.screenshot({ path: 'shots/a-search-empty.png', fullPage: true })
} catch (e) { fail('#4 search', e.message) }

// detail: buttons + pills + export
let vendorId
try {
  const all = await (await fetch(`${API}/api/meetings`)).json()
  vendorId = all.find(x => x.title.includes('Vendor Evaluation')).id
  await page.goto(`${WEB}/meetings/${vendorId}`, { waitUntil: 'networkidle' })
  await noOverflow('detail@1280')
  const btns = await page.$$eval('button, a', e => e.map(x => x.innerText.trim()).filter(Boolean))
  const hasAll = ['Edit', 'Export MD', 'Delete'].every(b => btns.some(x => x === b))
  hasAll ? pass('#2/#5 detail actions', 'Edit/Export MD/Delete present') : fail('#2/#5 detail actions', btns.join('|'))
  const pills = await page.$$eval('span.rounded-full', e => e.map(x => x.innerText))
  pills.length ? pass('#3 detail pills', pills.join(',')) : fail('#3 detail pills', 'none')
  await page.screenshot({ path: 'shots/a-detail.png', fullPage: true })
  // export
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Export MD")')])
  const fn = dl.suggestedFilename()
  let c = ''; const s = await dl.createReadStream(); for await (const ch of s) c += ch
  fn.endsWith('.md') && c.includes('# Vendor Evaluation') && c.includes('Datadog')
    ? pass('#5 md export', `${fn} (${c.length}b)`) : fail('#5 md export', `${fn}`)
} catch (e) { fail('detail/export', e.message) }

// edit page loads tags + date correctly (#1 + #3 on edit)
try {
  await page.goto(`${WEB}/meetings/${vendorId}/edit`, { waitUntil: 'networkidle' })
  const dateVal = await page.inputValue('input[type=date]')
  const tagsVal = await page.inputValue('input[placeholder*="comma-separated"]')
  await noOverflow('edit@1280')
  await page.screenshot({ path: 'shots/a-edit.png', fullPage: true })
  dateVal === '2026-03-18' ? pass('#1 edit date prefilled local', dateVal) : fail('#1 edit date prefilled local', dateVal)
  tagsVal.includes('globex') ? pass('#3 edit tags prefilled', tagsVal) : fail('#3 edit tags prefilled', tagsVal)
} catch (e) { fail('edit page', e.message) }

// new page default date = today JST (2026-06-04)
try {
  await page.goto(`${WEB}/meetings/new`, { waitUntil: 'networkidle' })
  const dv = await page.inputValue('input[type=date]')
  await page.screenshot({ path: 'shots/a-new.png', fullPage: true })
  dv === '2026-06-04' ? pass('#1 new default date JST today', dv) : fail('#1 new default date JST today', dv)
} catch (e) { fail('new page', e.message) }

// ============ MOBILE 390px ============
const mctx = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'Asia/Tokyo' })
const mp = await mctx.newPage()
const mErrors = []
mp.on('pageerror', e => mErrors.push(e.message))
try {
  await mp.goto(WEB, { waitUntil: 'networkidle' })
  const o = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  await mp.screenshot({ path: 'shots/a-list-mobile.png', fullPage: true })
  o.sw <= o.iw + 1 ? pass('layout:mobile list no-h-overflow', `sw=${o.sw} iw=${o.iw}`) : fail('layout:mobile list no-h-overflow', `sw=${o.sw} iw=${o.iw}`)
  // mobile: after responsive fix the sidebar should stack, so the title column is wide enough to be readable
  const titleW = await mp.locator('a[href^="/meetings/"]:not([href="/meetings/new"]) span.font-medium').first().evaluate(el => el.clientWidth)
  // >190px proves the sidebar stacked (was ~140px when it sat beside the list, ~214px stacked)
  titleW > 190 ? pass('layout:mobile title column readable', `title clientWidth=${Math.round(titleW)}px (sidebar stacked)`) : fail('layout:mobile title column readable', `only ${Math.round(titleW)}px — sidebar still stealing width`)
  await mp.goto(`${WEB}/meetings/${vendorId}`, { waitUntil: 'networkidle' })
  const o2 = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  await mp.screenshot({ path: 'shots/a-detail-mobile.png', fullPage: true })
  o2.sw <= o2.iw + 1 ? pass('layout:mobile detail no-h-overflow', `sw=${o2.sw} iw=${o2.iw}`) : fail('layout:mobile detail no-h-overflow', `sw=${o2.sw} iw=${o2.iw}`)
} catch (e) { fail('mobile', e.message) }

// ============ console / page errors ============
consoleErrors.length === 0 ? pass('no console errors', '') : fail('no console errors', consoleErrors.slice(0, 5).join(' || '))
pageErrors.length === 0 ? pass('no page (JS) errors', '') : fail('no page (JS) errors', pageErrors.slice(0, 5).join(' || '))
mErrors.length === 0 ? pass('no mobile JS errors', '') : fail('no mobile JS errors', mErrors.slice(0, 5).join(' || '))

await browser.close()

console.log('\n================ AUDIT SUMMARY ================')
const ok = results.filter(r => r.ok).length
results.forEach(r => console.log(`${r.ok ? '✅' : '❌'} ${r.n} — ${r.d}`))
console.log(`\n${ok}/${results.length} checks passed`)
if (consoleErrors.length) { console.log('\nCONSOLE ERRORS:'); consoleErrors.forEach(e => console.log(' -', e)) }
if (pageErrors.length) { console.log('\nPAGE ERRORS:'); pageErrors.forEach(e => console.log(' -', e)) }
process.exit(ok === results.length ? 0 : 1)
