#!/usr/bin/env node
'use strict';
const puppeteer = require('puppeteer-core');

async function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  const { cookie, fb_user_id, userAgent } = JSON.parse(input);

  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: '/usr/bin/chromium-browser',
      headless: 'new',
      args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=1920,1080','--disable-blink-features=AutomationControlled'],
      timeout: 30000,
    });
    const page = await browser.newPage();
    await page.setUserAgent(userAgent);
    await page.setViewport({ width: 1920, height: 1080 });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      delete navigator.__proto__.webdriver;
    });

    // Step 1: Navigate to facebook.com FIRST to establish origin
    await page.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    // Step 2: Set cookies NOW (after we have the right origin)
    const cookieObjs = cookie.split(';').map(s => s.trim()).filter(Boolean).map(pair => {
      const eq = pair.indexOf('=');
      const name = pair.substring(0, eq).trim();
      const value = pair.substring(eq + 1).trim();
      return { name, value, domain: '.facebook.com', path: '/', secure: true, sameSite: 'None' };
    });
    await page.setCookie(...cookieObjs);
    
    // Step 3: Navigate to profile
    const profileUrl = 'https://www.facebook.com/profile.php?id=' + fb_user_id;
    console.error('Navigating to ' + profileUrl);
    await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise(r => setTimeout(r, 5000));
    
    const info = await page.evaluate(() => {
      const loggedIn = !document.body.innerText.startsWith('Log in');
      const tb = document.querySelectorAll('[role="textbox"]');
      const spans = Array.from(document.querySelectorAll('span')).filter(s => {
        const t = (s.textContent||'').toLowerCase();
        return t.includes('nghĩ gì') || t.includes('on your mind');
      });
      let dtsg = '', lsdVal = '';
      try { dtsg = require('DTSGInitData').token || ''; } catch(e) {}
      try { lsdVal = require('LSD').token || ''; } catch(e) {}
      
      return {
        loggedIn,
        textboxCount: tb.length,
        composerSpans: spans.length,
        labels: Array.from(tb).map(t => t.getAttribute('aria-label')||'').slice(0,5),
        fb_dtsg: dtsg ? dtsg.substring(0,50)+'...' : 'NO',
        lsd: lsdVal ? 'YES' : 'NO',
        bodyStart: document.body.innerText.substring(0,150),
      };
    });
    
    console.log(JSON.stringify({ ok: true, url: page.url(), info }));
  } catch(err) {
    console.log(JSON.stringify({ ok: false, error: err.message }));
  } finally {
    if (browser) await browser.close().catch(()=>{});
  }
}
main().catch(e => console.log(JSON.stringify({ok:false,error:e.message})));
