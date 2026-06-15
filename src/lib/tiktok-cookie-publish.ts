/**
 * TikTok cookie-based video publishing via Playwright (Python) on VPS
 *
 * Uses headed Playwright + Xvfb to upload videos through TikTok Studio.
 * Shells out to Python because Playwright+Python is proven to work
 * (headless Puppeteer fails on cover extraction due to SharedArrayBuffer/WASM).
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';

type TikTokCookiePublishParams = {
  caption: string;
  videoUrl: string;
  cookies?: string;
  sessionId?: string;
};

type TikTokCookiePublishResult = {
  ok: boolean;
  error?: string;
  videoId?: string;
  url?: string;
  details?: any;
};

async function downloadVideo(videoUrl: string): Promise<string> {
  const tmpFile = `/tmp/tiktok-upload-${Date.now()}.mp4`;
  const response = await fetch(videoUrl);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(tmpFile, buffer);
  return tmpFile;
}

function generatePythonScript(videoPath: string, captionFile: string, cookieFile: string): string {
  return `
import json, time, re, sys
from playwright.sync_api import sync_playwright

COOKIES = json.loads(open('${cookieFile}').read())
CAPTION = open('${captionFile}', 'r').read().strip()

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=False,
        args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--enable-features=SharedArrayBuffer'],
    )
    context = browser.new_context(
        user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
        viewport={'width': 1280, 'height': 900},
    )
    context.add_cookies(COOKIES)
    page = context.new_page()

    video_id = [None]
    def on_response(response):
        try:
            if 'tiktokcdn' in response.url and 'upload' in response.url and response.request.method == 'POST':
                m = re.search(r'"vid":"([^"]+)"', response.text())
                if m: video_id[0] = m.group(1)
        except: pass
    page.on('response', on_response)

    page.goto('https://www.tiktok.com/tiktokstudio/upload', wait_until='domcontentloaded', timeout=60000)
    time.sleep(5)

    if 'login' in page.url:
        print('ERROR:SESSION_EXPIRED')
        browser.close()
        sys.exit(1)

    file_input = page.locator('input[type="file"]')
    file_input.set_input_files('${videoPath}')

    page.wait_for_function('() => document.body?.innerText?.includes("Uploaded")', timeout=90000)
    page.wait_for_function(
        '() => { const btn = Array.from(document.querySelectorAll("button")).find(b => b.textContent?.trim() === "Post"); return btn && !btn.disabled; }',
        timeout=120000,
    )

    # Set caption - pass via evaluate argument to avoid escaping issues
    page.evaluate("""(captionText) => {
        const ed = document.querySelector('[contenteditable="true"]');
        if (ed) {
            ed.focus();
            document.execCommand('selectAll', false);
            document.execCommand('delete', false);
            document.execCommand('insertText', false, captionText);
            ed.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }""", CAPTION)
    time.sleep(1)

    # Wait for cover
    for i in range(30):
        time.sleep(3)
        state = page.evaluate("() => { const b = document.body?.innerText || ''; const c = b.indexOf('Cover'); return b.slice(c, c+40); }")
        if 'Loading' not in state and 'Processing' not in state:
            break
    time.sleep(3)

    # Remove joyride overlay
    page.evaluate("""() => {
        const el = document.querySelector('#react-joyride-portal');
        if (el) el.remove();
        document.querySelectorAll('[data-test-id="overlay"]').forEach(e => e.remove());
    }""")
    time.sleep(0.5)

    # Click Post via JS (bypass overlay)
    page.evaluate("""() => {
        const btn = document.querySelector('[data-e2e="post_video_button"]');
        if (btn) btn.click();
        else {
            const btns = Array.from(document.querySelectorAll('button'));
            const post = btns.find(b => b.textContent?.trim() === 'Post' && !b.disabled);
            if (post) post.click();
        }
    }""")
    time.sleep(3)

    # Click Post now in dialog
    page.evaluate("""() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const pn = btns.find(b => b.textContent?.trim() === 'Post now');
        if (pn) pn.click();
    }""")
    time.sleep(5)

    # Wait for navigation to content page
    for i in range(20):
        time.sleep(3)
        if page.url != 'https://www.tiktok.com/tiktokstudio/upload':
            print(f'OK:PUBLISHED:{video_id[0] or "unknown"}')
            break
        body = page.evaluate("() => document.body?.innerText || ''")
        if 'successfully' in body or 'posted' in body or 'Your video' in body:
            print(f'OK:PUBLISHED:{video_id[0] or "unknown"}')
            break
    else:
        print(f'ERROR:TIMEOUT:{video_id[0] or "unknown"}')

    browser.close()
`;
}

export async function publishToTikTokViaCookies(params: TikTokCookiePublishParams): Promise<TikTokCookiePublishResult> {
  const { caption, videoUrl, cookies: rawCookies, sessionId } = params;

  const cookieFile = '/var/www/ai-content-app/tiktok_cookies.json';
  if (!fs.existsSync(cookieFile)) {
    return { ok: false, error: 'TikTok cookie file not found at ' + cookieFile };
  }

  let videoPath: string | null = null;

  try {
    console.log('[tiktok-cookie] Downloading video...');
    videoPath = await downloadVideo(videoUrl);
    const fileSize = fs.statSync(videoPath).size;
    console.log(`[tiktok-cookie] Video downloaded: ${(fileSize / 1024 / 1024).toFixed(1)}MB`);

    const captionPath = `/tmp/tiktok-caption-${Date.now()}.txt`;
    fs.writeFileSync(captionPath, caption);
    const scriptContent = generatePythonScript(videoPath, captionPath, cookieFile);
    const scriptPath = `/tmp/tiktok-pw-${Date.now()}.py`;
    fs.writeFileSync(scriptPath, scriptContent);

    console.log('[tiktok-cookie] Running Playwright upload...');
    const output = execSync(
      `xvfb-run --auto-servernum --server-args="-screen 0 1920x1080x24" python3.9 ${scriptPath} 2>&1`,
      { timeout: 300000, encoding: 'utf-8' }
    );
    console.log(`[tiktok-cookie] Output: ${output.trim()}`);

    try { fs.unlinkSync(scriptPath); } catch {}
    try { fs.unlinkSync(captionPath); } catch {}

    if (output.includes('OK:PUBLISHED')) {
      const vidMatch = output.match(/OK:PUBLISHED:(.+)/);
      const videoId = vidMatch?.[1] || undefined;
      return {
        ok: true,
        videoId: videoId !== 'unknown' ? videoId : undefined,
        details: { method: 'playwright_cookie' },
      };
    }

    if (output.includes('ERROR:SESSION_EXPIRED')) {
      return { ok: false, error: 'TikTok session expired - cookies need refresh' };
    }

    if (output.includes('ERROR:TIMEOUT')) {
      const vidMatch = output.match(/ERROR:TIMEOUT:(.+)/);
      return {
        ok: false,
        error: 'Publish timed out - Post button clicked but no confirmation',
        videoId: vidMatch?.[1] !== 'unknown' ? vidMatch?.[1] : undefined,
      };
    }

    return { ok: false, error: `Unknown result: ${output.slice(-200)}` };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { ok: false, error: msg.slice(0, 500) };
  } finally {
    if (videoPath && fs.existsSync(videoPath)) {
      try { fs.unlinkSync(videoPath); } catch {}
    }
  }
}
