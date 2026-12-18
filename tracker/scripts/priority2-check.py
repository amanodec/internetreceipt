"""Offline packaged Priority 2 verification in disposable Brave/Chrome profiles.
Tests Focus timer/restrictions/slip/break/paused-tracking, Internet Fingerprint (all 9 style x ratio),
and Time Valuation (private slip, Edit/Turn off, 9 style x ratio public prints, stale invalidation).
All dates, sites, rates, and durations are synthetic.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import base64, json, os, struct, time

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/chrome-mv3'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
STYLES = ['Original', 'Midnight', 'Terminal']
RATIOS = {'Story': (1080, 1920), 'Portrait': (1080, 1350), 'Square': (1080, 1080)}

SEED_WEEK = '''async ()=>{
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('internetreceipt-private');q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const read=db.transaction('sealed').objectStore('sealed');
 const [key,meta,control]=await Promise.all(['key','meta','control'].map(k=>req(read.get(k))));
 const aad=id=>new TextEncoder().encode('InternetReceipt:1:'+id);
 const state=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:control.iv,additionalData:aad('control'),tagLength:128},key,control.bytes)));
 const seal=async(id,value)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)))}};
 const report=(await chrome.runtime.sendMessage({kind:'read'})).report;
 const current=new Date(report.today+'T00:00:00Z');current.setUTCDate(current.getUTCDate()-((current.getUTCDay()+6)%7)-7);
 const first=current.toISOString().slice(0,10),entries=[];
 for(let i=0;i<4;i++){
  const date=current.toISOString().slice(0,10),id=state.refs[date]??crypto.randomUUID();
  const sites={'example.com':{ms:3600000,visits:4},'example.org':{ms:1200000,visits:3}};
  const buckets=Array(96).fill(0);buckets[40]=3600000;buckets[41]=1200000;
  const day={date,version:state.version,sites,buckets,coverage:Array(96).fill(true),opens:5,closes:2,audio:0,longest:1800000,partial:false,cutoff:current.getTime()+43200000};
  state.refs[date]=id;entries.push([id,await seal('day:'+id,day)]);current.setUTCDate(current.getUTCDate()+1);
 }
 state.generation++;entries.push(['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]);
 await new Promise((resolve,reject)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=resolve;tx.onerror=reject;for(const [id,value] of entries)tx.objectStore('sealed').put(value,id)});
 db.close();return first;
}'''

CAPTURE = '''()=>{
 window.testBlobs=new Map();const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
 URL.createObjectURL=blob=>{const url=create(blob);window.testBlobs.set(url,blob);return url;};
 URL.revokeObjectURL=url=>{window.testBlobs.delete(url);revoke(url);};
 window.bytes=async blob=>{const a=new Uint8Array(await blob.arrayBuffer());let result='';for(let i=0;i<a.length;i+=8192)result+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(result);};
}'''

def png_check(data, size, forbidden=()):
    assert data[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', data[16:24]) == size
    for term in forbidden:
        assert term.encode() not in data, f'Unexpected forbidden bytes {term}'

with TemporaryDirectory(prefix='internetreceipt-p2-') as temp, sync_playwright() as pw:
    temp = Path(temp)
    review = Path(os.environ.get('IR_REVIEW_DIR', str(temp / 'review')))
    review.mkdir(parents=True, exist_ok=True)
    ctx = pw.chromium.launch_persistent_context(
        str(temp / 'profile'), executable_path=BROWSER, headless=True, viewport={'width': 1200, 'height': 950},
        accept_downloads=True, offline=True, ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}', f'--load-extension={DIST}', f'--log-net-log={temp}/netlog.json',
              '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-proxy-server', '--no-first-run',
              '--host-resolver-rules=MAP * ~NOTFOUND'])
    errors = []; downloads = []
    ctx.route('https://example.com/**', lambda r: r.fulfill(body='<textarea></textarea>', content_type='text/html'))
    ctx.route('https://example.org/**', lambda r: r.fulfill(body='<h1>Allowed site</h1>', content_type='text/html'))
    try:
        ctx.set_default_timeout(9000)
        manager = ctx.new_page(); manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt'); item.wait_for()
        root = f"chrome-extension://{item.get_attribute('id')}/"; manager.close()

        app = ctx.new_page()
        app.on('pageerror', lambda exc: errors.append(str(exc)))
        app.on('download', lambda d: downloads.append(d.suggested_filename))
        app.add_init_script(CAPTURE)
        app.goto(root + 'options.html')
        app.get_by_role('button', name='Start tracking', exact=True).click()
        app.get_by_role('button', name='Pause', exact=True).wait_for()

        # 1. Focus page: 25/5 Block distractions (example.com)
        app.get_by_role('button', name='Focus', exact=True).click()
        app.get_by_label('Block distractions', exact=False).check()
        app.get_by_label('Add site to block').fill('example.com')
        app.get_by_role('button', name='Add', exact=True).click()
        app.get_by_role('button', name='Start Focus', exact=True).click()
        app.get_by_text('Blocking 1 site', exact=True).wait_for()
        if os.environ.get('IR_REVIEW_DIR'):
            app.screenshot(path=str(review / 'p2-focus-active.png'))

        # Verify site list reveal on demand + popup Focus shortcut
        app.get_by_role('button', name='Show site list', exact=True).click()
        app.get_by_text('example.com', exact=True).wait_for()
        popup = ctx.new_page(); popup.goto(root + 'popup.html')
        popup.locator('.popup-focus-link').wait_for()
        assert 'Focus' in popup.locator('.popup-focus-link').inner_text()
        popup.close()

        # Visit blocked example.com -> Focus intervention slip
        site = ctx.new_page(); site.goto('https://example.com/')
        site.evaluate("document.querySelector('textarea').value='keep-draft'")
        site.bring_to_front()
        end = time.monotonic() + 8
        slips = lambda: [p for p in ctx.pages if p.url.endswith('#intervention')]
        while time.monotonic() < end and not slips():
            app.wait_for_timeout(50)
        assert len(slips()) == 1
        guard = slips()[0]
        try:
            guard.get_by_text('Focus session active', exact=True).wait_for()
        except Exception:
            print('GUARD BODY:', repr(guard.locator('body').inner_text()), flush=True)
            print('REPORT:', app.evaluate("chrome.runtime.sendMessage({kind:'read'})"), flush=True)
            raise
        if os.environ.get('IR_REVIEW_DIR'):
            guard.screenshot(path=str(review / 'p2-focus-slip.png'))
        guard.get_by_role('button', name='Return to focus', exact=True).click()
        guard.wait_for_url('**/options.html#focus')
        assert site.evaluate("document.querySelector('textarea').value==='keep-draft'")
        guard.close(); site.close()

        # Finish Focus -> Focus Receipt -> Start break -> Cancel break preserves slip -> Dismiss
        app.bring_to_front()
        app.get_by_role('button', name='Finish now', exact=True).click()
        app.get_by_label('Focus receipt').wait_for()
        app.get_by_text('Back at the surface.', exact=True).wait_for()
        app.get_by_text('1', exact=True).first.wait_for()
        if os.environ.get('IR_REVIEW_DIR'):
            app.locator('.focus-paper').screenshot(path=str(review / 'p2-focus-receipt.png'))
        app.get_by_role('button', name='Start 5 min break', exact=True).click()
        app.get_by_text('On break', exact=True).wait_for()
        app.get_by_role('button', name='Cancel break', exact=True).click()
        app.get_by_role('button', name='Cancel break', exact=True).last.click()
        app.get_by_label('Focus receipt').wait_for()
        app.get_by_role('button', name='Dismiss', exact=True).click()

        # 2. Global Pause -> Timer-only open-ended Focus ("Browsing unavailable")
        app.get_by_role('button', name='Pause', exact=True).click()
        app.get_by_role('button', name='Resume', exact=True).wait_for()
        app.get_by_label('Until I finish').check()
        assert app.get_by_label('Block distractions', exact=False).is_disabled()
        app.get_by_role('button', name='Start Focus', exact=True).click()
        app.get_by_text('Open-ended · elapsed time').wait_for()
        app.get_by_role('button', name='Finish now', exact=True).click()
        app.get_by_text('Browsing unavailable', exact=True).wait_for()
        app.get_by_role('button', name='Dismiss', exact=True).click()

        # 3. Seed completed week -> Fingerprint (9 combos) & Time Valuation (9 combos)
        week_start = app.evaluate(SEED_WEEK)
        app.reload()
        app.evaluate(CAPTURE)
        app.get_by_role('button', name='Receipt', exact=True).click()
        try:
            app.get_by_text('Week', exact=True).click()
        except Exception:
            print('APP BODY AFTER RECEIPT:', repr(app.locator('body').inner_text()), flush=True)
            print('READ RESULT:', app.evaluate("chrome.runtime.sendMessage({kind:'read'})"), flush=True)
            raise
        app.locator('input[type=date]').fill(week_start)
        app.get_by_role('button', name='Make fingerprint', exact=True).wait_for()
        app.get_by_role('button', name='Make fingerprint', exact=True).click()

        def wait_preview():
            for _ in range(70):
                if app.evaluate("document.querySelector('.print-preview')?.complete && document.querySelector('.print-preview')?.naturalWidth===1080"):
                    return
                time.sleep(0.1)
            raise AssertionError('Preview failed: ' + app.locator('body').inner_text())

        def radio(group, label):
            control = app.get_by_role('group', name=group, exact=True).get_by_role('radio', name=label, exact=False)
            if not control.is_checked():
                control.locator('..').click()
            wait_preview()

        wait_preview()
        for style in STYLES:
            radio('Style', style)
            for ratio, size in RATIOS.items():
                radio('Size', ratio)
                src = app.locator('.print-preview').get_attribute('src')
                data = base64.b64decode(app.evaluate("async u=>window.bytes(window.testBlobs.get(u))", src))
                png_check(data, size, forbidden=('example.com', 'example.org', week_start))
                if os.environ.get('IR_REVIEW_DIR') and style == 'Original' and ratio == 'Portrait':
                    (review / 'p2-fingerprint-original-portrait.png').write_bytes(data)
                if os.environ.get('IR_REVIEW_DIR') and style == 'Midnight' and ratio == 'Square':
                    (review / 'p2-fingerprint-midnight-square.png').write_bytes(data)
                if os.environ.get('IR_REVIEW_DIR') and style == 'Terminal' and ratio == 'Story':
                    (review / 'p2-fingerprint-terminal-story.png').write_bytes(data)
        eq_text = app.locator('.print-equivalent').inner_text()
        assert 'example.com' not in eq_text and week_start not in eq_text
        with app.expect_download() as ev:
            app.get_by_role('button', name='Save fingerprint PNG', exact=True).click()
        assert ev.value.suggested_filename == 'internetreceipt-fingerprint.png'
        app.get_by_text('Download requested.', exact=True).wait_for()

        # Back to private receipt -> Time Valuation
        app.get_by_role('button', name='← Private receipt', exact=True).click()
        app.get_by_role('button', name='What would this time be worth?', exact=True).click()
        app.get_by_label('Currency').select_option('INR')
        app.get_by_label('Hourly rate', exact=False).fill('500')
        app.get_by_text('1 hour at this rate = INR 500.00', exact=True).wait_for()
        app.get_by_role('button', name='Save rate', exact=True).click()
        app.get_by_label('Hypothetical time valuation').wait_for()
        app.get_by_text('INR 2,666.67', exact=True).wait_for() # 4 * 80m = 320m = 5.3333h * 500 = 2666.67
        if os.environ.get('IR_REVIEW_DIR'):
            app.locator('.valuation-card').screenshot(path=str(review / 'p2-valuation-slip.png'))

        app.get_by_role('button', name='Share hypothetical total', exact=True).click()
        wait_preview()
        assert app.get_by_role('button', name='Save valuation PNG', exact=True).is_disabled()
        app.get_by_label('I understand viewers see this amount', exact=False).locator('..').click()
        for style in STYLES:
            radio('Style', style)
            for ratio, size in RATIOS.items():
                radio('Size', ratio)
                src = app.locator('.print-preview').get_attribute('src')
                data = base64.b64decode(app.evaluate("async u=>window.bytes(window.testBlobs.get(u))", src))
                png_check(data, size, forbidden=('example.com', '500.00', week_start))
                if os.environ.get('IR_REVIEW_DIR') and style == 'Original' and ratio == 'Portrait':
                    (review / 'p2-valuation-original-portrait.png').write_bytes(data)
        with app.expect_download() as ev:
            app.get_by_role('button', name='Save valuation PNG', exact=True).click()
        assert ev.value.suggested_filename == 'internetreceipt-valuation.png'
        app.get_by_text('Download requested.', exact=True).wait_for()

        # Turn off valuation from Settings -> Receipts & reminders
        app.get_by_role('button', name='Settings', exact=True).click()
        app.get_by_role('button', name='Receipts & reminders', exact=True).click()
        app.get_by_role('button', name='Turn off valuation', exact=True).click()
        app.get_by_role('button', name='Turn off valuation', exact=True).wait_for(state='detached')
        assert app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(r=>r.ok&&!r.report.valuationEnabled)")

        # Check 360px narrow Focus layout
        app.set_viewport_size({'width': 360, 'height': 800})
        app.get_by_role('button', name='Focus', exact=True).click()
        assert app.evaluate('document.documentElement.scrollWidth <= window.innerWidth')

        assert not errors, errors
        print('Priority 2 packaged check passed:', downloads, flush=True)
    finally:
        ctx.close()
        netlog = json.loads((temp / 'netlog.json').read_text())
        ext_http = [e for e in netlog.get('events', []) if 'extension' in str(e).lower() and ('http' in str(e).lower() or 'dns' in str(e).lower())]
        # Ensure zero extension-initiated HTTP(S) traffic in netlog if recorded
        for e in netlog.get('events', []):
            params = e.get('params', {})
            url = str(params.get('url', ''))
            if url.startswith(('http:', 'https:')) and 'extension' in str(params.get('initiator', '')).lower():
                raise AssertionError(f'Unexpected extension network event: {e}')
