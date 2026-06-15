#!/usr/bin/env node
'use strict';
const fs = require('fs');
const DOC_ID_PATTERNS = [
  /ComposerStoryCreateMutation[^}]{0,200}?"(?:id|queryID)":\s*"(\d{10,})"/,
  /"(\d{10,})"[^}]{0,200}?ComposerStoryCreateMutation/,
  /name:"ComposerStoryCreateMutation"[^}]{0,100}?id:"(\d{10,})"/,
  /\{id:"(\d{10,})"[^}]*?name:"ComposerStoryCreateMutation"/,
  /params:\{id:"(\d{10,})"[^}]*name:"ComposerStoryCreateMutation"/,
  /__d\("ComposerStoryCreateMutation[^"]*"[^)]*?(\d{10,})/,
  /e\.exports="(\d{10,})"[^]{0,800}?ComposerStoryCreateMutation/,
  /ComposerStoryCreateMutation[^]{0,800}?e\.exports="(\d{10,})"/,
];
function findDocId(text) {
  for (const p of DOC_ID_PATTERNS) { const m = text.match(p); if (m) return m[1]; }
  if (!text.includes('ComposerStoryCreateMutation')) return null;
  const re = /ComposerStoryCreateMutation/g; let occ;
  while ((occ = re.exec(text)) !== null) {
    const w = text.substring(Math.max(0, occ.index - 600), occ.index + 600);
    const ids = [...w.matchAll(/"(\d{14,20})"/g)];
    if (ids.length > 0) return ids[0][1];
  }
  return null;
}
function out(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }
async function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  const { cookie, userId, userAgent } = JSON.parse(input);
  if (!cookie || !userId) { out({ ok: false, error: 'Missing cookie or userId' }); return; }
  let puppeteer;
  try { puppeteer = require('puppeteer-core'); } catch {
    try { puppeteer = require('puppeteer'); } catch {
      out({ ok: false, error: 'puppeteer-core not installed' }); return;
    }
  }
  const chromePaths = [process.env.CHROME_PATH,'/usr/bin/chromium-browser','/usr/bin/chromium','/usr/bin/google-chrome-stable','/usr/bin/google-chrome','/usr/lib64/chromium-browser/chromium-browser'].filter(Boolean);
  let execPath = '';
  for (const p of chromePaths) { if (fs.existsSync(p)) { execPath = p; break; } }
  if (!execPath) { out({ ok: false, error: 'Chromium not found' }); return; }
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: execPath, headless: 'new',
      args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-extensions','--single-process'],
      timeout: 30000,
    });
    const page = await browser.newPage();
    const ua = userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    await page.setUserAgent(ua);
    await page.setViewport({ width: 1920, height: 1080 });
    const cookieObjs = cookie.split(';').map(s => s.trim()).filter(Boolean).map(pair => {
      const eq = pair.indexOf('=');
      return { name: pair.substring(0, eq), value: pair.substring(eq + 1), domain: '.facebook.com', path: '/' };
    });
    await page.setCookie(...cookieObjs);
    let foundDocId = null;
    page.on('response', async (resp) => {
      if (foundDocId) return;
      const url = resp.url();
      if (!url.includes('.js') && !(resp.headers()['content-type'] || '').includes('javascript')) return;
      try {
        const text = await resp.text();
        const id = findDocId(text);
        if (id) { foundDocId = id; process.stderr.write('[discover] Found doc_id in JS: ' + id + '\n'); }
      } catch {}
    });
    const profileUrl = 'https://www.facebook.com/profile.php?id=' + userId;
    process.stderr.write('[discover] Navigating to ' + profileUrl + '\n');
    await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 45000 });
    const currentUrl = page.url();
    if (currentUrl.includes('/login') || currentUrl.includes('checkpoint')) {
      out({ ok: false, error: 'Session expired or checkpoint', session_expired: true }); return;
    }
    if (foundDocId) { out({ ok: true, doc_id: foundDocId, source: 'page-load-js' }); return; }
    const inlineId = await page.evaluate(() => {
      const patterns = [
        /ComposerStoryCreateMutation[\s\S]{0,200}?"(?:id|queryID)":\s*"(\d{10,})"/,
        /"(\d{10,})"[\s\S]{0,200}?ComposerStoryCreateMutation/,
        /name:"ComposerStoryCreateMutation"[\s\S]{0,100}?id:"(\d{10,})"/,
      ];
      for (const script of document.querySelectorAll('script')) {
        const t = script.textContent || '';
        if (!t.includes('ComposerStoryCreateMutation')) continue;
        for (const p of patterns) { const m = t.match(p); if (m) return m[1]; }
        const idx = t.indexOf('ComposerStoryCreateMutation');
        const nearby = t.substring(Math.max(0, idx - 600), idx + 600);
        const ids = [...nearby.matchAll(/"(\d{14,20})"/g)];
        if (ids.length > 0) return ids[0][1];
      }
      return null;
    });
    if (inlineId) { out({ ok: true, doc_id: inlineId, source: 'inline-script' }); return; }
    process.stderr.write('[discover] Clicking composer...\n');
    let clicked = false;
    try {
      const btns = await page.$$('div[role="button"]');
      for (const btn of btns) {
        const txt = await btn.evaluate(e => (e.textContent || '').trim().toLowerCase());
        if (txt.includes('on your mind') || txt.includes('nghĩ gì') || txt.includes('bạn đang')) {
          await btn.click(); clicked = true;
          process.stderr.write('[discover] Clicked: "' + txt.substring(0, 40) + '"\n'); break;
        }
      }
    } catch {}
    if (!clicked) {
      try {
        const spans = await page.$$('span');
        for (const span of spans) {
          const txt = await span.evaluate(e => (e.textContent || '').trim().toLowerCase());
          if (txt.includes('on your mind') || txt.includes('nghĩ gì')) {
            await span.click(); clicked = true;
            process.stderr.write('[discover] Clicked span: "' + txt.substring(0, 40) + '"\n'); break;
          }
        }
      } catch {}
    }
    if (clicked) { await new Promise(r => setTimeout(r, 6000)); }
    if (foundDocId) { out({ ok: true, doc_id: foundDocId, source: 'composer-lazy-load' }); return; }
    const moduleId = await page.evaluate(() => {
      try {
        if (typeof __r === 'function') {
          const modules = Object.keys(window.__modules || {});
          for (const key of modules) {
            if (key.includes('ComposerStoryCreateMutation')) {
              try {
                const mod = __r(key);
                if (mod && typeof mod === 'object') return mod.id || mod.default?.id || mod.params?.id || null;
                if (typeof mod === 'string' && /^\d{10,}$/.test(mod)) return mod;
              } catch {}
            }
          }
        }
      } catch {}
      return null;
    });
    if (moduleId) { out({ ok: true, doc_id: moduleId, source: 'fb-module-system' }); return; }
    out({ ok: false, error: 'Could not find ComposerStoryCreateMutation doc_id' });
  } catch (err) {
    out({ ok: false, error: err.message || String(err) });
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}
main().catch(err => { out({ ok: false, error: err.message || String(err) }); });
