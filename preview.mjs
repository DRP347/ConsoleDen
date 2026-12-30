import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import {Store} from './store.mjs';
import {initialShop} from './catalog.mjs';
const db=new DatabaseSync(':memory:');
const setup=new Store({exec(q,...args){const rows=db.prepare(q).all(...args);return {toArray:()=>rows}}});
const settings=structuredClone(initialShop);
settings.extras=[{name:'TV screen',fee:null,max:2},{name:'Racing wheel & pedals',fee:null,max:2}];
settings.slots=[{name:'Morning'},{name:'Afternoon'},{name:'Evening'}];
setup.save('catalog',{id:crypto.randomUUID(),shop:settings,revision:0,note:'Example extras and time windows'},'Deepak');
const seed=setup.snapshot('Deepak');
const asset=file=>Buffer.from(readFileSync(file)).toString('base64');
const shell=readFileSync('demo.html','utf8')
 .replace('CUSTOMER_SOURCE',asset('demo-customer.html'))
 .replace('LOGIN_SOURCE',asset('demo-login.html'))
 .replace('PARTNER_SOURCE',asset('admin.generated.html'))
 .replace('DEMO_SEED',()=>JSON.stringify(seed));
writeFileSync('../ConsoleDen-Preview.html',shell);
