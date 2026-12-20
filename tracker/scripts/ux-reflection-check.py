"""Focused reflection-editor review in disposable, offline Brave with fictional records."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import json, os
ROOT=Path(__file__).resolve().parents[1]
DIST=Path(os.environ.get('IR_UX_DIST',ROOT/'.output/ux-phase-dh/chrome-mv3')).resolve()
REVIEW=ROOT/'review/ux-phase-dh/reflection';REVIEW.mkdir(exist_ok=True)
BASELINE=os.environ.get('IR_REFLECTION_BASELINE')=='1'
BROWSER='/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
def button(p,name):return p.get_by_role('button',name=name,exact=True)
with TemporaryDirectory(prefix='ir-reflection-') as temp,sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context(temp,executable_path=BROWSER,headless=True,offline=True,viewport={'width':1180,'height':1000},ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}','--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND'])
 try:
  ctx.set_default_timeout(6000)
  manager=ctx.new_page();manager.goto('chrome://extensions/')
  item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for();root=f"chrome-extension://{item.get_attribute('id')}/";manager.close()
  app=ctx.new_page();errors=[];app.on('pageerror',lambda e:errors.append(str(e)))
  app.goto(root+'options.html');button(app,'Start tracking').click();button(app,'Pause').click();button(app,'Resume').wait_for();app.evaluate(SEED);app.reload();button(app,'Receipt').click();button(app,'+ Add a reflection').click()
  editor=app.get_by_role('textbox',name='Daily reflection');expect(editor).to_be_focused()
  def face():return editor.evaluate('n=>{const s=getComputedStyle(n);return {outline:s.outlineStyle,outlineWidth:s.outlineWidth,borderTop:s.borderTopWidth,borderLeft:s.borderLeftWidth,borderBottom:s.borderBottomColor,background:s.backgroundImage,height:n.getBoundingClientRect().height}}')
  initial=face();editor.scroll_into_view_if_needed()
  if BASELINE:
   app.locator('.paper-reflections').screenshot(path=str(REVIEW/'before.png'))
   (REVIEW/'before.json').write_text(json.dumps(initial,indent=2));print('Captured original focused reflection editor');
  else:
   assert initial['outline']=='none',initial
   assert initial['borderTop']=='0px' and initial['borderLeft']=='0px',initial
   assert initial['background']!='none',initial
   for theme in ['light','dark']:
    app.emulate_media(color_scheme=theme)
    for width in [1180,360,320]:
     app.set_viewport_size({'width':width,'height':1000});editor.scroll_into_view_if_needed()
     assert app.evaluate('document.documentElement.scrollWidth<=innerWidth')
     app.locator('.paper-reflections').screenshot(path=str(REVIEW/(theme+'-'+str(width)+'.png')))
   app.set_viewport_size({'width':1180,'height':1000});app.locator('.private-receipt-col>.paper').screenshot(path=str(REVIEW/'receipt-context.png'))
   editor.fill('Fictional first line\nSecond line\n'+'A longer private reflection. '*16)
   assert editor.evaluate('n=>n.scrollHeight<=n.clientHeight+2||getComputedStyle(n).overflowY==="auto"')
   app.set_viewport_size({'width':1180,'height':1000})
   editor.press('Control+Enter');expect(app.locator('.paper-reflections .writing-status').first).to_have_text('✓ Saved')
   edit=button(app.locator('.paper-reflections'),'Edit');expect(edit).to_be_focused();edit.click();expect(editor).to_be_focused()
   app.emulate_media(forced_colors='active');expect(editor).to_be_focused()
   assert editor.evaluate('n=>getComputedStyle(n).outlineStyle')=='solid'
   app.locator('.paper-reflections').screenshot(path=str(REVIEW/'forced-colours.png'))
   app.emulate_media(forced_colors='none',reduced_motion='reduce')
   editor.press('Escape');expect(edit).to_be_focused();assert not errors,errors
   (REVIEW/'results.json').write_text(json.dumps({'browser':ctx.browser.version,'before':json.loads((REVIEW/'before.json').read_text()),'after':initial,'checks':'Daily reflection focus, quiet writing area, 320/360/1180 containment in light/dark, long text, multiline save, focus return, forced colours, reduced motion and Escape','pageErrors':errors},indent=2))
   print('Reflection checks passed')
 finally:ctx.close()
