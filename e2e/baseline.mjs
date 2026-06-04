import { chromium } from 'playwright';

const BASE = 'http://localhost:3000';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

const log = (...a) => console.log(...a);

// 1) List page
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'shots/01-list.png', fullPage: true });
log('LIST title:', await page.title());

// Count list rows (best-effort: links to meeting detail)
const linkHrefs = await page.$$eval('a', as => as.map(a => a.getAttribute('href')).filter(h => h && /\/meetings?\//.test(h)));
log('LIST detail-links:', linkHrefs.length, linkHrefs.slice(0, 5));

// Capture the visible date strings + the long-title row
const bodyText = await page.evaluate(() => document.body.innerText);
log('LIST contains long title?:', bodyText.includes('Detailed Quarterly Business Review'));
// Pull any date-like text
const dates = (bodyText.match(/\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4}|[A-Z][a-z]{2}\s\d{1,2},?\s\d{4}/g) || []);
log('LIST visible dates sample:', [...new Set(dates)].slice(0, 8));

// 2) Open first detail
if (linkHrefs.length) {
  await page.goto(BASE + linkHrefs[0], { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'shots/02-detail.png', fullPage: true });
  const btns = await page.$$eval('button', bs => bs.map(b => (b.innerText || '').trim()).filter(Boolean));
  log('DETAIL buttons:', btns);
}

// 3) New page
await page.goto(BASE + '/new', { waitUntil: 'networkidle' }).catch(() => {});
await page.screenshot({ path: 'shots/03-new.png', fullPage: true });

await browser.close();
log('OK baseline captured');
