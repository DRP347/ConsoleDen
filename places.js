function attachPlaces(host,shop,select){
  const marks={
    Daman:'M5 40q6 -4 12 0t12 0t12 0t12 0t12 0M17 34h26l-4-23H22zM20 20h21M25 11V6h11v5M10 33h46M50 10v14m-7-7h14',
    Vapi:'M4 39h56M10 39V24l13-8v8l13-8v8l13-8v23M14 19V7h6v8m-4 15h5m7 0h5m7 0h5M52 38l2-32h4l1 32',
    Silvassa:'M6 36h52M19 36V26H8l7-11h-4l8-11 8 11h-4l7 11H19m26 10V23H34l7-10h-4l8-10 8 10h-4l7 10H45M13 43h19m6 0h8',
    Valsad:'M4 40h56M24 40q5-13 1-26m-15 8q2-10 15-8-8-10-15-5m15 5q1-12 13-10m-13 10q8-7 18 0m-18 0q10 0 11 11M39 33a8 8 0 1 1 16 0M5 33h10m18 0h27',
    Navsari:'M5 40h54M12 40V21h40v19M9 21l23-15 23 15M20 40V27m8 13V27m8 13V27m8 13V27',
    Surat:'M4 31h56M16 41V5m32 36V5M5 26Q14 20 16 6q16 39 32 0 2 14 11 20M23 19v12m9-5v5m9-12v12M4 40h6m13 0h18m12 0h7'
  };
  const trigger=host.querySelector('.wLocation');
  const box=document.createElement('dialog');
  box.id='places';box.setAttribute('aria-labelledby','where');
  box.innerHTML=`<button type="button" class="xPlace" aria-label="Close places">×</button><h2 id="where">Pick your place<span>.</span></h2>
    <input type="search" maxlength="80" aria-label="Search or enter a place" placeholder="Type any city, area or PIN code" autocomplete="off" autofocus>
    <p></p><button type="button" class="usePlace" hidden></button><h3>Popular places</h3><div class="citiesList"></div>`;
  host.append(box);
  const field=box.querySelector('input'),other=box.querySelector('.usePlace'),grid=box.querySelector('.citiesList');
  const rule=shop.delivery;
  box.querySelector('p').textContent=rule?.rate?'From '+rule.origin+' · ₹'+rule.rate+'/km'+(rule.included?' after '+rule.included+' km':'')+'. We confirm the route before booking.':'Delivery depends on distance. We’ll confirm the charge before you book.';
  function close(){if(phoneMode&&history.state?.sheet===box.id)history.back();else box.close()}
  function pick(value){select(value);close()}
  function render(){
    const query=field.value.trim(),key=query.toLowerCase();
    grid.replaceChildren();
    const rows=shop.areas.filter(a=>a.name.toLowerCase().includes(key));
    box.querySelector('h3').textContent=rows.length?(query?'Matches':'Popular places'):'';
    for(const area of rows){
      const b=document.createElement('button');
      b.type='button';
      b.innerHTML=`<svg aria-hidden="true" viewBox="0 0 64 48"><path d="${marks[area.name]&&Object.hasOwn(marks,area.name)?marks[area.name]:'M32 43S15 26 15 18a17 17 0 0 1 34 0c0 8-17 25-17 25M39 18a7 7 0 1 1-14 0 7 7 0 1 1 14 0'}"/></svg>`;
      b.append(area.name);
      b.onclick=()=>pick(area.name);
      grid.append(b);
    }
    other.hidden=!validPlace(query)||rows.some(a=>a.name.toLowerCase()===key);
    other.textContent='Use “'+query+'”';
    other.onclick=()=>pick(query);
    field.onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      e.preventDefault();
      if(!other.hidden)other.click();else grid.firstElementChild?.click();
    };
  }
  field.oninput=render;
  trigger.onclick=()=>{
    field.value='';render();box.showModal();field.focus();
    if(phoneMode)history.pushState({sheet:box.id},'');
  };
  box.querySelector('.xPlace').onclick=close;
  box.oncancel=e=>{e.preventDefault();close()};
  box.onclick=e=>{e.stopPropagation();if(e.target===box&& !box.matches(':hover'))close()};
}
