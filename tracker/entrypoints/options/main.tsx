import { createRoot } from 'react-dom/client';
import { App } from '../../src/ui';
import '../../src/app.css';
import '../../src/personal.css';
createRoot(document.getElementById('root')!).render(<App popup={false}/>);
