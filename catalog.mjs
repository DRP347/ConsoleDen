// Shared by the Worker, the partner editor and both public layouts.
// Customer prices are whole rupees. The financial journal continues to use paise.
export const initialShop={
  title:'PS5 rentals.',promise:'We deliver. We set up.',cta:'See sessions & prices',
  followup:'We’ll call to confirm your setup, price and delivery.',
  plans:[
    {name:'Solo Gaming',price:799,duration:'3 hours',units:1,pads:1,max:4,fee:null},
    {name:'Four-Player Party',price:1799,duration:'4 hours',units:1,pads:4,max:4,fee:null},
    {name:'Multi-Console Event',price:4799,duration:'6 hours',units:2,pads:8,max:8,fee:null},
    {name:'Monthly Rental',price:15000,duration:'30 days',units:1,pads:1,max:4,fee:null}
  ],
  areas:[{name:'Daman',fee:0},{name:'Vapi',fee:0},{name:'Silvassa',fee:0}],
  extras:[],slots:[],questions:[],
  games:['EA Sports FC 26','Mortal Kombat 1','Gran Turismo 7','Spider-Man 2','WWE 2K26','Tekken 8','NBA 2K26'].map(name=>({name})),
  steps:[
    {name:'At your door',copy:'Pick a time and place. We bring the PS5, controllers and cables.'},
    {name:'Ready to play',copy:'We connect the console to your screen, pair the controllers and test the setup.'},
    {name:'All wrapped up',copy:'When your session ends, we come back, pack everything and take it away.'}
  ]
};
export const stages=['New','Contacted','Confirmed','Delivered','Collected','Cancelled'];
export function shopCheck(ok,msg){if(!ok)throw new Error(msg)}
export function cleanShop(s){
  function str(x,len=42){
    shopCheck(typeof x==='string'&&x.trim()&&x.length<=len&&!/[<>\u0000-\u001f]/.test(x),'Use plain text, up to '+len+' characters.');
    return x.trim();
  }
  function num(x,min=0,max=10000000){
    shopCheck(Number.isInteger(x)&&x>=min&&x<=max,'Enter a whole number from '+min+' to '+max+'.');return x;
  }
  const fee=x=>x===null?null:num(x);
  function group(k,min,max,extra=()=>({})){
    const rows=s[k];
    shopCheck(Array.isArray(rows)&&rows.length>=min&&rows.length<=max,'Keep '+min+' to '+max+' '+k+'.');
    const result=rows.map(x=>({name:str(x.name,k==='questions'?80:k==='areas'?20:k==='plans'?32:50),...extra(x)}));
    shopCheck(new Set(result.map(x=>x.name.toLowerCase())).size===rows.length,'Use different names in '+k+'.');
    return result;
  }
  const shop={title:str(s.title,23),promise:str(s.promise,46),cta:str(s.cta,30),followup:str(s.followup,140),
    plans:group('plans',1,12,p=>({price:num(p.price,1),duration:str(p.duration,24),units:num(p.units,1,8),pads:num(p.pads,1,4*p.units),max:num(p.max,p.pads,4*p.units),fee:fee(p.fee)})),
    areas:group('areas',1,24,a=>({fee:fee(a.fee)})),
    extras:group('extras',0,18,e=>({fee:fee(e.fee),max:num(e.max,1,24)})),
    games:group('games',1,80),slots:group('slots',0,12),questions:group('questions',0,5,q=>({required:q.required===true})),
    steps:group('steps',3,3,x=>({copy:str(x.copy,160)}))};
  shopCheck(new TextEncoder().encode(JSON.stringify(shop)).length<28000,'Shorten the catalogue to fit the publish limit.');
  return shop;
}
export function quoteFor(shop,d){
  const p=shop.plans[d.plan];
  shopCheck(Number.isInteger(d.plan)&&p,'Choose a session.');
  const count=d.controllers??p.pads;
  shopCheck(Number.isInteger(count)&&count>=1&&count<=p.max,'Check the controller count.');
  const city=shop.areas.find(x=>x.name===d.city);
  shopCheck(!d.city||city,'Choose a listed city.');
  const lines=[{name:p.name,quantity:1,fee:p.price}];
  const extras=d.extras??[];
  shopCheck(Array.isArray(extras)&&extras.length<=shop.extras.length,'Check the extras.');
  const seen=new Set();
  for(const entry of extras){
    const match=shop.extras.find(x=>x.name===entry?.name);
    shopCheck(match&&!seen.has(match.name)&&Number.isInteger(entry.quantity)&&entry.quantity>0&&entry.quantity<=match.max,'Check the extra quantities.');
    seen.add(match.name);
    lines.push({name:match.name,quantity:entry.quantity,fee:match.fee});
  }
  if(count>p.pads)lines.push({name:'Extra controller',quantity:count-p.pads,fee:p.fee});
  if(city&&city.fee!==0)lines.push({name:'Delivery to '+city.name,quantity:1,fee:city.fee});
  return {controllers:count,units:p.units,lines,price:lines.reduce((n,l)=>n+(l.fee??0)*l.quantity,0),needsQuote:lines.some(l=>l.fee===null)};
}
