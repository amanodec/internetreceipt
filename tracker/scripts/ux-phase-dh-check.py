"""Focused D+H presentation checks; disposable offline profile, fictional values only."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import os
import json

ROOT=Path(__file__).resolve().parents[1]
DIST=Path(os.environ.get('IR_UX_DIST',ROOT/'.output/ux-phase-dh/chrome-mv3')).resolve()
REVIEW=ROOT/'review/ux-phase-dh'; REVIEW.mkdir(parents=True,exist_ok=True)
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
def button(p,name):return p.get_by_role('button',name=name,exact=True)
def capture(p,name):p.screenshot(path=str(REVIEW/(name+'.png')),animations='disabled')
def fits(p):assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),'horizontal overflow'
AUDIT="""() => {
 const send=chrome.runtime.sendMessage.bind(chrome.runtime);
 window.dh={kinds:[],failRule:false,failValuation:false,focus:null};
 chrome.runtime.sendMessage=async(c,...args)=>{
  dh.kinds.push(c.kind);
  if(c.kind==='rule'&&dh.failRule)return {ok:false,error:'stale'};
  if(c.kind==='valuationSet'&&dh.failValuation)return {ok:false,error:'quota'};
  const r=await send(c,...args);
  if(c.kind==='read'&&r.ok&&dh.focus)r.report.focus=structuredClone(dh.focus);
  return r;
 };
}"""
RUNNING="""(mode) => {
 const now=Date.now(),end=now+1000;
 const s={id:crypto.randomUUID(),revision:1,mode,phase:'focus',paused:false,focusMs:60000,breakMs:300000,anchor:now-59000,elapsed:0,breakElapsed:0,deadline:mode==='timed'?end:null,watermark:now,policy:'timer',listCount:0,startedDate:window.today,dates:[window.today],browsingMs:0,audioMs:0,opens:0,blocks:0,lastBlockedKey:null,recordingAvailable:true,attributionStopped:false,partial:false,intention:'Finish a fictional draft'};
 dh.focus={badge:true,sound:false,autoOpen:false,session:s,slip:null,completion:null};window.running=structuredClone(s);
 window.dispatchEvent(new Event('focus'));
}"""
FINISHED="""(kind) => {
 const s=window.running,at=Date.now();
 const slip={id:s.id,finishedAt:at,mode:s.mode,plannedMs:s.focusMs,elapsedMs:s.focusMs,early:kind==='early',delayed:kind==='delayed',browsingMs:kind==='unavailable'?null:0,audioMs:0,opens:0,blocks:0,partial:false,breakMs:300000,breakUsed:false,dates:[window.today],intention:s.intention,reflection:null};
 // The incoming time must match the deadline last shown for a timed witness.
 if(s.mode==='timed'&&kind==='timed')slip.finishedAt=s.deadline;
 dh.focus.session=null;dh.focus.slip=slip;dh.focus.completion=s.mode==='timed'?{id:s.id,phase:'focus',finishedAt:slip.finishedAt,delayed:kind==='delayed',popupAttempted:true,chimePending:false,dates:[window.today]}:null;
 window.dispatchEvent(new Event('focus'));
}"""
with TemporaryDirectory(prefix='ir-ux-dh-') as temp, sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context(temp,executable_path=BROWSER,headless=True,offline=True,viewport={'width':1180,'height':920},color_scheme='light',ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}','--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND'])
 try:
  ctx.set_default_timeout(6000)
  manager=ctx.new_page();manager.goto('chrome://extensions/')
  item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
  root=f"chrome-extension://{item.get_attribute('id')}/";manager.close()
  app=ctx.new_page();errors=[];app.on('pageerror',lambda e:errors.append(str(e)))
  app.goto(root+'options.html');button(app,'Start tracking').click();button(app,'Pause').click();button(app,'Resume').wait_for();app.evaluate(SEED);app.reload();app.locator('.overview-grid').wait_for();app.evaluate(AUDIT)
  app.evaluate("window.today=null;chrome.runtime.sendMessage({kind:'read'}).then(r=>window.today=r.report.today)")
  button(app,'Settings').click();button(app,'Website controls').click()
  app.get_by_role('textbox',name='Add a website').fill('example.com');button(app,'Configure').click()
  dialog=app.get_by_role('dialog',name='Site controls');expect(button(dialog,'Cancel')).to_be_focused()
  dialog.get_by_label('Daily time budget',exact=True).check();dialog.get_by_label('Whole minutes per day').fill('15')
  dialog.get_by_role('textbox',name='Private note',exact=False).fill('Fictional private note')
  app.evaluate('dh.failRule=true');button(dialog,'Save').click()
  expect(dialog.get_by_role('alert')).to_contain_text('Note saved. The rule couldn’t be saved.')
  expect(dialog.get_by_label('Whole minutes per day')).to_have_value('15');capture(app,'partial-note-rule')
  app.evaluate('dh.failRule=false');button(dialog,'Save').click();expect(dialog).not_to_be_visible()
  button(app,'Receipt').click();button(app,'What would this time be worth?').click()
  app.get_by_role('textbox',name='Hourly rate',exact=False).fill('25.00');app.evaluate('dh.failValuation=true');button(app,'Save rate').click()
  expect(app.get_by_role('textbox',name='Hourly rate',exact=False)).to_have_value('25.00');expect(button(app,'Save rate')).to_be_visible()
  capture(app,'valuation-failed-save');app.evaluate('dh.failValuation=false');button(app,'Save rate').click();expect(app.get_by_role('article',name='Hypothetical time valuation')).to_be_visible()
  # Explicit daily writing focus, composition, confirmed save and return.
  button(app,'+ Add a reflection').click();editor=app.get_by_role('textbox',name='Daily reflection');expect(editor).to_be_focused()
  editor.fill('First line\nSecond line');editor.press('Control+Enter')
  expect(app.locator('.paper-reflection-text').first).to_have_text('First line\nSecond line')
  expect(app.locator('.paper-reflections .writing-status').first).to_have_text('✓ Saved')
  expect(button(app.locator('.paper-reflections'),'Edit')).to_be_focused()
  # Intentional Edit/Cancel must return to this entry, without affecting the Focus question.
  button(app.locator('.paper-reflections'),'Edit').click();expect(editor).to_be_focused();editor.press('Escape');expect(button(app.locator('.paper-reflections'),'Edit')).to_be_focused()
  # Reminder saved schedule versus unsaved input, independent of paused state.
  button(app,'Settings').click();button(app,'Receipts & reminders').click();app.get_by_label('Reminder time').fill('21:35')
  expect(app.locator('.reminder-draft')).to_contain_text('Unsaved time: 21:35');expect(app.locator('.reminder-draft')).to_contain_text('Saved schedule: 22:00')
  button(app,'Data & privacy').click();expect(app.get_by_role('heading',name='Tracking diagnostics')).to_be_visible()
  app.get_by_label('Collect tracking diagnostics').click();expect(app.get_by_label('Collect tracking diagnostics')).to_be_checked();button(app,'Refresh report').click();expect(app.get_by_text('Report refreshed.',exact=True)).to_be_visible()
  button(app,'Clear diagnostics').click();expect(app.get_by_text('Diagnostics cleared.',exact=True)).to_be_visible()
  app.get_by_label('Collect tracking diagnostics').click();expect(app.get_by_text('Diagnostics disabled and erased.',exact=True)).to_be_visible()
  button(app,'Focus').click();app.get_by_role('radio',name='Custom',exact=True).check();expect(app.get_by_label('Focus minutes (1–1,440)')).to_be_visible()
  app.get_by_role('radio',name='Until I finish',exact=True).check();expect(app.get_by_label('Focus minutes (1–1,440)')).not_to_be_visible();expect(app.get_by_label('Break minutes (0–120, 0 = none)')).to_be_visible()
  expect(app.get_by_role('radio',name='Block distractions')).to_be_disabled()
  capture(app,'focus-paused-setup')
  # UI report fixtures deliberately avoid running or mutating a real timer.
  app.bring_to_front();assert app.evaluate('document.hasFocus()')
  app.evaluate(RUNNING,'timed');app.locator('.focus-clock').wait_for()
  app.wait_for_timeout(1050);app.evaluate(FINISHED,'timed')
  expect(app.locator('.focus-paper')).to_have_attribute('data-ending','surface')
  assert app.get_by_role('textbox',name='What did you accomplish? (optional)').evaluate('n=>n!==document.activeElement')
  expect(app.locator('.focus-paper')).to_contain_text('No browsing recorded')
  # Freeze only for a review frame; ordinary CSS animation completes at 420 ms.
  app.locator('.focus-paper').evaluate("n=>{for(const a of n.getAnimations({subtree:true})){a.pause();a.currentTime=200}}")
  app.screenshot(path=str(REVIEW/'focus-witnessed.png'))
  app.keyboard.press('Tab');expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','surface')
  before=app.evaluate('dh.kinds.length');app.evaluate("window.dispatchEvent(new Event('focus'))");app.wait_for_timeout(100)
  repeated=app.evaluate('dh.kinds.slice('+str(before)+')');assert repeated==['read','focusViewed'],repeated;expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','surface')
  capture(app,'focus-still')
  for mode in ['early','delayed','unavailable']:
   app.evaluate(RUNNING,'timed');app.locator('.focus-clock').wait_for();app.evaluate(FINISHED,mode)
   expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','surface')
   if mode=='unavailable':expect(app.locator('.focus-paper')).to_contain_text('Browsing unavailable')
  app.evaluate(RUNNING,'open');app.locator('.focus-clock').wait_for();app.evaluate(FINISHED,'open')
  expect(app.locator('.focus-paper')).to_have_attribute('data-ending','divider');app.wait_for_timeout(180)
  expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','divider')
  for media in ['reduce','forced']:
   app.emulate_media(reduced_motion='reduce' if media=='reduce' else 'no-preference',forced_colors='active' if media=='forced' else 'none')
   app.evaluate(RUNNING,'timed');app.locator('.focus-clock').wait_for();app.wait_for_timeout(1050);app.evaluate(FINISHED,'timed')
   expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','surface');capture(app,'focus-'+media)
  app.emulate_media(reduced_motion='no-preference',forced_colors='none')
  # Still end on later return, and containment on both interface stocks.
  button(app,'Overview').click();button(app,'Focus').click();expect(app.locator('.focus-paper')).not_to_have_attribute('data-ending','surface')
  for theme in ['light','dark']:
   app.emulate_media(color_scheme=theme)
   for width in [1180,760,360,320]:
    app.set_viewport_size({'width':width,'height':920});fits(app)
    if width in [1180,320]:capture(app,'focus-'+theme+'-'+str(width))
  assert not errors,errors
  (REVIEW/'results.json').write_text(json.dumps({'browser':ctx.browser.version,'checks':'partial note/rule, failed valuation, writing focus, reminder draft, diagnostics, paused setup, timed witness, replay fencing, still early/delayed/unavailable, open divider, reduced motion, forced colours, later return, 320–1180 containment','repeatReportCommands':repeated,'pageErrors':errors},indent=2))
  print('D+H checks passed',flush=True)
 finally:ctx.close()
