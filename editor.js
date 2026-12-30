const sections={
 plans:['Sessions','Prices, duration, consoles and controllers'],
 extras:['Extra equipment','Offer a TV, a racing wheel or another add-on'],
 games:['Game list','Choose which games customers can request'],
 delivery:['Distance pricing','Dispatch point, included distance and rate per km'],
 areas:['Popular places','Quick picks and one-way distances. Customers can enter any place.'],
 slots:['Time windows','Give customers a choice of preferred times'],
 questions:['Enquiry questions','Ask for a detail only when you need it'],
 copy:['Website text','Tagline, main button and enquiry confirmation'],
 steps:['How it works','Explain delivery, setup and collection']
};
const caseref=id=>data.cases.find(c=>c.ref===id);
function settings(){
 const cards=Object.entries(sections).map(([k,[label,hint]])=>row('Settings',label,['delivery','copy'].includes(k)?'Edit':data.shop[k].length,hint,'manage:'+k)).join('');
 return '<div class="grid">'+panel('Website & enquiry form',cards,'wide','','Changes appear on the next page load. Existing quotes stay the same.')+
 panel('Change history',data.changes.slice(0,15).map(c=>row('Activity',c.note,'Review',c.created?c.actor+' · '+stamp(c.created):'Defaults','restore:'+c.revision)).join('')||empty('No changes yet','Each update shows who made it and when.'),'','', 'Restore a previous version of all website settings.')+
 panel('Records',row('Reports','Download records','JSON','Includes customer contact details. Keep the file private.','backup'))+'</div>';
}
function manage(k){
 const [name,hint]=sections[k],list=data.shop[k]||[];
 if(['delivery','copy'].includes(k))return editSetting(k,0);
 drawer(name,'<p class="sub">'+esc(hint)+'</p>'+ (k==='steps'?'':button('Add new','change:'+k+':-1','Plus','button primary'))+
 list.map((x,i)=>row('Settings',x.name,'Edit',k==='plans'?x.duration+' · '+money(x.price*100):k==='areas'&&x.km!=null?x.km+' km':k==='steps'?x.copy:k==='questions'?x.required?'Required':'Optional':x.fee===undefined?'':x.fee===null?'Price on request':money(x.fee*100),'change:'+k+':'+i)).join(''));
}
const configFields={
 origin:['Dispatch point',80],included:['Included km (one way)',0,10000],rate:['₹ per extra km',1,5000],km:['One-way km from dispatch point',0,10000],
 name:['Name',50],price:['Base price in ₹',1,10000000],duration:['Duration, such as 3 hours',24],units:['PS5 consoles',1,8],pads:['Controllers included',1,32],max:['Maximum quantity',1,32],fee:['Price per unit in ₹',0,10000000],copy:['Description',160],
 title:['Rental title',23],promise:['Delivery tagline',46],cta:['Main button',30],followup:['After sending',140]
};
function editSetting(k,i){
 const settings=structuredClone(data.shop),version=data.revision;
 const list=k==='delivery'?null:settings[k],o=k==='delivery'?(settings.delivery||initialShop.delivery):k==='copy'?settings:list[i]||{units:1,pads:1,max:1};
 const keys={plans:['name','duration','price','units','pads','max','fee'],extras:['name','max','fee'],areas:['name','km','fee'],delivery:['origin','included','rate'],steps:['name','copy'],copy:['title','promise','cta','followup'],questions:['name','required']}[k]||['name'];
 const label=sections[k][0];
 const inputs=keys.map(key=>{
   if(key==='required')return '<label>Must answer<select name="required">'+option('no','No',o.required?'yes':'no')+option('yes','Yes',o.required?'yes':'no')+'</select></label>';
   let [txt,min,max]=configFields[key];
   if(key==='fee')txt=k==='plans'?'Each extra controller in ₹':k==='areas'?'Fixed ₹ when distance pricing is off':txt;
   if(key==='max')txt=k==='plans'?'Maximum controllers (4 per PS5)':'Maximum quantity (up to 24)';
   if(key==='name'){
     min={areas:80,plans:32,questions:80}[k]||50;
     if(k==='questions')txt='Question';
   }
   return `<label>${txt}<input name="${key}" ${max?'type="number" inputmode="numeric" min="'+min+'" max="'+(key==='max'&&k==='extras'?24:max)+'" step="1"':'maxlength="'+min+'"'} value="${esc(o[key]??'')}" ${['km','rate','origin','fee'].includes(key)?'placeholder="Optional"':'required'}></label>`;
 }).join('');
 drawer(label,`<form id="itemEditor">${inputs}${k==='delivery'?'<p class="sub">A rate replaces fixed charges. Set distances in Popular places. Other locations get a quote after a route check. Clear the rate to switch back.</p>':keys.includes('fee')?'<p class="sub">Leave the charge blank for a quote. Enter 0 to include it at no extra cost.</p>':''}
 <p class="error" role="alert"></p><button class="button primary" type="submit">Save &amp; publish</button></form>`+
 (i>=0&&list&&k!=='steps'?'<div class="actions">'+(i&&k==='plans'?button('Move to first','moveFirst'):'')+button('Remove from website','removeSetting')+'</div>':'')+
 '<p class="sub">This changes the customer site. Past requests and physical stock stay on record.</p>');
 const form=$('#itemEditor');
 const save=(act,title)=>sendChange('catalog',{shop:cleanShop(settings),revision:version,note:act+' · '+title},form);
 form.onsubmit=e=>{
   e.preventDefault();
   try{
     const next={};
     for(const key of keys){
       const el=form.elements[key];
       next[key]=key==='required'?el.value==='yes':el.type==='number'?(el.value===''?null:el.valueAsNumber):el.value.trim();
     }
     if(k==='delivery'){
       if(settings.delivery?.origin&&settings.delivery.origin!==next.origin&&settings.areas.some(a=>a.km!=null)){
         if(!confirm('Changing dispatch point clears saved distances for new enquiries. Continue?'))return;
         settings.areas.forEach(a=>a.km=null);
       }
       settings.delivery=next;
     }else if(k==='copy')Object.assign(settings,next);
     else list[i<0?list.length:i]=next;
     save(i<0?'Added':'Updated',next.name||label);
   }catch(error){form.querySelector('.error').textContent=error.message}
 };
 const remove=$('[data-do="removeSetting"]');
 if(remove)remove.onclick=()=>{
   if(!confirm('Remove '+o.name+' from the customer site? Older enquiries will keep this item.'))return;
   try{list.splice(i,1);save('Removed',o.name)}catch(err){list.splice(i,0,o);form.querySelector('.error').textContent=err.message}
 };
 const move=$('[data-do="moveFirst"]');
 if(move)move.onclick=()=>{list.unshift(...list.splice(i,1));save('Moved to first',o.name)};
}
function reviewVersion(version){
 const c=data.changes.find(c=>c.revision===version);
 if(!c)return;
 drawer('Review website settings',pair('Updated by',c.actor)+pair('Saved',c.created?stamp(c.created):'Defaults')+
 Object.entries(sections).map(([k,[name]])=>pair(name,k==='delivery'?(c.shop.delivery?.rate?c.shop.delivery.origin+' · '+c.shop.delivery.included+' km included · ₹'+c.shop.delivery.rate+'/km':'Fixed charges or quote'):k==='copy'?c.shop.title+' '+c.shop.promise:c.shop[k].map(x=>x.name+(x.price?' '+money(x.price*100):'')).join(', ')||'None')).join('')+
 '<form id="itemEditor"><p class="error" role="alert"></p><button class="button primary">Restore these settings</button></form>');
 const form=$('#itemEditor');
 form.onsubmit=e=>{e.preventDefault();if(confirm('Replace all current website settings with this version?'))sendChange('catalog',{shop:c.shop,revision:data.revision,note:'Restored version '+version},form)};
}
async function sendChange(kind,payload,form){
 if(form.dataset.pending)return;
 form.dataset.pending='true';
 const input={...payload,id:crypto.randomUUID()};
 try{
   if(sample){
     const saved={...input,created:new Date().toISOString().slice(0,19).replace('T',' '),actor:data.actor};
     if(kind==='catalog'){
       data.shop=input.shop; saved.revision=++data.revision;data.changes.unshift(saved);
     }else{
       saved.version++;data.cases.unshift(saved);
     }
     window.updatePreview?.(data);
   }else{
     const r=await fetch('/admin/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
     if(!r.ok)throw Error(r.status===400?await r.text():'Could not save. Refresh and check your sign-in.');
   }
   $('#detail').close();
   if(sample)render();else await load();
   notice(sample?'Saved in preview only':kind==='catalog'?'Website updated':'Request updated');
 }catch(error){delete form.dataset.pending;form.querySelector('.error').textContent=error.message}
}
function handleCase(id){
 const r=data.enquiries.find(x=>x.id===id),c=caseref(id)||{};
 const input=(label,key,type='text',value='')=>`<label>${label}<input type="${type}" name="${key}" value="${esc(c[key]??value)}" ${type==='number'?'min="0" max="100000000" step="1"':''} maxlength="500"></label>`;
 drawer('Manage request',pair(r.details.name,r.package)+`<form id="itemEditor"><label>Status<select name="status">${stages.map(s=>option(s,s,c.status||'New')).join('')}</select></label>
 <label>Responsible partner<select name="owner">${['',...data.partners].map(s=>option(s,s||'Unassigned',c.owner)).join('')}</select></label>
 <div class="fieldpair">${input('Date','day','date',r.details.date)}${input('Start time (IST)','time','time')}</div>
 ${input('Verified distance in km (one way)','km','number',r.km??'')}
 <p id="routeCost" class="sub"></p>
 ${input('Agreed price in ₹','agreed','number')}
 <p class="sub">This does not record a payment. Use Record payment after receiving money.</p>
 ${input('Internal handoff note','note')}
 <p class="error" role="alert"></p><button class="button primary">Save update</button></form>`);
 const form=$('#itemEditor');
 const rule=r.rule?.rate?r.rule:c.rule?.rate?c.rule:data.shop.delivery;
 const distance=form.elements.km;
 distance.max=10000;
 distance.oninput=()=>{
   const cost=routePrice(rule,distance.value===''?null:Number(distance.value));
   $('#routeCost').textContent=!rule?.rate?'Set a rate in Distance pricing for automatic estimates.':rule.origin+' · ₹'+rule.rate+'/km after '+rule.included+' km'+(cost===null?'':' · Delivery ₹'+cost+' · Estimate ₹'+(r.price-(r.delivery||0)+cost)+' before unpriced extras');
 };
 distance.oninput();
 form.onsubmit=e=>{
   e.preventDefault();
   const change=Object.fromEntries(new FormData(form));
   if(['Confirmed','Delivered'].includes(change.status)&&!(change.owner&&change.day&&change.time)){
     form.querySelector('.error').textContent='Choose a partner, date and time.';return;
   }
   sendChange('case',{...change,km:change.km===''?null:Number(change.km),ref:id,version:c.version||0,agreed:change.agreed===''?null:Number(change.agreed)},form);
 };
}
function handoff(r){
 const c=caseref(r.id);
 return button('Manage request','manageCase:'+r.id)+pair('Status',c?.status||'New')+pair('Partner',c?.owner||'Unassigned')+
 (c?.day?pair('Scheduled',[c.day,c.time].join(' ')):'')+(c?.agreed!=null?pair('Agreed price',money(c.agreed*100)):'')+
 (c?.km!=null?pair('Verified route',c.km+' km'+(c.delivery!=null?' · Delivery ₹'+c.delivery:'')):'')+
 (r.controllers?pair('Setup',r.units+' PS5 · '+r.controllers+' controllers'):'')+
 (r.lines||[]).slice(1).map(x=>pair(x.quantity+' × '+x.name,x.fee===null?'Price on request':money(x.fee*x.quantity*100))).join('')+
 (r.details.slot?pair('Preferred time',r.details.slot):'')+(r.details.answers||[]).filter(x=>x.answer).map(x=>pair(x.name,x.answer)).join('')+
 data.cases.filter(x=>x.ref===r.id).map(x=>pair(stamp(x.created)+' · '+x.actor,[x.status,x.owner,x.note].filter(Boolean).join(' · '))).join('');
}
function backup(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='ConsoleDen-records-'+data.today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
