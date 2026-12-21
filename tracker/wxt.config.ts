import { defineConfig } from 'wxt';
export default defineConfig({
  manifest: {
    name:'InternetReceipt',
    description:'Your internet, itemized. Track browsing time, discover your internet personality, set website budgets and stay focused. Privately.',
    version:'0.6.1',
    minimum_chrome_version:'120',
    permissions:['tabs','idle','storage','alarms','favicon'],
    optional_permissions:['notifications'],
    incognito:'not_allowed',
    icons:{16:'assets/icon-16.png',32:'assets/icon-32.png',48:'assets/icon-48.png',128:'assets/icon-128.png'},
    action:{default_title:'InternetReceipt',default_icon:{16:'assets/icon-16.png',32:'assets/icon-32.png',48:'assets/icon-48.png',128:'assets/icon-128.png'}},
    content_security_policy:{extension_pages:"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"}
  },
  vite:()=>({build:{target:'chrome120'}}),
});
