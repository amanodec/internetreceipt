"""Offline packaged Brave verification for Focus & break completion UX.
Tests foreground Focus completion (auto-open popup, site-badge preservation, fallback dot),
break completion ("Start another Focus"), background/fallback dot, sleep recovery, and auto-open opt-out.
All dates, sites, and durations are synthetic.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import base64, json, os, time

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/chrome-mv3'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

SET_DEADLINE_SOON = '''async (offsetMs) => {
  const db = await new Promise((resolve, reject) => {
    const q = indexedDB.open('internetreceipt-private');
    q.onsuccess = () => resolve(q.result);
    q.onerror = reject;
  });
  const req = q => new Promise((resolve, reject) => {
    q.onsuccess = () => resolve(q.result);
    q.onerror = reject;
  });
  const read = db.transaction('sealed').objectStore('sealed');
  const [key, meta, control] = await Promise.all(['key', 'meta', 'control'].map(k => req(read.get(k))));
  const aad = id => new TextEncoder().encode('InternetReceipt:1:' + id);
  const state = JSON.parse(new TextDecoder().decode(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: control.iv, additionalData: aad('control'), tagLength: 128 }, key, control.bytes)
  ));
  const now = Date.now();
  const target = now + offsetMs;
  state.focus.session.deadline = target;
  if (offsetMs < 0) {
    const start = target - state.focus.session.focusMs;
    state.focus.session.anchor = start;
    state.focus.session.watermark = start;
  } else {
    state.focus.session.anchor = Math.min(state.focus.session.anchor, now);
    state.focus.session.watermark = Math.min(state.focus.session.watermark, now);
  }
  state.generation++;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = {
    iv,
    bytes: await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad('control'), tagLength: 128 }, key, new TextEncoder().encode(JSON.stringify(state))),
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction('sealed', 'readwrite');
    tx.oncomplete = resolve;
    tx.onerror = reject;
    const store = tx.objectStore('sealed');
    store.put(sealed, 'control');
    store.put({ schema: 1, revision: meta.revision + 1 }, 'meta');
  });
  db.close();
  return target;
}'''

with TemporaryDirectory(prefix='internetreceipt-focus-ux-') as temp, sync_playwright() as pw:
    temp = Path(temp)
    review = Path(os.environ.get('IR_REVIEW_DIR', str(temp / 'review')))
    review.mkdir(parents=True, exist_ok=True)
    ctx = pw.chromium.launch_persistent_context(
        str(temp / 'profile'), executable_path=BROWSER, headless=True, viewport={'width': 1200, 'height': 950},
        offline=True, ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}', f'--load-extension={DIST}', f'--log-net-log={temp}/netlog.json',
              '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-proxy-server', '--no-first-run',
              '--host-resolver-rules=MAP * ~NOTFOUND'])
    errors = []
    ctx.route('https://example.com/**', lambda r: r.fulfill(body='<h1>Synthetic video site</h1><textarea></textarea>', content_type='text/html'))
    try:
        ctx.set_default_timeout(10000)
        mgr = ctx.new_page(); mgr.goto('chrome://extensions/')
        item = mgr.locator('extensions-item').filter(has_text='InternetReceipt'); item.wait_for()
        root = f"chrome-extension://{item.get_attribute('id')}/"; mgr.close()

        app = ctx.new_page(); app.on('pageerror', lambda e: errors.append(str(e)))
        app.goto(root + 'options.html')
        app.get_by_role('button', name='Start tracking', exact=True).click()
        app.get_by_role('button', name='Pause', exact=True).wait_for()

        ext = ctx.new_page(); ext.on('pageerror', lambda e: errors.append(str(e)))
        ext.goto(root + 'options.html#settings')

        # Browse example.com first so it has an active site badge.
        site = ctx.new_page(); site.goto('https://example.com/'); site.bring_to_front()
        site_tab = ext.evaluate("chrome.tabs.query({}).then(ts => ts.find(t => t.url === 'https://example.com/')?.id)")
        def wait_for(fn, seconds=10, page=site):
            end = time.monotonic() + seconds
            while time.monotonic() < end:
                val = fn()
                if val: return val
                page.wait_for_timeout(100)
            raise AssertionError('Timed out waiting for condition')

        wait_for(lambda: ext.evaluate('id => chrome.action.getBadgeText({ tabId: id })', site_tab))
        report = lambda: ext.evaluate("chrome.runtime.sendMessage({ kind: 'read' }).then(x => x.report)")
        title = lambda: ext.evaluate('chrome.action.getTitle({})')

        # 1. Start a 25/5 Focus session with chime enabled and default autoOpen=True, then close Focus tab!
        app.bring_to_front()
        app.get_by_role('button', name='Focus', exact=True).click()
        app.locator('.focus-prefs-disclosure summary').click()
        assert app.get_by_label('Show completion popup when Focus or break ends').is_checked()
        app.get_by_label('Play a short completion chime').click()
        wait_for(lambda: report()['focus']['sound'] is True, page=app)
        app.get_by_role('button', name='Start Focus', exact=True).click()
        app.get_by_text('Focusing', exact=True).wait_for()
        # Returning to the previously badged site tab without reloading must show the Focus countdown badge (not blank).
        site.bring_to_front()
        wait_for(lambda: ext.evaluate('id => chrome.action.getBadgeText({ tabId: id })', site_tab) == '25m')
        app.bring_to_front()
        app.evaluate(SET_DEADLINE_SOON, 2500)
        app.evaluate("chrome.runtime.sendMessage({ kind: 'read' })")
        app.close()

        # Focus tab is closed; only example.com is foreground (ext stays untouched in background).
        site.bring_to_front()
        cdp = ctx.new_cdp_session(site)
        find_popup = lambda: next((t for t in cdp.send('Target.getTargets')['targetInfos'] if t['url'] == root + 'popup.html'), None)

        def attach_popup(target):
            sess = cdp.send('Target.attachToTarget', {'targetId': target['targetId'], 'flatten': False})['sessionId']
            resps = {}
            def on_msg(ev):
                if ev['sessionId'] == sess:
                    m = json.loads(ev['message'])
                    if 'id' in m: resps[m['id']] = m
            cdp.on('Target.receivedMessageFromTarget', on_msg)
            seq = [0]
            def cmd(method, params=None):
                seq[0] += 1; ident = seq[0]
                cdp.send('Target.sendMessageToTarget', {'sessionId': sess, 'message': json.dumps({'id': ident, 'method': method, 'params': params or {}})})
                for _ in range(100):
                    if ident in resps:
                        r = resps.pop(ident); assert 'error' not in r, r
                        return r['result']
                    site.wait_for_timeout(30)
                raise AssertionError('Popup CDP timeout')
            ev = lambda js: cmd('Runtime.evaluate', {'expression': js, 'returnByValue': True})['result'].get('value')
            return sess, cmd, ev

        # Wait for natural Focus completion -> popup auto-opens over example.com.
        popup_target = wait_for(find_popup, seconds=10)
        _, cmd, ev = attach_popup(popup_target)
        wait_for(lambda: ev("document.body.textContent.includes('Focus complete')"))
        assert ev("document.body.textContent.includes('Back at the surface.')")
        assert ev("[...document.querySelectorAll('button')].some(b => b.textContent.includes('Start 5 min break'))")
        # Both dot title AND site-time badge are present on the toolbar!
        assert 'Focus complete' in title()
        assert ext.evaluate('id => chrome.action.getBadgeText({ tabId: id })', site_tab) != ''

        for theme in ['light', 'dark']:
            cmd('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': theme}]})
            site.wait_for_timeout(120)
            png = cmd('Page.captureScreenshot')['data']
            (review / f'p2-focus-complete-popup-{theme}.png').write_bytes(base64.b64decode(png))
        cmd('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-color-scheme', 'value': 'light'}]})

        # 2. Start 5m break from the popup -> clears dot, starts break, then break finishes naturally!
        ev("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Start 5 min break')).click()")
        wait_for(lambda: report()['focus']['session'] and report()['focus']['session']['phase'] == 'break')
        wait_for(lambda: 'Focus complete' not in title())
        if find_popup():
            cdp.send('Target.closeTarget', {'targetId': popup_target['targetId']})
            wait_for(lambda: not find_popup())

        ext.evaluate(SET_DEADLINE_SOON, 2500)
        ext.evaluate("chrome.runtime.sendMessage({ kind: 'read' })")
        break_target = wait_for(find_popup, seconds=10)
        _, cmd_b, ev_b = attach_popup(break_target)
        wait_for(lambda: ev_b("document.body.textContent.includes('Break complete')"))
        assert ev_b("document.body.textContent.includes('Break ended.')")
        assert ev_b("[...document.querySelectorAll('button')].some(b => b.textContent.includes('Start another Focus'))")
        assert 'Break complete' in title()
        png_b = cmd_b('Page.captureScreenshot')['data']
        (review / 'p2-break-complete-popup.png').write_bytes(base64.b64decode(png_b))

        # Click "Start another Focus" -> opens Focus page and clears completion dot.
        ev_b("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Start another Focus')).click()")
        focus_page = wait_for(lambda: next((p for p in ctx.pages if p.url == root + 'options.html#focus'), None))
        focus_page.on('pageerror', lambda e: errors.append(str(e)))
        focus_page.get_by_role('heading', name='Start a Focus session', exact=True).wait_for()
        wait_for(lambda: title() == 'InternetReceipt', page=focus_page)
        wait_for(lambda: report()['focus']['completion'] is None, page=focus_page)

        # 3. Background / non-site window: popup does NOT auto-open, fallback dot persists, manual popup shows it, Dismiss clears dot.
        focus_page.bring_to_front()
        focus_page.get_by_role('button', name='Start Focus', exact=True).click()
        focus_page.get_by_text('Focusing', exact=True).wait_for()
        focus_page.close()
        ext.bring_to_front()
        ext.evaluate(SET_DEADLINE_SOON, 1500)
        ext.evaluate("chrome.runtime.sendMessage({ kind: 'read' })")
        wait_for(lambda: report()['focus']['completion'] is not None, page=ext)
        ext.wait_for_timeout(400)
        assert not find_popup(), 'Popup auto-opened when no regular website was focused'
        assert 'Focus complete' in title()

        # Open popup manually from site -> completion card is there, Dismiss clears dot.
        site.bring_to_front()
        ext.evaluate('chrome.action.openPopup()')
        manual_popup = wait_for(find_popup)
        _, _, ev_m = attach_popup(manual_popup)
        wait_for(lambda: ev_m("document.body.textContent.includes('Focus complete')"))
        ev_m("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Dismiss').click()")
        wait_for(lambda: report()['focus']['completion'] is None)
        wait_for(lambda: title() == 'InternetReceipt')
        cdp.send('Target.closeTarget', {'targetId': manual_popup['targetId']})
        wait_for(lambda: not find_popup())

        # 4. Sleep / delayed recovery (>30s past deadline): never auto-opens, fallback dot persists.
        ext.bring_to_front()
        ext.get_by_role('button', name='Focus', exact=True).click()
        ext.get_by_role('button', name='Start Focus', exact=True).click()
        ext.get_by_text('Focusing', exact=True).wait_for()
        ext.get_by_role('button', name='Settings', exact=True).click()
        ext.evaluate(SET_DEADLINE_SOON, -120_000)
        site.bring_to_front()
        ext.evaluate("chrome.runtime.sendMessage({ kind: 'read' })")
        wait_for(lambda: (report()['focus']['completion'] or {}).get('delayed') is True)
        site.wait_for_timeout(400)
        assert not find_popup(), 'Sleep recovery unexpectedly auto-opened popup'
        assert 'Focus complete' in title()
        ext.evaluate("chrome.runtime.sendMessage({ kind: 'focusAcknowledge' })")
        wait_for(lambda: title() == 'InternetReceipt')

        # 5. Opt-out (autoOpen=False) skips auto-open even on active website, fallback dot persists.
        ext.bring_to_front()
        ext.get_by_role('button', name='Focus', exact=True).click()
        ext.locator('.focus-prefs-disclosure summary').click()
        ext.get_by_label('Show completion popup when Focus or break ends').click()
        wait_for(lambda: report()['focus']['autoOpen'] is False, page=ext)
        ext.get_by_role('button', name='Start Focus', exact=True).click()
        ext.get_by_text('Focusing', exact=True).wait_for()
        ext.get_by_role('button', name='Settings', exact=True).click()
        ext.evaluate(SET_DEADLINE_SOON, 1500)
        site.bring_to_front()
        ext.evaluate("chrome.runtime.sendMessage({ kind: 'read' })")
        wait_for(lambda: report()['focus']['completion'] is not None)
        site.wait_for_timeout(400)
        assert not find_popup(), 'Auto-open fired despite opt-out'
        assert 'Focus complete' in title()

        assert not errors, f'Page errors: {errors}'
        print('Brave Focus completion UX verification passed cleanly')
    finally:
        ctx.close()
