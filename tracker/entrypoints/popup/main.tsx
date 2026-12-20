import { createRoot } from 'react-dom/client';
import { App } from '../../src/ui';
import '../../src/app.css';
import '../../src/personal.css';
import '../../src/interaction.css';
// The popup is a separate native surface. Its dismissal does not always change
// the active tab or window, so signal the worker through the port lifetime.
const lifecycle=chrome.runtime.connect({name:'popup-lifecycle'});
let connected=true;
lifecycle.onDisconnect.addListener(()=>{connected=false;void chrome.runtime.lastError;});
window.addEventListener('pagehide',()=>{
  if(connected)lifecycle.disconnect();
  // A suspended worker may already have disconnected the port. Use a single
  // dismissal message if the popup outlived that connection.
  else void chrome.runtime.sendMessage({kind:'popupClosed'}).catch(()=>{});
},{once:true});
createRoot(document.getElementById('root')!).render(<App popup={true}/>);
