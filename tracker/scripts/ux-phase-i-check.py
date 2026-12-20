"""Fictional Phase I (Onboarding) checks and visual captures in a disposable offline Brave profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os, json, hashlib

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/ux-phase-i/chrome-mv3'
REVIEW = ROOT / 'review/ux-phase-i'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

def button(p, name):
    return p.get_by_role('button', name=name, exact=True)

def fits_x(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (
        p.evaluate('document.documentElement.scrollWidth'),
        p.evaluate('innerWidth'),
    )

def fits_laptop_y(p):
    sh = p.evaluate('document.documentElement.scrollHeight')
    ih = p.evaluate('innerHeight')
    assert sh <= ih, f'First-install screen scrolled vertically at 1280x800: scrollHeight={sh} > innerHeight={ih}'

def capture(p, name):
    p.screenshot(path=str(REVIEW / (name + '.png')))

SETUP = """()=>{
  if(!window.chrome?.runtime?.sendMessage)return;
  const send=chrome.runtime.sendMessage.bind(chrome.runtime);
  window.kinds=[];
  chrome.runtime.sendMessage=async(c,...args)=>{
    kinds.push(c.kind);
    return send(c,...args);
  };
}"""

def tree_hashes(d: Path):
    return {
        str(p.relative_to(d)): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in sorted(d.rglob('*')) if p.is_file()
    }

with TemporaryDirectory(prefix='ir-phase-i-') as temp, sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(
        temp,
        executable_path=BROWSER,
        headless=True,
        offline=True,
        viewport={'width': 1280, 'height': 800},
        color_scheme='light',
        ignore_default_args=['--disable-extensions'],
        args=[
            f'--disable-extensions-except={DIST}',
            f'--load-extension={DIST}',
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-sync',
            '--no-first-run',
            '--host-resolver-rules=MAP * ~NOTFOUND',
        ],
    )
    try:
        ctx.set_default_timeout(4500)
        manager = ctx.new_page()
        manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt')
        item.wait_for()
        ext_id = item.get_attribute('id')
        root = f'chrome-extension://{ext_id}/options.html'
        popup_url = f'chrome-extension://{ext_id}/popup.html'
        manager.close()

        p = ctx.new_page()
        errors = []
        remote = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)
        p.add_init_script('(' + SETUP + ')()')

        # 1. First-install laptop viewport fit (light + dark)
        p.goto(root)
        button(p, 'Start tracking').wait_for()
        p.locator('.welcome-showcase .art img').wait_for()
        fits_x(p)
        fits_laptop_y(p)
        capture(p, 'first-install-light')

        p.emulate_media(color_scheme='dark')
        p.wait_for_timeout(120)
        fits_x(p)
        fits_laptop_y(p)
        capture(p, 'first-install-dark')
        p.emulate_media(color_scheme='light')

        # 2. How it works & Privacy & defaults disclosures + pre-consent state persistence
        button(p, 'How it works').click()
        p.locator('.welcome-drawer').get_by_text('Read your browsing history').wait_for()
        button(p, 'Privacy & defaults').click()
        p.get_by_label('Detailed history').select_option('30')
        p.get_by_label('Keep my year in numbers').check()
        button(p, 'Privacy & defaults').click()
        expect(p.locator('.welcome-drawer')).to_have_count(0)

        # 3. Pre-consent sample (Keep One Line Private): zero worker commands
        p.evaluate('kinds=[]')
        button(p, 'Try the sample').click()
        p.locator('.welcome-sample').wait_for()
        expect(p.locator('.welcome-sample')).to_contain_text('Fictional sample · Tracking off')
        capture(p, 'sample-open')

        button(p, 'Next').click()
        expect(p.locator('.welcome-sample')).to_contain_text('Your own character comes from recorded patterns.')
        capture(p, 'sample-discover')

        button(p, 'Next').click()
        expect(p.locator('.sample-proof-card')).to_contain_text('0 websites visible')
        button(p, 'Include example.com').click()
        expect(p.locator('.sample-proof-card')).to_contain_text('1 website visible')
        capture(p, 'sample-hide')
        button(p, 'Hide name').click()
        expect(p.locator('.sample-proof-card')).to_contain_text('0 websites visible')
        assert p.evaluate('kinds') == [], p.evaluate('kinds')

        p.keyboard.press('Escape')
        expect(p.locator('.welcome-sample')).to_have_count(0)
        expect(p.locator('[data-welcome-sample="trigger"]')).to_be_focused()

        # 4. Maybe later -> Set up -> Start tracking
        button(p, 'Maybe later').click()
        p.get_by_role('heading', name='Come back whenever.').wait_for()
        button(p, 'Set up InternetReceipt').click()
        button(p, 'Start tracking').click()

        # 5. Post-consent Overview, welcoming empty state & pinning hint
        p.locator('.overview-grid').wait_for()
        p.locator('.empty-receipt-state').wait_for()
        p.locator('.pin-hint').wait_for()
        p.locator('.tour-invite').wait_for()
        fits_x(p)
        capture(p, 'empty-state-overview')

        # 6. 5-stop Guided Tour: zero worker commands, contextual nav targets, interactive demos
        p.evaluate('kinds=[]')
        button(p, 'Take a quick tour').click()
        p.locator('.guided-tour').wait_for()
        p.evaluate('window.scrollTo(0, 0)')
        p.wait_for_timeout(80)
        expect(p.locator('.guided-tour')).to_contain_text('Fictional example · No changes to your data')
        expect(p.locator('nav button[data-tour-target="true"]')).to_have_text('Overview')
        button(p, 'Week').click()
        expect(p.locator('.guided-tour')).to_contain_text('2h 10m this week')
        capture(p, 'tour-overview')

        button(p, 'Next').click()
        expect(p.locator('nav button[data-tour-target="true"]')).to_have_text('Settings')
        expect(p.locator('.guided-tour')).to_contain_text('8m left')
        button(p, '30m').click()
        expect(p.locator('.guided-tour')).to_contain_text('18m left')
        capture(p, 'tour-budgets')

        button(p, 'Next').click()
        expect(p.locator('nav button[data-tour-target="true"]')).to_have_text('Focus')
        button(p, 'Until I finish').click()
        expect(p.locator('.guided-tour')).to_contain_text('No deadline')

        button(p, 'Next').click()
        expect(p.locator('nav button[data-tour-target="true"]')).to_have_text('Receipt')
        button(p, 'Include example.com').click()
        expect(p.locator('.guided-tour')).to_contain_text('example.com · 12m')

        button(p, 'Next').click()
        expect(p.locator('.guided-tour .pin-hint')).to_be_visible()
        capture(p, 'tour-settings')
        assert p.evaluate('kinds') == [], p.evaluate('kinds')

        button(p, 'Finish').click()
        expect(p.locator('.guided-tour')).to_have_count(0)

        # 7. Dismiss pin hint & verify Pause -> Replay tour in Settings
        p.get_by_role('button', name='Dismiss pinning tip').click()
        expect(p.locator('.pin-hint')).to_have_count(0)
        button(p, 'Pause').click()
        button(p, 'Resume').wait_for()
        button(p, 'Settings').click()
        button(p, 'Appearance & voice').click()
        p.evaluate('kinds=[]')
        button(p, 'Replay tour').click()
        p.locator('.guided-tour').wait_for()
        expect(p.locator('.header-status')).to_contain_text('Paused')
        assert p.evaluate('kinds') == []
        p.keyboard.press('Escape')
        expect(p.locator('.guided-tour')).to_have_count(0)
        expect(p.locator('[data-tour-replay="true"]')).to_be_focused()

        # 8. Popup empty state at 376px
        pop = ctx.new_page()
        pop.set_viewport_size({'width': 376, 'height': 600})
        pop.on('pageerror', lambda e: errors.append(str(e)))
        pop.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)
        pop.goto(popup_url)
        pop.locator('.popup-empty').wait_for()
        fits_x(pop)
        capture(pop, 'popup-empty')
        pop.close()

        # 9. Responsive 360px & 320px + reduced motion + forced colors
        p.bring_to_front()
        button(p, 'Overview').click()
        p.locator('.overview-grid').wait_for()
        assert p.locator('.page-header').count() == 1
        for width in (760, 360, 320):
            p.set_viewport_size({'width': width, 'height': 800})
            p.wait_for_timeout(60)
            fits_x(p)
        p.set_viewport_size({'width': 360, 'height': 800})
        p.evaluate('window.scrollTo(0, 0)')
        p.wait_for_timeout(80)
        capture(p, 'mobile-360')

        p.emulate_media(reduced_motion='reduce', forced_colors='active')
        button(p, 'Settings').click()
        button(p, 'Appearance & voice').click()
        button(p, 'Replay tour').click()
        p.locator('.guided-tour').wait_for()
        fits_x(p)
        p.emulate_media(reduced_motion='no-preference', forced_colors='none')

        # 10. Artifact audit
        h_061 = tree_hashes(ROOT / '.output/chrome-mv3')
        h_i = tree_hashes(DIST)
        h_a = tree_hashes(ROOT / '.output/ux-phase-a/chrome-mv3')
        zip_sha = hashlib.sha256((ROOT / '.output/internetreceipt-private-0.6.1.zip').read_bytes()).hexdigest()
        audit = {
            'validationZipSha256': zip_sha,
            'workerAndManifestMatch': h_i['background.js'] == h_061['background.js'] and h_i['manifest.json'] == h_061['manifest.json'],
            'reloadMatches': h_i == h_a,
            'filesCount': len(h_i),
        }
        (REVIEW / 'artifact-audit.json').write_text(json.dumps(audit, indent=2) + '\n')
        (REVIEW / 'results.json').write_text(json.dumps({
            'fictional': True,
            'offline': True,
            'laptopFitsWithoutScroll': True,
            'sampleCommands': 0,
            'tourCommands': 0,
            'remoteRequests': remote,
            'pageErrors': errors,
            'widthsChecked': [1280, 760, 360, 320],
        }, indent=2) + '\n')

        assert not errors and not remote, (errors, remote)
        print('Phase I packaged Brave check passed!', flush=True)
    finally:
        ctx.close()
