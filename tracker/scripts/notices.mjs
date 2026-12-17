import { readFile, writeFile } from 'node:fs/promises';
const names=['react','react-dom','scheduler','tldts','tldts-core','lucide-react'];
const notices=await Promise.all(names.map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')));
await writeFile('.output/chrome-mv3/THIRD-PARTY-NOTICES.txt',notices.join('\n\n'));
