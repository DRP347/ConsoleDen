const liveConfig=/*STORE_DATA*/null;
const {shop,revision}=liveConfig||{shop:initialShop,revision:0};
const plans=shop.plans.map(p=>[p.name,p.price,p.duration,p.units,p.pads]);
const libraryArt=games.filter(g=>g.rent);
const originals=shots.slice();
for(const g of games)g.rent=false;
shop.games.forEach(({name},i)=>{
  let g=games.find(item=>item.title===name);
  if(!g){
    g={id:'new-'+i,title:name,kind:'Rental',era:'PS5',w:640,h:640,credit:'ConsoleDen'};
    media[g.id]=pad;games.push(g);
  }
  g.rent=true;
});
games.filter(g=>g.rent).forEach((g,i)=>shots[i]=originals[libraryArt.indexOf(g)]||media[g.id]);
function applyCopy(){
  const set=(q,v)=>{const el=document.querySelector(q);if(el)el.textContent=v};
  set('.imprint-title',shop.title);
  if(shop.promise!==initialShop.promise)set('.imprint-promise',shop.promise);
  if(shop.cta!==initialShop.cta)set('.hero-bottom .start,.intro .cta',shop.cta);
  const offer=document.querySelector('.offer');
  const low=shop.plans.reduce((a,b)=>a.price<=b.price?a:b);
  if(offer){
    offer.querySelector('p').replaceChildren(shop.title,document.createElement('br'),shop.promise);
    offer.querySelector('div').replaceChildren('From ',Object.assign(document.createElement('b'),{textContent:'₹'+low.price.toLocaleString('en-IN')}),document.createElement('br'),'for '+low.duration);
  }
  if(!phoneMode&&shop.plans.length>4)document.querySelector('#options').style.cssText='max-height:45svh;overflow:auto';
  document.querySelectorAll('.steps>div,.manual>div').forEach((step,i)=>{
    if(shop.steps[i]){
      step.querySelector('h3').textContent=shop.steps[i].name;
      step.querySelector('p').textContent=shop.steps[i].copy;
    }
  });
  set('footer .legal span,footer>p','PS5 rentals · Delivery priced by distance');
  const guide=document.querySelector('#setup-section');
  if(guide&&!guide.querySelector('.guideEnd')){
    guide.insertAdjacentHTML('beforeend','<div class="guideEnd"><span>Delivery priced by distance</span><a href="#book">Plan your session</a></div>');
  }
}
function setupOrder(host,getPlan,setPlan,chosen,notify){
  const demo=location.protocol==='file:'||!document.querySelector('meta[name="consoleden-api"]');
  const cash=v=>'₹'+v.toLocaleString('en-IN');
  const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const price=f=>f===null?'Price on request':f?cash(f)+' each':'Included';
  const $=q=>host.querySelector(q);
  let current=-1,controllers=1,qty=shop.extras.map(()=>0),pending=false,last='',id='',ref='';
  const counter=(i,name)=>`<div class="qty"><button type="button" aria-label="Fewer ${safe(name)}" data-count="${i}" data-inc="-1">−</button><b></b><button type="button" aria-label="More ${safe(name)}" data-count="${i}" data-inc="1">+</button></div>`;
  host.innerHTML=`<form class="wizard">
    <div class="wProgress"><span>01 &nbsp; Setup</span><span>02 &nbsp; Contact</span></div>
    <aside class="wPass"><header>CONSOLEDEN <span>SESSION PASS</span></header>
      <div class="wArt" aria-hidden="true">PS5<img alt="" src="${pad}"></div>
      <div class="wStub"><div><b id="passName"></b><small id="passHint"></small></div><strong id="passPrice" aria-live="polite"></strong></div>
    </aside>
    <section class="wStep">
    <h2>Build your setup<span>.</span></h2>
    <fieldset><legend class="srPlan">Session</legend><div class="wPlans">${shop.plans.map((p,i)=>`<button type="button" data-plan="${i}"><b>${safe(p.name)}</b><span>${safe(p.duration)} · ${cash(p.price)}</span></button>`).join('')}</div></fieldset>
    <input type="hidden" name="city">
    <button class="wLocation" type="button" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span><b id="cityName"></b><small id="cityHint"></small></span><b id="cityAction"></b></button>
    <div class="wRow"><div><b>Controllers</b><small id="padHint"></small></div>${counter(-1,'controllers')}</div>
    ${shop.extras.length?`<details><summary>Extra equipment <span id="extraQty"></span></summary>${shop.extras.map((x,i)=>`<div class="wRow"><div><b>${safe(x.name)}</b><small>${price(x.fee)}</small></div>${counter(i,x.name)}</div>`).join('')}</details>`:''}
    <details><summary>Pick games <span id="gamesQty"></span></summary><div class="wGames">${games.filter(g=>g.rent).map(g=>`<button type="button" data-pick="${g.id}"><img loading="lazy" alt="" src="${media[g.id]}"><span>${safe(g.title)}</span><i></i></button>`).join('')}</div></details>
    <details><summary>Choose a time <span>Optional</span></summary>
    <label>Preferred date<input type="date" name="date"></label>
    ${shop.slots.length?`<label>Time window<select name="slot"><option value="">Flexible</option>${shop.slots.map(s=>`<option>${safe(s.name)}</option>`).join('')}</select></label>`:''}</details>
    <button type="button" class="go" id="continue">Continue</button>
    </section>
    <section class="wStep" hidden>
    <h2>How can we reach you<span>?</span></h2><div id="breakdown"></div><button type="button" id="editSetup">Edit setup</button>
    <label>First name<input required name="name" autocomplete="given-name" maxlength="90" placeholder="Your name"></label>
    <label>Mobile number<input required name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="10-digit number"></label>
    ${shop.questions.map((q,i)=>`<label>${safe(q.name)}${q.required?'':' (optional)'}<input name="answer${i}" maxlength="200" ${q.required?'required':''}></label>`).join('')}
    <details><summary>Add a note <span>Optional</span></summary><input name="notes" aria-label="Your note" placeholder="Special requests or delivery details" maxlength="360"></details>
    <button class="go" type="submit">${demo?'Save demo enquiry':'Check availability'}</button>
    <small>${demo?'Demo only. This stays in the preview.':safe(shop.followup)}</small>
    </section>
    <p role="alert"></p></form><div id="done" hidden role="status"></div>`;
  const form=$('form'),f=form.elements,submit=$('[type=submit]'),steps=host.querySelectorAll('.wStep');
  function values(){
    return {revision,plan:current,controllers,extras:shop.extras.flatMap((x,i)=>qty[i]?[{name:x.name,quantity:qty[i]}]:[]),
      games:games.filter(g=>chosen.has(g.id)).map(g=>g.title),city:f.city.value,date:f.date.value,slot:f.slot?.value||'',
      notes:f.notes.value.trim(),answers:shop.questions.map((q,i)=>f['answer'+i].value.trim()),name:f.name.value.trim(),phone:f.phone.value.trim()};
  }
  function paint(){
    const i=getPlan(),p=shop.plans[i];
    if(i!==current){current=i;controllers=p.pads;}
    const d=values(),q=quoteFor(shop,d);
    $('#passName').textContent=p.name+' · '+p.duration;
    host.querySelectorAll('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.plan===i));
    $('#passPrice').textContent=(q.needsQuote||!d.city?'From ':'')+cash(q.price);
    $('#passHint').textContent=p.units+' PS5 · '+controllers+' controller'+(controllers===1?'':'s')+(chosen.size?' · '+chosen.size+' games':'');
    $('#cityName').textContent=d.city||'Where are you playing?';
    $('#cityAction').textContent=d.city?'Change':'Choose';
    $('#cityHint').textContent=!d.city?'Choose any place · Delivery by distance':q.delivery===null?'Delivery quote after a distance check':(q.km!=null&&q.rule.rate?q.km+' km · ':'')+(q.delivery?'Delivery +'+cash(q.delivery):'Delivery included');
    $('#padHint').textContent=p.pads+' included'+(p.max>p.pads?' · Extra '+(p.fee===null?'on request':cash(p.fee)):'');
    host.querySelectorAll('.qty').forEach((group,n)=>{
      const i=n-1,count=n?qty[i]:controllers,max=n?shop.extras[i].max:p.max;
      group.querySelector('b').textContent=count;
      group.firstElementChild.disabled=count<=(n?0:1);group.lastElementChild.disabled=count>=max;
    });
    host.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',chosen.has(b.dataset.pick)));
    $('#gamesQty').textContent=chosen.size?chosen.size+' selected':'Optional';
    const n=qty.reduce((a,b)=>a+b,0);
    if($('#extraQty'))$('#extraQty').textContent=n?n+' selected':'Optional';
    $('#breakdown').innerHTML=q.lines.map(l=>`<div><span>${l.quantity>1?l.quantity+' × ':''}${safe(l.name)}</span><b>${l.fee===null?'On request':cash(l.fee*l.quantity)}</b></div>`).join('')+'<small>'+safe([d.city,d.date||'Flexible date',d.slot,d.controllers+' controller'+(d.controllers===1?'':'s'),...d.games].filter(Boolean).join(' · '))+'</small>';
  }
  function step(n){
    steps.forEach((s,i)=>{s.hidden=i!==n;s.querySelectorAll('input,select').forEach(x=>x.disabled=i!==n)});
    form.dataset.step=n;
    if(phoneMode)host.closest('dialog').scrollTop=0;
    else if(!host.closest('[hidden]'))window.scrollTo({top:0,behavior:'instant'});
  }
  function reset(){
    form.hidden=false;$('#done').hidden=true;f.date.min=new Date(Date.now()+330*60000).toISOString().slice(0,10);
    paint();step(0);
  }
  attachPlaces(host,shop,name=>{f.city.value=name;paint()});
  form.addEventListener('change',paint);
  form.oninput=e=>{e.target.setCustomValidity('');$('[role=alert]').textContent=''};
  form.onclick=e=>{
    const b=e.target.closest('button');if(!b||pending)return;
    if(b.hasAttribute('data-plan')){setPlan(+b.dataset.plan);paint()}
    if(b.id==='continue'&&!f.city.value){$('.wLocation').click();return}
    if(b.hasAttribute('data-count')){
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.wPass img').animate([{transform:'translateY(-6px) rotate(5deg)'},{transform:'none'}],{duration:240});
      const i=+b.dataset.count;
      if(i<0)controllers+=+b.dataset.inc;else qty[i]+=+b.dataset.inc;
      paint();
    }
    if(b.dataset.pick){
      const key=b.dataset.pick;chosen.has(key)?chosen.delete(key):chosen.add(key);notify();paint();
    }
    if(b.id==='continue'&&!f.date.validity.valid)f.date.closest('details').open;
    if(b.id==='continue'&&form.reportValidity()){paint();step(1);f.name.focus({preventScroll:true})}
    if(b.id==='editSetup')step(0);
  };
  form.onsubmit=async e=>{
    e.preventDefault();if(pending)return;
    if(!steps[0].hidden){$('#continue').click();return}
    const d=values();
    if(!d.name)f.name.setCustomValidity('Enter your name.');
    if(!/^(91)?[6-9]\d{9}$/.test(d.phone.replace(/[+ -]/g,'')))f.phone.setCustomValidity('Enter a 10-digit Indian mobile number.');
    for(const [i,q] of shop.questions.entries())if(q.required&&!d.answers[i])f['answer'+i].setCustomValidity('Please answer this question.');
    if(!form.reportValidity())return;
    const fingerprint=JSON.stringify(d);
    if(last!==fingerprint){last=fingerprint;id=crypto.randomUUID();ref=''}
    const original=submit.textContent;
    pending=submit.disabled=true;submit.textContent='Sending…';
    try{
      if(!ref&&demo){window.demoEnquiry?.({...d,id});ref='Demo'}
      if(!ref){
        const res=await fetch('/api/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...d,id})});
        if(!res.ok)throw Error(res.status===400?await res.text():'Could not send. Please try again.');
        ref=(await res.json()).reference;
        if(!ref)throw Error('Missing receipt. Try again.');
      }
      form.hidden=true;$('#done').hidden=false;
      $('#done').innerHTML=`<h2>${demo?'Demo saved.':'Enquiry sent.'}</h2><p>${demo?'Open Rental requests in the partner preview. No live request was sent.':safe(shop.followup)}</p><small>Reference · ${safe(ref)}</small><button type="button" class="go">Done</button>`;
      $('#done button').onclick=()=>{reset();if(phoneMode)host.closest('dialog').querySelector('[data-close]').click();else document.querySelector('#bar .brand').click()};
      $('#done button').focus();
    }catch(err){$('[role=alert]').textContent=err instanceof TypeError?'Check your connection and retry.':err.message}
    finally{pending=submit.disabled=false;submit.textContent=original}
  };
  reset();return {reset,paint};
}
