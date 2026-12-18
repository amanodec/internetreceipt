import { Intervention } from '../../src/intervention';
import { createRoot } from 'react-dom/client';
import { App } from '../../src/ui';
import '../../src/app.css';
import '../../src/personal.css';
createRoot(document.getElementById('root')!).render(location.hash==='#intervention'?<Intervention/>:<App popup={false}/>);
