import { chromium } from 'playwright'

const WEB = 'http://localhost:3000'
const API = 'http://localhost:4000'
const results = []
const pass = (n, d = '') => { results.push({ n, ok: true, d }); console.log(`PASS  ${n}  ${d}`) }
const fail = (n, d = '') => { results.push({ n, ok: false, d }); console.log(`FAIL  ${n}  ${d}`) }

const browser = await chromium.launch()
// JST so #1 (timezone date bug) is exercised the way the user story describes
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Tokyo' })
const page = await ctx.newPage()

// ---------- #1 date shows correct JST day ----------
try {
  await page.goto(WEB, { waitUntil: 'networkidle' })
  await page.screenshot({ path: 'shots/fixed-01-list.png', fullPage: true })
  // Early Morning Standup is stored 2026-04-15T22:30:00Z = 2026-04-16 07:30 JST
  const row = page.locator('a', { hasText: 'Early Morning Standup' })
  const txt = await row.innerText()
  if (txt.includes('2026-04-16')) pass('#1 date JST-correct', 'list shows 2026-04-16 (not UTC 04-15)')
  else fail('#1 date JST-correct', `row text: ${txt.replace(/\n/g, ' ')}`)
} catch (e) { fail('#1 date JST-correct', e.message) }

// ---------- #4 body search ----------
try {
  await page.goto(WEB, { waitUntil: 'networkidle' })
  await page.fill('input[type=search]', 'Datadog') // appears only in a body, not any title
  await page.waitForTimeout(500)
  const links = await page.$$eval('a[href^="/meetings/"]:not([href="/meetings/new"])', as => as.map(a => a.innerText.split('\n')[0]))
  if (links.length === 1 && links[0].includes('Vendor Evaluation')) pass('#4 body search', `"Datadog" -> ${links[0]}`)
  else fail('#4 body search', `got ${links.length}: ${links.join(' | ')}`)
  await page.screenshot({ path: 'shots/fixed-04-search.png', fullPage: true })
} catch (e) { fail('#4 body search', e.message) }

// ---------- #3 tags: pills on list + sidebar filter ----------
try {
  await page.goto(WEB, { waitUntil: 'networkidle' })
  const pills = await page.$$eval('span.rounded-full', els => els.map(e => e.innerText))
  if (pills.length > 0) pass('#3 tag pills on list', `${pills.length} pills, e.g. ${[...new Set(pills)].slice(0,3).join(', ')}`)
  else fail('#3 tag pills on list', 'no pills found')
  // click sidebar tag "acme-corp"
  await page.click('aside button:has-text("acme-corp")')
  await page.waitForTimeout(500)
  const filtered = await page.$$eval('a[href^="/meetings/"]:not([href="/meetings/new"])', as => as.map(a => a.innerText.split('\n')[0]))
  if (filtered.length === 2) pass('#3 tag filter', `acme-corp -> ${filtered.length} notes`)
  else fail('#3 tag filter', `expected 2, got ${filtered.length}: ${filtered.join(' | ')}`)
  await page.screenshot({ path: 'shots/fixed-03-tagfilter.png', fullPage: true })
} catch (e) { fail('#3 tags', e.message) }

// ---------- #6 long title does not break layout ----------
try {
  await page.goto(WEB, { waitUntil: 'networkidle' })
  const longRow = page.locator('a', { hasText: 'Detailed Quarterly Business Review' })
  const titleSpan = longRow.locator('span.font-medium').first()
  const dateSpan = longRow.locator('span.text-gray-500').first()
  const clipped = await titleSpan.evaluate(el => el.scrollWidth > el.clientWidth + 1) // truncated
  const dateBox = await dateSpan.boundingBox()
  const rowBox = await longRow.boundingBox()
  // date stays a single short line on the right (height ~ one line ≈ <30px) and within row
  const oneLine = dateBox.height < 30
  if (clipped && oneLine) pass('#6 long title layout', `title truncated, date one-line (h=${Math.round(dateBox.height)}px)`)
  else fail('#6 long title layout', `clipped=${clipped} dateH=${Math.round(dateBox.height)}`)
  await page.screenshot({ path: 'shots/fixed-06-longtitle.png', fullPage: true })
} catch (e) { fail('#6 long title layout', e.message) }

// ---------- #5 export markdown ----------
try {
  const all = await (await fetch(`${API}/api/meetings`)).json()
  const m = all.find(x => x.title.includes('Vendor Evaluation'))
  await page.goto(`${WEB}/meetings/${m.id}`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: 'shots/fixed-05-detail.png', fullPage: true })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('button:has-text("Export MD")'),
  ])
  const fname = download.suggestedFilename()
  const stream = await download.createReadStream()
  let content = ''
  for await (const chunk of stream) content += chunk
  const okName = fname.endsWith('.md') && fname.includes('Vendor Evaluation')
  const okBody = content.includes('# Vendor Evaluation') && content.includes('Datadog') && content.includes('---')
  if (okName && okBody) pass('#5 markdown export', `file ${fname}, ${content.length} bytes`)
  else fail('#5 markdown export', `name=${fname} bodyOk=${okBody}`)
} catch (e) { fail('#5 markdown export', e.message) }

// ---------- #2 delete confirmation (full flow on a throwaway note) ----------
try {
  // create throwaway
  const created = await (await fetch(`${API}/api/meetings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'ZZZ Throwaway Delete Test', body: 'tmp', meetingDate: new Date('2025-01-01T03:00:00Z').toISOString(), tags: [] }),
  })).json()
  await page.goto(`${WEB}/meetings/${created.id}`, { waitUntil: 'networkidle' })
  // click Delete -> should NOT delete, should show confirm panel
  await page.click('button:has-text("Delete")')
  await page.waitForTimeout(200)
  const hasConfirm = await page.locator('button:has-text("Confirm Delete")').count()
  const stillExists1 = (await fetch(`${API}/api/meetings/${created.id}`)).status === 200
  await page.screenshot({ path: 'shots/fixed-02-confirm.png', fullPage: true })
  if (hasConfirm === 1 && stillExists1) pass('#2 delete asks confirmation', 'confirm panel shown, note NOT yet deleted')
  else fail('#2 delete asks confirmation', `confirmBtn=${hasConfirm} stillExists=${stillExists1}`)
  // Cancel -> back to normal, still exists
  await page.click('button:has-text("Cancel")')
  await page.waitForTimeout(200)
  const backToDelete = await page.locator('button:has-text("Delete")').count()
  // Now actually confirm delete
  await page.click('button:has-text("Delete")')
  await page.waitForTimeout(150)
  await Promise.all([
    page.waitForURL(WEB + '/'),
    page.click('button:has-text("Confirm Delete")'),
  ])
  const gone = (await fetch(`${API}/api/meetings/${created.id}`)).status === 404
  if (backToDelete >= 1 && gone) pass('#2 confirm then delete', 'cancel restored UI; confirm deleted note (404)')
  else fail('#2 confirm then delete', `cancelRestored=${backToDelete} gone=${gone}`)
} catch (e) { fail('#2 delete confirmation', e.message) }

await browser.close()

console.log('\n================ E2E SUMMARY ================')
const ok = results.filter(r => r.ok).length
results.forEach(r => console.log(`${r.ok ? '✅' : '❌'} ${r.n} — ${r.d}`))
console.log(`\n${ok}/${results.length} checks passed`)
process.exit(ok === results.length ? 0 : 1)
