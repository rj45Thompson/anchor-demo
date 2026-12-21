#!/usr/bin/env node
/**
 * Fill and optionally submit a Greenhouse job application.
 *
 *   node tools/apply_greenhouse.js <url> --resume cv.pdf
 *   node tools/apply_greenhouse.js <url> --resume cv.pdf --submit
 *
 * Greenhouse application forms carry no captcha and no bot wall, so there is
 * nothing here to defeat: the form is simply a form. What they do carry is
 * per-company custom questions, and those are the hazard, because answering one
 * wrongly puts a false statement on a real application.
 *
 * So this never guesses. It fills the standard fields from a profile, answers a
 * custom question only where a rule in the answers file matches that question's
 * own text, and counts the required fields it could not fill. With any gap it
 * refuses to submit and prints what was missing. --submit presses the button
 * only when the gap count is zero. If a human verification check is present it
 * stops and says so rather than working around it.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const a = { url: null, answers: 'applications/answers.json', resume: '', submit: false, timeout: 60 };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--submit') a.submit = true;
    else if (t === '--answers') a.answers = argv[++i];
    else if (t === '--resume') a.resume = argv[++i];
    else if (t === '--timeout') a.timeout = parseInt(argv[++i], 10);
    else if (!t.startsWith('--') && !a.url) a.url = t;
  }
  return a;
}

const matchRule = (label, rules) => rules.find(r => new RegExp(r.match, 'i').test(label));

(async () => {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) { console.error('usage: node tools/apply_greenhouse.js <url> [--resume f.pdf] [--submit]'); process.exit(1); }
  if (!fs.existsSync(args.answers)) { console.error(`answers file not found: ${args.answers}`); process.exit(1); }
  if (args.resume && !fs.existsSync(args.resume)) { console.error(`resume not found: ${args.resume}`); process.exit(1); }

  const answers = JSON.parse(fs.readFileSync(args.answers, 'utf8'));
  const profile = answers.profile || {};
  const rules = answers.rules || [];
  const shotdir = process.env.APPLY_SHOTS || '/tmp/claude-0/s/816474961491/scratchpad';

  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const browser = await chromium.launch({ args: ['--no-sandbox'], proxy });
  const page = await browser.newPage({ viewport: { width: 1366, height: 1400 } });

  const resp = await page.goto(args.url, { waitUntil: 'domcontentloaded', timeout: args.timeout * 1000 });
  console.log(`HTTP ${resp && resp.status()}  ${page.url()}`);
  await page.waitForTimeout(5000);

  if (await page.$('.g-recaptcha,[data-sitekey],iframe[src*="recaptcha"],iframe[src*="hcaptcha"],.h-captcha,iframe[src*="turnstile"]')) {
    console.error('STOP: this form carries a human verification check. Not attempting it; this one needs a person.');
    await browser.close(); process.exit(3);
  }

  const filled = [], gaps = [], skipped = [];

  for (const [name, key] of [['first_name', 'first_name'], ['last_name', 'last_name'], ['email', 'email'], ['phone', 'phone']]) {
    if (!profile[key]) continue;
    const el = await page.$(`input[name="${name}"]`);
    if (el) { await el.fill(String(profile[key])); filled.push(`${name}=${profile[key]}`); }
  }

  if (args.resume) {
    const fi = await page.$('input[type=file][name="resume"]') || await page.$('input[type=file]');
    if (fi) { await fi.setInputFiles(args.resume); filled.push(`resume=${path.basename(args.resume)}`); await page.waitForTimeout(3000); }
    else gaps.push('resume: no file input found');
  } else gaps.push('resume: none given');

  const controls = await page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const labelOf = el => {
      if (el.labels && el.labels[0]) return el.labels[0].innerText;
      const w = el.closest('div,fieldset,label');
      return w ? w.innerText.slice(0, 200) : (el.getAttribute('aria-label') || '');
    };
    return [...document.querySelectorAll('input,select,textarea')]
      .filter(el => el.type !== 'hidden' && el.type !== 'file' && vis(el))
      .map(el => ({
        tag: el.tagName.toLowerCase(), type: el.type || '', name: el.name || el.id || '',
        required: !!el.required || (labelOf(el) || '').includes('*'),
        label: (labelOf(el) || '').replace(/\s+/g, ' ').trim().slice(0, 160),
        value: el.value || '',
        options: el.tagName === 'SELECT' ? [...el.options].map(o => o.text.trim()) : [],
      }));
  });

  for (const c of controls) {
    if (['first_name', 'last_name', 'email', 'phone'].includes(c.name)) continue;
    if (c.value) continue;
    const rule = matchRule(c.label || c.name, rules);
    if (!rule) {
      const line = `${c.required ? 'REQUIRED' : 'optional'} [${c.name}] ${c.label.slice(0, 110)}` +
        (c.options.length ? `  options=${JSON.stringify(c.options.slice(0, 8))}` : '');
      (c.required ? gaps : skipped).push(line);
      continue;
    }
    const want = String(rule.value);
    try {
      if (c.tag === 'select') {
        const pick = c.options.find(o => o.trim().toLowerCase() === want.toLowerCase())
          || c.options.find(o => o.trim().toLowerCase().includes(want.toLowerCase()));
        if (!pick) { gaps.push(`REQUIRED [${c.name}] no option matches "${want}" in ${JSON.stringify(c.options.slice(0, 8))}`); continue; }
        await page.selectOption(`select[name="${c.name}"]`, { label: pick });
        filled.push(`${c.name}=${pick}  (rule: ${rule.match})`);
      } else if (c.name) {
        await page.fill(`[name="${c.name}"]`, want);
        filled.push(`${c.name}=${want.slice(0, 60)}  (rule: ${rule.match})`);
      } else {
        skipped.push(`unnamed control: ${c.label.slice(0, 80)}`);
      }
    } catch (e) {
      gaps.push(`REQUIRED [${c.name}] could not fill: ${String(e.message).slice(0, 90)}`);
    }
  }

  const stamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z';
  const shot = path.join(shotdir, `apply-${stamp}.png`);
  await page.screenshot({ path: shot, fullPage: true });

  console.log(`\nfilled ${filled.length}:`);
  filled.forEach(f => console.log(`  + ${f}`));
  if (skipped.length) { console.log(`\nleft blank, not required (${skipped.length}):`); skipped.slice(0, 15).forEach(s => console.log(`  . ${s}`)); }
  if (gaps.length) { console.log(`\nGAPS (${gaps.length}) - will not submit:`); gaps.forEach(g => console.log(`  ! ${g}`)); }
  console.log(`\nscreenshot: ${shot}`);

  if (!args.submit) { console.log('\ndry run: nothing submitted. Pass --submit to apply.'); await browser.close(); process.exit(0); }
  if (gaps.length) { console.error('\nNOT SUBMITTED: required fields unanswered. Add rules and rerun.'); await browser.close(); process.exit(2); }

  const btn = await page.$('button:has-text("Submit application")') || await page.$('button[type=submit]') || await page.$('input[type=submit]');
  if (!btn) { console.error('NOT SUBMITTED: no submit button found.'); await browser.close(); process.exit(4); }
  await btn.click();
  await page.waitForTimeout(9000);
  const body = (await page.innerText('body')).slice(0, 400).replace(/\n/g, ' ');
  const after = path.join(shotdir, `apply-${stamp}-after.png`);
  await page.screenshot({ path: after, fullPage: true });
  const ok = /thank you|received|submitted|application has been/i.test(body);
  console.log(`\nafter submit: ${page.url()}\n${body}\nscreenshot: ${after}`);
  console.log(ok ? 'SUBMITTED' : 'UNCONFIRMED - read the screenshot before retrying');
  await browser.close();
  process.exit(ok ? 0 : 5);
})();
