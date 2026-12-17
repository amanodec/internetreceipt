"""Observe actual macOS Web Share support in the extension document, with a fictional PNG.
Uses a disposable, offline profile. Dismiss the chooser with Escape without selecting any target.
"""
import os
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

DIST=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
with TemporaryDirectory(prefix='internetreceipt-native-') as temp, sync_playwright() as pw:
    browser=pw.chromium.launch_persistent_context(temp,executable_path=BROWSER,headless=False,offline=True,viewport={'width':1000,'height':800},
        ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}',
        '--disable-background-networking','--disable-component-update','--disable-sync','--no-proxy-server','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    try:
        page=browser.new_page();page.goto('chrome://extensions/')
        item=page.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        origin=f"chrome-extension://{item.get_attribute('id')}/";page.goto(origin+'options.html');page.bring_to_front()
        page.get_by_role('button',name='Start tracking',exact=True).wait_for()
        result=page.evaluate('''async()=>{
          const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;
          const ctx=canvas.getContext('2d');ctx.fillStyle='#f7f5ed';ctx.fillRect(0,0,1080,1080);ctx.fillStyle='#171717';ctx.font='64px sans-serif';ctx.textAlign='center';ctx.fillText('FICTIONAL SAMPLE',540,540);
          const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
          const file=new File([png],'internetreceipt-fictional-native-check.png',{type:'image/png',lastModified:0});
          const supported=typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]});
          window.shareResult='ready';
          const button=document.createElement('button');button.textContent='Open fictional PNG share chooser';
          button.onclick=async()=>{window.shareResult='pending';try{await navigator.share({files:[file]});window.shareResult='resolved';}catch(e){window.shareResult=e.name;}};
          document.title='InternetReceipt · Fictional native chooser check';document.body.replaceChildren(button);return {supported,share:typeof navigator.share,canShare:typeof navigator.canShare};
        }''')
        print('Headed native PNG capability',result,flush=True)
        if result['supported']:
            page.get_by_role('button',name='Open fictional PNG share chooser').click(no_wait_after=True)
            print('Attempted native chooser on fictional file; waiting to dismiss.',flush=True)
            time.sleep(2)
            print('After click',page.evaluate('window.shareResult'),flush=True)
            page.keyboard.press('Escape')
            # Switching to a blank tab in this disposable window also dismisses native menus.
            time.sleep(1)
            if page.evaluate('window.shareResult')=='pending':
                blank=browser.new_page();blank.bring_to_front();time.sleep(1);blank.close();page.bring_to_front()
                page.keyboard.press('Escape')
            for _ in range(15):
                status=page.evaluate('window.shareResult')
                if status!='pending':break
                time.sleep(1)
            print('Native share result',status,flush=True)
            assert status=='AbortError', 'Native chooser cancellation was not confirmed'
    finally:
        browser.close()
