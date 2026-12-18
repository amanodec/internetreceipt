"""Disposable browser check of the local favicon endpoint; never query real websites.

Run after a production build. The copied manifest is varied only inside the temporary directory.
"""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import base64
import json
import struct
import os
import shutil
import ssl
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/chrome-mv3'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
ICON = (ROOT / 'public/assets/icon-32.png').read_bytes()

class SyntheticSite(BaseHTTPRequestHandler):
    requests = []
    def log_message(self, *_):
        pass
    def do_GET(self):
        self.requests.append(self.path)
        if self.path in ('/favicon.png', '/favicon.ico'):
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.end_headers()
            self.wfile.write(ICON)
        else:
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(b'<html><head><link rel="icon" type="image/png" sizes="32x32" href="/favicon.png"></head><body>Synthetic icon test</body></html>')

PIXELS = '''async address => {
  const img = new Image();
  const url = new URL(chrome.runtime.getURL('_favicon/'));
  url.searchParams.set('pageUrl', address);
  url.searchParams.set('size', '32');
  img.src = url.href;
  try { await img.decode(); } catch { return null; }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, 32, 32);
  try { return canvas.toDataURL(); } catch { return null; }
}'''
with TemporaryDirectory(prefix='internetreceipt-favicon-') as temp, sync_playwright() as playwright:
    root = Path(temp)
    extension = root / 'extension'
    profile = root / 'profile'
    shutil.copytree(DIST, extension)
    manifest_file = extension / 'manifest.json'
    baseline = json.loads(manifest_file.read_text())
    baseline['version'] = '0.3.0'
    baseline['permissions'] = [p for p in baseline['permissions'] if p != 'favicon']
    granted = {**baseline, 'permissions': [*baseline['permissions'], 'favicon'], 'version': '0.3.1'}
    removed = {**baseline, 'version': '0.3.2'}
    subprocess.run(['openssl', 'req', '-x509', '-nodes', '-newkey', 'rsa:2048', '-keyout', str(root/'key.pem'), '-out', str(root/'cert.pem'), '-days', '1', '-subj', '/CN=example.com'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    server = ThreadingHTTPServer(('127.0.0.1', 0), SyntheticSite)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(root/'cert.pem', root/'key.pem')
    server.socket = context.wrap_socket(server.socket, server_side=True)
    Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_port
    started = False
    try:
        for name, manifest in [('baseline', baseline), ('upgrade', granted), ('remove', removed)]:
            manifest_file.write_text(json.dumps(manifest))
            log = root / f'{name}.json'
            browser = playwright.chromium.launch_persistent_context(
                str(profile), executable_path=BROWSER, headless=True,
                ignore_default_args=['--disable-extensions'],
                args=[f'--disable-extensions-except={extension}', f'--load-extension={extension}', f'--log-net-log={log}',
                      '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-proxy-server', '--no-first-run',
                      '--ignore-certificate-errors', f'--host-resolver-rules=MAP example.com 127.0.0.1:{port}, MAP www.example.org 127.0.0.1:{port}, MAP * ~NOTFOUND, EXCLUDE localhost'])
            try:
                manager = browser.new_page()
                manager.goto('chrome://extensions/')
                item = manager.locator('extensions-item').filter(has_text='InternetReceipt')
                item.wait_for(timeout=10000)
                extension_id = item.get_attribute('id')
                manager.close()
                page = browser.new_page()
                page.goto(f'chrome-extension://{extension_id}/options.html')
                page.wait_for_selector('button', timeout=10000)
                actual = page.evaluate('chrome.management.getSelf().then(x=>x.permissions)')
                warnings = page.evaluate('async manifests=>Promise.all(manifests.map(m=>chrome.management.getPermissionWarningsByManifest(JSON.stringify(m))))', [baseline, granted])
                print(name, 'permissions', actual, 'warnings', warnings, flush=True)
                assert set(actual) == set(manifest['permissions'])
                assert warnings[0] == warnings[1], 'Unexpected added permission warning'
                if name == 'baseline':
                    assert page.evaluate(PIXELS, 'https://example.com/') is None
                    # Seed only the browser's own cache through a normal synthetic page visit.
                    web = browser.new_page()
                    web.goto('https://example.com/', timeout=10000)
                    web.wait_for_selector('body')
                    web.wait_for_timeout(1200)
                    web.close()
                    web=browser.new_page();web.goto('https://www.example.org/',timeout=10000);web.wait_for_timeout(800);web.close()
                    assert '/favicon.png' in SyntheticSite.requests, 'Synthetic favicon did not load'
                    started = True
                elif name == 'upgrade':
                    # The root must be available from the preceding browser profile's icon cache.
                    count = len(SyntheticSite.requests)
                    warm = page.evaluate(PIXELS, 'https://example.com/')
                    cold = page.evaluate(PIXELS, 'https://internetreceipt-icon-unavailable.invalid/')
                    assert page.evaluate(PIXELS, 'https://internetreceipt-icon-missing.invalid/') == cold
                    assert page.evaluate(PIXELS, 'https://www.example.org/') == warm
                    assert page.evaluate(PIXELS, 'https://example.org/') == cold
                    assert page.evaluate(PIXELS, 'http://example.org/') == cold
                    another_cold = page.evaluate(PIXELS, 'https://unvisited-example.net/')
                    assert warm and cold and warm != cold and cold == another_cold, 'Warm/cold endpoint did not return distinguishable local images'
                    browser.set_offline(True)
                    assert page.evaluate(PIXELS, 'https://example.com/') == warm
                    assert page.evaluate(PIXELS, 'https://internetreceipt-icon-unavailable.invalid/') == cold
                    assert page.evaluate(PIXELS, 'https://unvisited-example.net/') == cold
                    browser.set_offline(False)
                    assert len(SyntheticSite.requests) == count, 'Icon lookup accessed the synthetic website'
                    print('warm image, www alias, cold fallback and offline image verified', flush=True)
                    # Seed only the disposable paused profile, using authenticated synthetic aggregates.
                    # No mock activity exists in the production package.
                    seed = page.evaluate('''async () => {
                      const send = command => chrome.runtime.sendMessage(command);
                      const started = await send({kind:'start',idle:180,audio:true,exclusions:[]});
                      if(!started.ok)throw Error('Test start failed');
                      const paused=await send({kind:'pause'});if(!paused.ok)throw Error('Test pause failed');
                      const date=paused.report.today;
                      const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('internetreceipt-private');q.onsuccess=()=>resolve(q.result);q.onerror=reject});
                      const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=reject});
                      const read=db.transaction('sealed').objectStore('sealed');
                      const [key,meta,control]=await Promise.all(['key','meta','control'].map(id=>req(read.get(id))));
                      const aad=id=>new TextEncoder().encode('InternetReceipt:1:'+id);
                      const state=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:control.iv,additionalData:aad('control'),tagLength:128},key,control.bytes)));
                      async function seal(id,value){const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)))}};
                      const id=state.refs[date]??crypto.randomUUID();state.refs[date]=id;state.generation++;
                      const day={date,version:state.version,sites:{'example.com':{ms:1200000,visits:3},'example.org':{ms:600000,visits:2},'example.net':{ms:400000,visits:1},'example.edu':{ms:200000,visits:1}},buckets:Array(96).fill(0),coverage:Array(96).fill(true),opens:31,closes:25,audio:0,longest:600000,partial:false,cutoff:Date.now()};
                      day.buckets.fill(600000,48,52);
                      const entries=[[id,await seal('day:'+id,day)],['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]];
                      await new Promise((resolve,reject)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=resolve;tx.onerror=reject;for(const [k,v] of entries)tx.objectStore('sealed').put(v,k)});
                      db.close();window.dispatchEvent(new Event('focus'));return true;
                    }''')
                    assert seed
                    page.locator('.site-table').wait_for(timeout=10000)
                    page.locator('.site-table tr').filter(has_text='example.com').locator('img.site-favicon').wait_for(timeout=10000)
                    page.locator('.site-table tr').filter(has_text='example.org').locator('img.site-favicon').wait_for(timeout=10000)
                    assert page.locator('.site-table tr').filter(has_text='example.net').locator('img.site-favicon').count()==0
                    page.bring_to_front()
                    page.evaluate('chrome.action.openPopup()')
                    popup = None
                    for _ in range(20):
                        popup = next((p for p in browser.pages if p.url.endswith('/popup.html')), None)
                        if popup: break
                        page.wait_for_timeout(100)
                    if popup:
                        popup.locator('.sites li').filter(has_text='example.com').locator('img.site-favicon').wait_for(timeout=5000)
                        assert popup.locator('.sites li').filter(has_text='example.net').locator('img.site-favicon').count()==0
                        assert popup.evaluate('document.documentElement.scrollHeight<=innerHeight'), 'Actual toolbar popup overflow'
                        popup.close()
                        print('actual toolbar cached icon and no overflow verified',flush=True)
                    else:
                        print('Toolbar target unavailable through Playwright; overview icon verified',flush=True)
                    # Verify the actual packaged popup document at its intrinsic width.
                    strip_page=browser.new_page();strip_page.set_viewport_size({'width':376,'height':560})
                    strip_page.goto(f'chrome-extension://{extension_id}/popup.html')
                    rows=strip_page.locator('.sites li');rows.first.wait_for()
                    assert rows.count()==4
                    segments=strip_page.locator('.contributor-strip button')
                    assert segments.count()==4
                    for i in range(4):
                        marker=rows.nth(i).locator('.contributor-marker')
                        segment=segments.nth(i)
                        assert marker.evaluate('e=>getComputedStyle(e).background')==segment.evaluate('e=>getComputedStyle(e).background')
                    rows.nth(1).hover()
                    assert 'example.org' in strip_page.locator('.contributor-tooltip').inner_text()
                    assert '25%' in strip_page.locator('.contributor-tooltip').inner_text()
                    assert rows.nth(1).evaluate('e=>e.classList.contains("contributor-active")')
                    segments.nth(3).hover()
                    assert 'Other sites' in strip_page.locator('.contributor-tooltip').inner_text()
                    assert rows.nth(3).evaluate('e=>e.classList.contains("contributor-active")')
                    segments.nth(0).focus()
                    segments.nth(0).hover()
                    assert '50%' in strip_page.locator('.contributor-tooltip').inner_text()
                    segments.nth(0).press('Escape')
                    assert not strip_page.locator('.contributor-tooltip').count()
                    strip_page.mouse.move(370,555)
                    strip_page.screenshot(path='/tmp/internetreceipt-matching-strip.png')
                    strip_page.close()
                    print('popup legend marker colors, linked hover, percentage and keyboard dismissal verified',flush=True)
                    page.bring_to_front()
                    hour = page.locator('.hour-column').nth(12)
                    hour.hover();page.locator('#hour-tooltip').wait_for()
                    assert '12:00–13:00' in page.locator('#hour-tooltip').inner_text() and '40 min' in page.locator('#hour-tooltip').inner_text()
                    hour.focus();assert page.locator('#hour-tooltip').is_visible();hour.press('Escape');assert not page.locator('#hour-tooltip').count()
                    for selector in ['.button', 'input[type=date]', 'summary', '.hour-column']:
                        assert page.locator(selector).first.evaluate('e=>getComputedStyle(e).cursor')=='pointer', selector
                    page.get_by_role('button',name='View receipt',exact=True).click()
                    page.get_by_role('button',name='Make a shareable receipt').click()
                    image=page.locator('.print-preview');image.wait_for(timeout=10000)
                    image.evaluate('img=>img.decode()')
                    assert image.evaluate('img=>img.naturalWidth')==1080
                    assert 'The Tab Collector' in page.locator('.print-equivalent').text_content()
                    assert 'example.com' not in page.locator('body').inner_text()
                    assert image.evaluate('e=>e.naturalHeight')==1350
                    image.screenshot(path=os.environ.get('IR_VISUAL','/tmp/internetreceipt-illustrated-preview.png'))
                    with page.expect_download(timeout=10000) as downloaded:
                        page.get_by_role('button',name='Save PNG · 0 websites').click()
                    saved = downloaded.value.path().read_bytes()
                    assert struct.unpack('>II',saved[16:24])==(1080,1350)
                    equal = page.evaluate('''async bytes => {
                      const preview=document.querySelector('.print-preview');
                      const saved=new Image();const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(bytes),x=>x.charCodeAt(0))],{type:'image/png'}));
                      try { saved.src=url;await saved.decode();const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;const ctx=canvas.getContext('2d');
                        const hash=async img=>{ctx.clearRect(0,0,1080,1350);ctx.drawImage(img,0,0);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,1080,1350).data))).join(',')};
                        return await hash(preview)===await hash(saved);
                      }finally{URL.revokeObjectURL(url);}
                    }''',base64.b64encode(saved).decode())
                    assert equal, 'Saved illustrated receipt pixels differ from the preview'
                    old_src=image.get_attribute('src')
                    page.get_by_label('Include my earned personality').uncheck()
                    image.wait_for()
                    image.evaluate('img=>img.decode()')
                    assert image.get_attribute('src')!=old_src and image.evaluate('img=>img.naturalWidth')==1080
                    assert 'The Tab Collector' not in page.locator('.print-equivalent').text_content()
                    page.get_by_role('button',name='Overview',exact=True).click()
                    page.get_by_role('button',name='Previous period:',exact=False).click()
                    page.get_by_text('Your browsing personality will take shape as you browse.',exact=True).wait_for()
                    page.get_by_role('button',name='Today',exact=True).click()
                    page.get_by_role('button',name='Weekly Wrapped').click()
                    page.get_by_text('A recap needs a completed',exact=False).wait_for()
                    page.set_viewport_size({'width':1100,'height':850})
                    assert page.evaluate('document.documentElement.scrollHeight<=innerHeight'), 'Short page scrolls unnecessarily'
                    page.get_by_role('button',name='Settings',exact=True).click()
                    assert page.locator('select').first.evaluate('e=>getComputedStyle(e).cursor')=='pointer'
                    assert page.locator('input[type=checkbox]').first.evaluate('e=>getComputedStyle(e).cursor')=='pointer'
                    page.set_viewport_size({'width':360,'height':700})
                    page.get_by_role('button',name='Data & privacy',exact=True).click()
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Narrow settings overflow'
                    assert page.evaluate('document.documentElement.scrollHeight>innerHeight'), 'Long data settings page cannot scroll'
                    print('actual site icons, hourly tooltip, pointer controls, illustrated preview toggle, and natural scroll verified',flush=True)
                else:
                    assert page.evaluate(PIXELS, 'https://example.com/') is None
                    print('permission removal restores unavailable lookup', flush=True)
            finally:
                browser.close()
            data = json.loads(log.read_text())
            # Only the deliberate baseline visit may make HTTP(S) requests to the synthetic host.
            events = data['events']
            extension_origin = f'chrome-extension://{extension_id}'
            leaks = [e for e in events if str(e.get('params', {}).get('url', '')).startswith(('http://', 'https://')) and extension_origin in json.dumps(e.get('params', {}))]
            assert not leaks, 'HTTP(S) request associated with extension origin'
            if name != 'baseline':
                # Inspect resolver and request events for the cold/warm names. The resolver rules also prevent external DNS.
                event_types = {value: key for key, value in data['constants']['logEventTypes'].items()}
                suspicious = [e for e in events if any(k in event_types.get(e['type'], '') for k in ('HOST_RESOLVER', 'DNS_TRANSACTION', 'URL_REQUEST')) and any(host in json.dumps(e.get('params', {})) for host in ('example.com','example.org','example.invalid','unvisited-example.net','internetreceipt-icon-unavailable.invalid','internetreceipt-icon-missing.invalid')) and extension_origin not in json.dumps(e.get('params', {}))]
                assert not suspicious, 'Unexpected resolver/request events for icon lookup'
            print(name, 'netlog check passed', flush=True)
    finally:
        server.shutdown()
        server.server_close()
    assert started
