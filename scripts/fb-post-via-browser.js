#!/usr/bin/env node
'use strict';
const fs = require('fs');
const TEMPLATE_FILE = '/tmp/fb-composer-template.json';

function out(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }

async function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  const { cookie, fb_user_id, message, userAgent } = JSON.parse(input);
  if (!cookie || !message) { out({ ok: false, error: 'Missing cookie or message' }); return; }

  let puppeteer;
  try { puppeteer = require('puppeteer-core'); } catch {
    try { puppeteer = require('puppeteer'); } catch {
      out({ ok: false, error: 'puppeteer not installed' }); return;
    }
  }
  const chromePaths = [process.env.CHROME_PATH,'/usr/bin/chromium-browser','/usr/bin/chromium','/usr/lib64/chromium-browser/chromium-browser','/usr/bin/google-chrome-stable'].filter(Boolean);
  let execPath = '';
  for (const p of chromePaths) { if (fs.existsSync(p)) { execPath = p; break; } }
  if (!execPath) { out({ ok: false, error: 'Chromium not found' }); return; }

  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: execPath, headless: 'new',
      args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=1920,1080'],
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

    // Track ComposerStoryCreateMutation request and response
    let capturedDocId = null;
    let capturedVariables = null;
    let postResponse = null;

    page.on('request', req => {
      if (req.method() !== 'POST') return;
      if (!req.url().includes('/api/graphql/')) return;
      const postData = req.postData() || '';
      if (!postData.includes('ComposerStoryCreateMutation')) return;
      process.stderr.write('[browser-post] Captured ComposerStoryCreateMutation request\n');
      try {
        const params = new URLSearchParams(postData);
        capturedDocId = params.get('doc_id');
        const varsStr = params.get('variables');
        if (varsStr) capturedVariables = varsStr;
        process.stderr.write('[browser-post] doc_id=' + capturedDocId + '\n');
      } catch {}
    });

    page.on('response', async resp => {
      if (!resp.url().includes('/api/graphql/')) return;
      const req = resp.request();
      const postData = req.postData() || '';
      if (!postData.includes('ComposerStoryCreateMutation')) return;
      try {
        const text = await resp.text();
        const clean = text.replace(/^for\s*\(;;\)\s*;?\s*/, '');
        postResponse = clean;
        process.stderr.write('[browser-post] Got response: ' + clean.substring(0, 200) + '\n');
      } catch {}
    });

    // Navigate to profile
    const profileUrl = 'https://www.facebook.com/profile.php?id=' + fb_user_id;
    process.stderr.write('[browser-post] Navigating to ' + profileUrl + '\n');
    await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 45000 });

    if (page.url().includes('/login') || page.url().includes('checkpoint')) {
      out({ ok: false, error: 'Session expired or checkpoint', session_expired: true });
      return;
    }

    // Step 1: Click the composer ("What's on your mind?" / "Bạn đang nghĩ gì?")
    process.stderr.write('[browser-post] Looking for composer...\n');
    let composerClicked = false;

    // Try aria-label first
    const ariaSelectors = [
      '[aria-label="What\'s on your mind?"]',
      '[aria-label="Bạn đang nghĩ gì?"]',
      '[aria-label="What\'s on your mind, "]',
    ];
    for (const sel of ariaSelectors) {
      try {
        const el = await page.$(sel);
        if (el) { await el.click(); composerClicked = true; process.stderr.write('[browser-post] Clicked via aria: ' + sel + '\n'); break; }
      } catch {}
    }

    // Try by text content
    if (!composerClicked) {
      const allClickable = await page.$$('div[role="button"], span, div[tabindex="0"]');
      for (const el of allClickable) {
        const txt = await el.evaluate(e => (e.textContent || '').trim().toLowerCase()).catch(() => '');
        if (txt.includes('on your mind') || txt.includes('nghĩ gì') || txt.includes('bạn đang nghĩ')) {
          await el.click();
          composerClicked = true;
          process.stderr.write('[browser-post] Clicked by text: "' + txt.substring(0, 50) + '"\n');
          break;
        }
      }
    }

    if (!composerClicked) {
      // Try contenteditable directly
      const editables = await page.$$('[contenteditable="true"][role="textbox"]');
      if (editables.length > 0) {
        await editables[0].click();
        composerClicked = true;
        process.stderr.write('[browser-post] Clicked contenteditable directly\n');
      }
    }

    if (!composerClicked) {
      out({ ok: false, error: 'Could not find composer on profile page' });
      return;
    }

    // Wait for composer modal to open
    await new Promise(r => setTimeout(r, 3000));

    // Step 2: Type the message in the contenteditable area
    process.stderr.write('[browser-post] Typing message...\n');
    let typed = false;

    // Find the active contenteditable textbox (composer modal)
    const textboxes = await page.$$('[contenteditable="true"][role="textbox"]');
    for (const tb of textboxes) {
      const isVisible = await tb.evaluate(e => {
        const rect = e.getBoundingClientRect();
        return rect.width > 50 && rect.height > 20;
      }).catch(() => false);
      if (isVisible) {
        await tb.click();
        await new Promise(r => setTimeout(r, 500));
        await page.keyboard.type(message, { delay: 30 });
        typed = true;
        process.stderr.write('[browser-post] Typed message in textbox\n');
        break;
      }
    }

    if (!typed) {
      // Fallback: just type wherever focus is
      await page.keyboard.type(message, { delay: 30 });
      typed = true;
      process.stderr.write('[browser-post] Typed message (fallback)\n');
    }

    await new Promise(r => setTimeout(r, 2000));

    // Step 3: Click the Post button ("Post" / "Đăng")
    process.stderr.write('[browser-post] Looking for Post button...\n');
    let posted = false;

    // Find Post/Đăng button - it's usually the submit button in the composer form
    const buttons = await page.$$('div[role="button"], button');
    for (const btn of buttons) {
      const txt = await btn.evaluate(e => (e.textContent || '').trim().toLowerCase()).catch(() => '');
      const ariaLabel = await btn.evaluate(e => (e.getAttribute('aria-label') || '').trim().toLowerCase()).catch(() => '');
      if (txt === 'post' || txt === 'đăng' || ariaLabel === 'post' || ariaLabel === 'đăng') {
        // Check if button is enabled/visible
        const isEnabled = await btn.evaluate(e => {
          const rect = e.getBoundingClientRect();
          const disabled = e.getAttribute('aria-disabled');
          return rect.width > 0 && disabled !== 'true';
        }).catch(() => false);
        if (isEnabled) {
          await btn.click();
          posted = true;
          process.stderr.write('[browser-post] Clicked Post button: "' + txt + '"\n');
          break;
        }
      }
    }

    if (!posted) {
      // Try form submit via keyboard
      await page.keyboard.down('Control');
      await page.keyboard.press('Enter');
      await page.keyboard.up('Control');
      posted = true;
      process.stderr.write('[browser-post] Sent Ctrl+Enter as fallback\n');
    }

    // Step 4: Wait for the post to go through
    process.stderr.write('[browser-post] Waiting for post to complete...\n');
    await new Promise(r => setTimeout(r, 8000));

    // Save captured template for future use
    if (capturedDocId && capturedVariables) {
      try {
        fs.writeFileSync(TEMPLATE_FILE, JSON.stringify({
          doc_id: capturedDocId,
          variables_template: capturedVariables,
          captured_at: Date.now(),
        }));
        // Also update the doc_id cache
        fs.writeFileSync('/tmp/fb-composer-doc-id.json', JSON.stringify({
          doc_id: capturedDocId, ts: Date.now(), source: 'browser-capture',
        }));
        process.stderr.write('[browser-post] Saved template: doc_id=' + capturedDocId + '\n');
      } catch {}
    }

    // Check if post was successful
    if (postResponse) {
      try {
        const lines = postResponse.split('\n').filter(l => l.trim());
        for (const line of lines) {
          try {
            const json = JSON.parse(line);
            if (json.errors && json.errors.length > 0) {
              const errMsg = json.errors.map(e => e.message || JSON.stringify(e)).join('; ');
              out({ ok: false, error: errMsg, raw: json.errors });
              return;
            }
            const sc = json.data?.story_create || json.data?.composerStoryCreate;
            if (sc) {
              const story = sc.story || sc.post;
              const postId = story?.id || story?.legacy_story_hideable_id || '';
              const postUrl = story?.url || story?.permalink || '';
              out({
                ok: true, id: postId, post_id: postId,
                published_url: postUrl || 'https://www.facebook.com/' + fb_user_id,
                doc_id_captured: capturedDocId,
              });
              return;
            }
          } catch {}
        }
      } catch {}
    }

    // If we captured a request but no clear response, assume success
    if (capturedDocId) {
      out({
        ok: true, id: '', post_id: '',
        published_url: 'https://www.facebook.com/' + fb_user_id,
        doc_id_captured: capturedDocId,
        note: 'Posted via browser, response parsing unclear',
      });
      return;
    }

    out({ ok: false, error: 'Could not confirm post was published' });

  } catch (err) {
    out({ ok: false, error: err.message || String(err) });
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

main().catch(err => { out({ ok: false, error: err.message || String(err) }); });
