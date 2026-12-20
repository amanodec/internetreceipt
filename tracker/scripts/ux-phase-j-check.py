"""Fictional Phase J (Weekly Wrapped) checks and visual captures in a disposable offline Brave profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import os, json, base64

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/ux-phase-j/chrome-mv3'
REVIEW = ROOT / 'review/ux-phase-j'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

def button(p, name):
    return p.get_by_role('button', name=name, exact=True)

def fits_x(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (
        p.evaluate('document.documentElement.scrollWidth'),
        p.evaluate('innerWidth'),
    )

def capture(p, name):
    p.screenshot(path=str(REVIEW / (name + '.png')))

SETUP = """()=>{
  if(!window.chrome?.runtime?.sendMessage)return;
  const img=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  Object.defineProperty(HTMLImageElement.prototype,'src',{...img,set(v){if(!v.includes('/_favicon/'))img.set.call(this,v)}});
  const send=chrome.runtime.sendMessage.bind(chrome.runtime);
  window.kinds=[];window.weeklyInks=0;window.receiptReleases=0;
  window.addEventListener('animationstart',e=>{
    if(e.animationName==='register'&&e.target?.closest?.('.scene-2'))window.weeklyInks++;
    if(e.animationName==='peel')window.receiptReleases++;
  });
  chrome.runtime.sendMessage=async(c,...args)=>{
    kinds.push(c.kind);
    const r=await send(c,...args);
    if(c.kind==='read'&&r.ok){
      r.report.recapReady=true;
      if(c.week&&window.scenario==='full'){
        const start=Date.parse(c.date);
        const dayMs=[9000000,7200000,10800000,14760000,8400000,6120000,10980000];
        const prevMs=[9600000,7800000,11100000,15120000,8700000,6300000,10800000];
        const makeDay=(dMs,sites,opens,longest,night)=>{
          const tot=Object.values(sites).reduce((s,v)=>s+v.ms,0);
          return {
            version:1,semantics:2,sites,buckets:Array.from({length:96},(_,i)=>i===44?Math.max(0,tot-night):i===4?night:0),
            coverage:Array(96).fill(true),opens,closes:11,audio:600000,longest,partial:false,cutoff:96
          };
        };
        r.report.periodDays=dayMs.map((tot,n)=>{
          const d=new Date(start+86400000*n).toISOString().slice(0,10);
          return {...makeDay(tot,{
            'example.com':{ms:Math.round(tot*0.44),visits:4},
            'example.org':{ms:Math.round(tot*0.28),visits:3},
            'example.net':{ms:Math.round(tot*0.18),visits:2},
            'sample.com':{ms:Math.max(60000,tot-Math.round(tot*0.9)),visits:1},
          },36,1500000,0),date:d};
        });
        r.report.previousDays=prevMs.map((tot,n)=>{
          const d=new Date(start-86400000*(7-n)).toISOString().slice(0,10);
          return {...makeDay(tot,{
            'example.org':{ms:Math.round(tot*0.48),visits:4},
            'example.com':{ms:Math.round(tot*0.32),visits:3},
            'example.net':{ms:Math.max(60000,tot-Math.round(tot*0.8)),visits:2},
          },28,1200000,0),date:d};
        });
      }
      if(c.week&&window.scenario==='sparse'){
        const start=Date.parse(c.date);
        r.report.periodDays=[0,2,4].map(n=>{
          const d=new Date(start+86400000*n).toISOString().slice(0,10);
          const buckets=Array(96).fill(0);buckets[42]=900000;
          return {date:d,version:1,semantics:2,sites:{'example.com':{ms:600000,visits:1},'example.org':{ms:300000,visits:1}},buckets,coverage:Array(96).fill(true),opens:6,closes:2,audio:0,longest:600000,partial:false,cutoff:96};
        });
        r.report.previousDays=[];
      }
      if(c.week&&window.specimen){
        const start=Date.parse(c.date);
        const id=window.specimen;
        const makeCharDay=(offset)=>{
          const d=new Date(start+86400000*offset).toISOString().slice(0,10);
          const n=id==='explorer'?4:id==='surfer'?6:3;
          const sites={};
          for(let i=0;i<n;i++){
            const host=id==='explorer'?'model'+offset+'-'+i+'.com':'model'+i+'.com';
            sites[host]={
              ms:id==='rabbit'&&i===0?3600000:(id==='minimalist'||(id==='diver'&&i===0))?1800000:600000,
              visits:id==='regular'&&i===0?6:id==='surfer'?4:(id==='explorer'||id==='minimalist')?1:2
            };
          }
          const tot=Object.values(sites).reduce((s,v)=>s+v.ms,0);
          const buckets=Array(96).fill(0);
          buckets[id==='owl'?3:44]=tot;
          return {
            date:d,version:1,semantics:2,sites,buckets,coverage:Array(96).fill(true),
            opens:id==='collector'?36:4,closes:1,audio:0,
            longest:id==='diver'?2700000:300000,partial:false,cutoff:96
          };
        };
        r.report.periodDays=[0,1,2,3].map(makeCharDay);
        r.report.previousDays=[];
      }
    }
    return r;
  };
}"""

REVIEW.mkdir(parents=True, exist_ok=True)

with TemporaryDirectory(prefix='ir-phase-j-') as temp, sync_playwright() as pw:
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
        manager.close()

        p = ctx.new_page()
        errors = []
        remote = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)
        p.add_init_script('(' + SETUP + ')()')

        p.goto(root)
        button(p, 'Start tracking').click()
        button(p, 'Pause').click()
        button(p, 'Resume').wait_for()
        p.evaluate(SEED)
        p.reload()
        p.locator('.overview-grid').wait_for()

        # 1. Full eligible week across all 4 scenes
        p.evaluate("window.scenario='full'; window.kinds=[]")
        p.locator('.overview-aside button').filter(has_text='recap is ready').click()
        p.locator('.scene-0:not(.weekly-pending)').wait_for()
        p.wait_for_timeout(720)
        fits_x(p)
        expect(p.locator('.scene-count')).to_have_text('01 / 04')
        expect(p.locator('.rhythm-col')).to_have_count(7)
        expect(p.locator('.rhythm-story')).to_contain_text('Thursday')
        assert p.evaluate("document.querySelectorAll('.weekly-scene').length") == 1
        capture(p, 'scene-0-total')

        # Scene 1: Regulars + weeklyShift
        p.evaluate('window.kinds=[]')
        button(p, 'Next').click()
        p.locator('.scene-1').wait_for()
        p.wait_for_timeout(600)
        fits_x(p)
        expect(p.locator('.regulars li')).to_have_count(3)
        expect(p.locator('.shift-callout')).to_contain_text('example.com moved from #2 to #1')
        capture(p, 'scene-1-regulars')

        # Scene 2: The character + Two Inks + viewport fit
        p.keyboard.press('ArrowRight')
        p.locator('.scene-2').wait_for()
        p.locator('.scene-2 .ink-detail').wait_for()
        p.wait_for_timeout(620)
        expect(p.locator('.scene-2 .ink-detail')).to_have_count(0)
        assert p.evaluate('window.weeklyInks') == 1
        art_box = p.locator('.scene-2 .art').bounding_box()
        assert art_box and art_box['y'] >= 0 and art_box['y'] + art_box['height'] <= 800, art_box
        fits_x(p)
        capture(p, 'scene-2-collector')

        # Reversing and re-entering Scene 2 must not replay Two Inks
        p.keyboard.press('ArrowLeft')
        p.locator('.scene-1').wait_for()
        expect(p.locator('.weekly-scene')).to_have_attribute('data-dir', 'back')
        p.keyboard.press('ArrowRight')
        p.locator('.scene-2').wait_for()
        p.wait_for_timeout(450)
        assert p.evaluate('window.weeklyInks') == 1

        # Scene 3: Keep the week + share routes + skip double paper release
        button(p, 'Next').click()
        p.locator('.scene-3').wait_for()
        p.wait_for_timeout(580)
        fits_x(p)
        expect(p.locator('.weekly-mini-paper')).to_be_visible()
        assert p.evaluate('window.kinds') == [], p.evaluate('window.kinds')
        capture(p, 'scene-3-keep')

        # Share route returns to Weekly Wrapped at Scene 3 on the same week
        button(p, 'Make a shareable receipt').click()
        p.locator('.share-editor').wait_for()
        expect(p.locator('.print-preview')).to_have_js_property('naturalWidth', 1080, timeout=12000)
        button(p, '← Weekly Wrapped').click()
        p.locator('.scene-3').wait_for()

        # View receipt skips the second long paper release entrance
        p.evaluate('window.receiptReleases=0')
        button(p, 'View receipt').click()
        p.locator('.private-receipt-col .paper').wait_for()
        p.wait_for_timeout(250)
        assert p.evaluate('window.receiptReleases') == 0

        # 2. Sparse eligible week (3 active dates, 2 sites, under 1h, factual fallback)
        p.goto('about:blank')
        p.goto(root + '#overview')
        p.locator('.overview-grid').wait_for()
        p.evaluate("window.scenario='sparse'")
        p.locator('.overview-aside button').filter(has_text='recap is ready').click()
        p.locator('.scene-0:not(.weekly-pending)').wait_for()
        p.wait_for_timeout(650)
        expect(p.locator('.rhythm-col[data-empty="true"]')).to_have_count(4)
        capture(p, 'sparse-scene-0')
        button(p, 'Next').click()
        p.locator('.scene-1').wait_for()
        expect(p.locator('.regulars li')).to_have_count(2)
        button(p, 'Next').click()
        p.locator('.scene-2 .character-fallback').wait_for()
        expect(p.locator('.scene-2 .art')).to_have_count(0)
        p.wait_for_timeout(450)
        capture(p, 'sparse-fallback')

        # 2b. Ineligible week (< 3 active dates) offers isolated Preview sample week
        p.goto('about:blank')
        p.goto(root + '#overview')
        p.locator('.overview-grid').wait_for()
        p.evaluate("window.scenario=''; window.specimen=''; window.kinds=[]")
        p.locator('.overview-aside button').filter(has_text='recap is ready').click()
        button(p, 'Preview sample week').wait_for()
        p.evaluate('window.kinds=[]')
        button(p, 'Preview sample week').click()
        p.locator('.scene-0:not(.weekly-pending)').wait_for()
        expect(p.locator('.weekly-wrap')).to_contain_text('Fictional sample · Not your data')
        expect(p.locator('.weekly-total')).to_have_text('18h 42m')
        button(p, 'Next').click()
        button(p, 'Next').click()
        p.locator('.scene-2 .character-stage[data-character="collector"]').wait_for()
        expect(p.locator('.scene-2')).to_contain_text('Sample preview · Not shareable')
        button(p, 'Next').click()
        expect(p.locator('.weekly-mini-paper .sample-stamp')).to_have_text('Fictional sample')
        assert p.evaluate('window.kinds') == [], p.evaluate('window.kinds')
        button(p, 'Exit sample preview').click()
        button(p, 'Preview sample week').wait_for()

        # 3. Escape returns to Overview retaining the selected week
        p.keyboard.press('Escape')
        p.locator('.overview-grid').wait_for()
        expect(p.get_by_role('radio', name='Week')).to_be_checked()

        # 4. All 8 character thread contacts in Scene 2 (fresh page lifetime per character)
        char_shots = []
        for cid in ['collector', 'surfer', 'diver', 'owl', 'rabbit', 'regular', 'explorer', 'minimalist']:
            print('checking character:', cid, flush=True)
            p.goto('about:blank')
            p.goto(root + '#overview')
            p.locator('.overview-grid:not([aria-busy=true])').wait_for()
            p.evaluate(f"window.scenario=''; window.specimen='{cid}'")
            p.locator('.overview-aside button').filter(has_text='recap is ready').click()
            p.locator('.scene-0:not(.weekly-pending)').wait_for()
            button(p, 'Next').click()
            p.locator('.scene-1').wait_for()
            button(p, 'Next').click()
            p.locator(f'.scene-2 .character-stage[data-character="{cid}"]').wait_for()
            p.wait_for_timeout(650)
            box = p.locator('.weekly-scene').bounding_box()
            assert box
            char_shots.append(p.screenshot(clip=box))

        sheet = ctx.new_page()
        sheet.set_viewport_size({'width': 1360, 'height': 980})
        encoded = [base64.b64encode(b).decode() for b in char_shots]
        sheet.set_content(
            '<body style="margin:0;padding:16px;background:#20201e;display:grid;grid-template-columns:repeat(4,1fr);gap:14px">'
            + ''.join(f'<img style="width:100%;height:auto;display:block;border:1px solid #444" src="data:image/png;base64,{s}">' for s in encoded)
            + '</body>'
        )
        capture(sheet, 'characters-thread')
        sheet.close()
        p.bring_to_front()

        # 5. Dark outer theme, 360px mobile & 320px narrow containment, reduced motion, forced colours
        p.goto('about:blank')
        p.goto(root + '#overview')
        p.locator('.overview-grid').wait_for()
        p.evaluate("window.specimen=''; window.scenario='full'")
        p.emulate_media(color_scheme='dark')
        p.locator('.overview-aside button').filter(has_text='recap is ready').click()
        p.locator('.scene-0:not(.weekly-pending)').wait_for()
        button(p, 'Next').click()
        button(p, 'Next').click()
        p.locator('.scene-2').wait_for()
        p.wait_for_timeout(650)
        capture(p, 'dark-scene-2')

        p.emulate_media(color_scheme='light')
        p.set_viewport_size({'width': 360, 'height': 780})
        button(p, 'Back').click()
        button(p, 'Back').click()
        p.locator('.scene-0').wait_for()
        p.wait_for_timeout(650)
        p.evaluate('window.scrollTo(0, 0)')
        fits_x(p)
        capture(p, 'mobile-360-scene-0')

        p.set_viewport_size({'width': 320, 'height': 760})
        for step in range(3):
            fits_x(p)
            button(p, 'Next').click()
            p.wait_for_timeout(450)
        fits_x(p)

        p.emulate_media(reduced_motion='reduce')
        p.wait_for_timeout(80)
        assert p.evaluate("document.getAnimations().filter(a => a.playState === 'running').length") == 0
        fits_x(p)

        p.emulate_media(forced_colors='active', reduced_motion='no-preference')
        p.wait_for_timeout(80)
        fits_x(p)

        assert not errors and not remote, (errors, remote)
        (REVIEW / 'results.json').write_text(json.dumps({
            'fictional': True,
            'offline': True,
            'remoteRequests': remote,
            'pageErrors': errors,
            'charactersVerified': 8,
            'viewportsVerified': [1280, 360, 320],
            'reducedMotionVerified': True,
            'forcedColorsVerified': True,
            'doubleReleaseSkipped': True,
            'shareReturnPreserved': True,
        }, indent=2) + '\n')
        print('Phase J Brave checks passed!', flush=True)
    finally:
        ctx.close()
