#!/usr/bin/env node
'use strict';
const fs = require('fs');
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
    await page.setUserAgent(userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1920, height: 1080 });
    await page.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); });

    // Set cookies with PROPER flags for Facebook HTTPS
    const SECURE_COOKIES = ['c_user', 'xs', 'fr', 'datr', 'sb'];
    const cookieObjs = cookie.split(';').map(s => s.trim()).filter(Boolean).map(pair => {
      const eq = pair.indexOf('=');
      const name = pair.substring(0, eq).trim();
      const value = pair.substring(eq + 1).trim();
      const isSecure = SECURE_COOKIES.includes(name);
      return { 
        name, value, 
        domain: '.facebook.com', 
        path: '/',
        secure: true,
        httpOnly: isSecure,
        sameSite: 'None'
      };
    });
    await page.setCookie(...cookieObjs);
    
    // Verify cookies were set
    const setCookies = await page.cookies('https://www.facebook.com');
    console.error('Cookies set: ' + setCookies.length + ' (c_user=' + (setCookies.find(c=>c.name==='c_user')?.value||'MISSING') + ')');

    const profileUrl = 'https://www.facebook.com/profile.php?id=' + fb_user_id;
    console.error('Navigating to ' + profileUrl);
    await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise(r => setTimeout(r, 5000));
    
    const url = page.url();
    const title = await page.title();
    
    const info = await page.evaluate(() => {
      const tb = document.querySelectorAll('[role="textbox"]');
      const spans = Array.from(document.querySelectorAll('span')).filter(s => {
        const t = (s.textContent||'').toLowerCase();
        return t.includes('nghĩ gì') || t.includes('on your mind');
      });
      let dtsg = '', lsdVal = '';
      try { dtsg = require('DTSGInitData').token || ''; } catch(e) {}
      try { lsdVal = require('LSD').token || ''; } catch(e) {}
      const loggedIn = !document.body.innerText.startsWith('Log in');
      
      return {
        loggedIn,
        textboxCount: tb.length,
        composerSpans: spans.length,
        labels: Array.from(tb).map(t => t.getAttribute('aria-label')||'').slice(0,5),
        fb_dtsg: dtsg ? dtsg.substring(0,40)+'...' : 'NO',
        lsd: lsdVal ? lsdVal.substring(0,20)+'...' : 'NO',
        bodyStart: document.body.innerText.substring(0,200),
      };
    });
    
    console.log(JSON.stringify({ ok:true, url, title, info }));
  } catch(err) {
    console.log(JSON.stringify({ ok:false, error: err.message }));
  } finally {
    if (browser) await browser.close().catch(()=>{});
  }
}
main().catch(e => console.log(JSON.stringify({ok:false,error:e.message})));
