"""Offline foreground feasibility probe. No worker inspector or user profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

dist=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
browsers=['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
          str(sorted((Path.home()/'Library/Caches/ms-playwright').glob('chromium-*/*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'))[-1])]
def run(pw,binary):
    with TemporaryDirectory() as profile:
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=binary,headless=True,
            ignore_default_args=['--disable-extensions'],args=[f'--load-extension={dist}',f'--disable-extensions-except={dist}',
            '--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx.route('https://example.com/**',lambda route:route.fulfill(body='<textarea></textarea>',content_type='text/html'))
            manager=ctx.new_page();manager.goto("chrome://extensions/")
            item=manager.locator("extensions-item").filter(has_text="InternetReceipt");item.wait_for(timeout=10000)
            app=ctx.new_page();app.goto("chrome-extension://"+item.get_attribute("id")+"/options.html");app.set_default_timeout(7000)
            print(binary.split('/')[-1],app.evaluate('navigator.userAgent'),flush=True)
            app.get_by_text('Start tracking',exact=True).click()
            app.get_by_text('Pause',exact=True).wait_for()
            site=ctx.new_page()
            site.goto('https://example.com/')
            site.fill('textarea','unsaved draft')
            site.bring_to_front()
            app.wait_for_timeout(1300)
            result=app.evaluate("""async()=>{
              const current=async()=>{const ws=(await chrome.windows.getAll({populate:false})).filter(w=>w.focused&&w.type==='normal');
                if(ws.length!==1)return null;
                return (await chrome.tabs.query({active:true,windowId:ws[0].id}))[0]?.id};
              const id=await current(), win=(await chrome.tabs.getCurrent()).windowId;
              const report=(await chrome.runtime.sendMessage({kind:'read'})).report;
              const url=chrome.runtime.getURL('options.html#intervention');
              const guard=await chrome.tabs.create({windowId:win,active:false,url});
              const select=async()=>{if(await current()!==id)return false;await chrome.tabs.update(guard.id,{active:true});return true};
              if(!await select())throw Error('initial selection');
              await new Promise(r=>setTimeout(r,400));
              if(await current()!==guard.id)throw Error('loop');
              await chrome.tabs.update(id,{active:true});
              const other=await chrome.windows.create({url:'about:blank',focused:true});
              await new Promise(r=>setTimeout(r,300));
              if(await select())throw Error('wrong window');
              await chrome.windows.remove(other.id);
              return {ms:report.day?.sites['example.com']?.ms,reason:report.reason,id,guard:guard.id}
            }""")
            site.bring_to_front()
            assert site.input_value('textarea')=='unsaved draft'
            assert app.evaluate("""async({id,guard})=>{
              const win=(await chrome.tabs.getCurrent()).windowId;
              const active=async()=> (await chrome.tabs.query({active:true,windowId:win}))[0].id;
              if(await active()!==id)return false;
              await chrome.tabs.update(guard,{active:true});
              if(await active()!==guard)return false;
              await chrome.tabs.update(id,{active:true});
              const old=await active();
              await chrome.tabs.update((await chrome.tabs.getCurrent()).id,{active:true});
              if(await active()===old)return false;
              return (await chrome.runtime.getContexts({tabIds:[guard]})).length===1
            }""",result)
            print('draft, reuse, switch and window race passed',result,flush=True)
        finally:ctx.close()
if __name__=='__main__':
    with sync_playwright() as pw:
        for browser in browsers:run(pw,browser)
