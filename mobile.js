// The phone layout owns its DOM. It never registers page-swipe or scroll effects.
const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const money = amount => '₹'+amount.toLocaleString('en-IN');
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const rental = games.filter(g=>g.rent);
const chosen = new Set();
const panel=$('#panel'), shelf=$('#shelf'), viewer=$('#viewer'), enquiry=$('#enquiry');
let order;
const photo = g => '<img loading="lazy" decoding="async" src="'+media[g.id]+'" alt="'+esc(g.alt||'')+'">';
let plan=0, theme=0, filter='', collection=[], visible=[], activeGame=0;
// One history entry per open sheet lets Android Back dismiss the top layer.

const show = dialog => {
  if(dialog.open)return;
  dialog.showModal();
  history.pushState({sheet:dialog.id},'');
};
function dismiss(dialog){
  if(history.state?.sheet===dialog.id)history.back();
  else dialog.close();
}
window.addEventListener('popstate',event=>{
  const current=all('dialog[open]');
  if(current.length>0&&(!event.state?.sheet||current.some(d=>d.id===event.state.sheet)))current.at(-1).close();
  else if(event.state?.sheet){
    const d=document.getElementById(event.state.sheet);
    if(d instanceof HTMLDialogElement)d.showModal();
  }
});
const move = (node,amount) => node.scrollTo({left:amount,behavior:reduced.matches?'instant':'smooth'});
const animate = node => {
  if(!reduced.matches)node.animate([{transform:'translateY(5px) scale(.97)'},{transform:'none'}],{duration:230,easing:'ease-out'});
};
$('#pad img').src=pad;
$('#pad').onclick=()=>{
  theme=(theme+1)%3;
  $('#home').dataset.theme=theme;
  $('meta[name="theme-color"]').content=['#050b4f','#480603','#050509'][theme];
  animate($('#pad'));
};
$('#menu').onclick=()=>show(panel);
for(const d of all('dialog')){
  d.addEventListener('cancel',e=>{e.preventDefault();dismiss(d)});
  d.addEventListener('click',e=>{
    if(e.target.closest('[data-close]')||(e.target===d&&e.clientY<d.getBoundingClientRect().top))dismiss(d);
  });
}
const plansNode=$('#plans');
all('#hardware>img').forEach(img=>img.src=machine);
plans.forEach(([name,price,time,units,pads],i)=>{
  const btn=document.createElement('button');
  btn.innerHTML='<strong>'+name+'</strong><b>'+money(price)+'</b><small>'+time+' · '+units+' PS5 · '+pads+' controller'+(pads>1?'s':'')+'</small>';
  btn.onclick=()=>{choosePlan(i);animate($('#hardware div'))};
  plansNode.append(btn);
});
function choosePlan(i){
  plan=i;
  const [name,price,time,units,pads]=plans[i];
  order?.paint();
  $('#hardware').dataset.plan=i;
  $('#hardware>img:nth-child(2)').hidden=units<2;
  $('#hardware div').className=pads>4?'many':'';
  $('#hardware div').innerHTML=('<img loading="lazy" src="'+pad+'" alt="">').repeat(pads);
  all('#plans button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  $('#bookPlan').textContent='Enquire from '+money(price);
  $('#gamePlan').textContent='Start enquiry · '+money(price);
}
choosePlan(0);
const rail=$('.rail');
rental.forEach((g,i)=>{
  const article=document.createElement('article');
  article.innerHTML='<img loading="lazy" alt="" src="'+shots[i]+'"><h3>'+esc(g.title)+'</h3><button class="pick" data-game="'+g.id+'"></button>';
  article.querySelector('img').style.objectPosition=['50%','72%','77%','77%','81%','71%','65%'][i]+' center';
  rail.append(article);
  const dot=document.createElement('button');
  dot.setAttribute('aria-label','Show '+g.title);
  dot.innerHTML=photo(g);
  dot.onclick=()=>move(rail,article.offsetLeft-rail.firstElementChild.offsetLeft);
  $('#dots').append(dot);
});
const dots=all('#dots button');
function updateGame(){
  const step=rail.children[1].offsetLeft-rail.children[0].offsetLeft;
  activeGame=Math.min(dots.length-1,Math.max(0,Math.round(rail.scrollLeft/step)));
  dots.forEach((b,i)=>b.setAttribute('aria-pressed',i===activeGame));
}
rail.addEventListener('scroll',updateGame,{passive:true});
updateGame();
function syncGames(){
  for(const button of all('.pick')){
    const added=chosen.has(button.dataset.game);
    button.textContent=added?'✓ Added · Remove':'+ Add to session';
    button.setAttribute('aria-pressed',added);
  }
  rental.forEach((g,i)=>dots[i].classList.toggle('added',chosen.has(g.id)));
  order?.paint();
  $('#shelfBook').textContent=chosen.size?'Enquire with '+chosen.size+' game'+(chosen.size===1?'':'s'):'Start enquiry';
  for(const tag of all('[data-rental]'))tag.textContent=chosen.has(tag.dataset.rental)?'✓ Added':'Available to rent';
}
syncGames();
document.addEventListener('click',e=>{
  const game=e.target.closest('[data-game]');
  if(game){
    const id=game.dataset.game;
    chosen.has(id)?chosen.delete(id):chosen.add(id);
    syncGames();
  }
  const a=e.target.closest('a[href^="#"]');
  if(!a||e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  openRoute(a.hash.slice(1));
});
$('#strip').innerHTML=[archive[0],archive[2],archive[1]].map(photo).join('');
function browse(archiveMode){
  collection=archiveMode?archive:games;
  $('#shelfTitle').textContent=archiveMode?'PS Archive':'Game library';
  $('#search').value='';
  $('#filters').replaceChildren();
  $('#shelfBook').hidden=archiveMode;
  const categories=archiveMode?['All',...new Set(archive.map(g=>g.kind))]:['Rental','All','PS5','PS4','PS3','PS2','PS1'];
  filter=categories[0];
  for(const category of categories){
    const b=document.createElement('button');
    b.textContent=category;
    b.onclick=()=>{filter=category;drawGrid()};
    $('#filters').append(b);
  }
  drawGrid();show(shelf);shelf.scrollTop=0;$('#filters').scrollLeft=0;
}
function drawGrid(){
  const q=$('#search').value.trim().toLowerCase();
  for(const b of all('#filters button'))b.setAttribute('aria-pressed',b.textContent===filter);
  visible=collection.filter(g=>(filter==='All'||(filter==='Rental'&&g.rent)||filter===g.kind||filter===g.era)&&g.title.toLowerCase().includes(q));
  $('#grid').innerHTML=visible.map((g,i)=>'<button data-index="'+i+'">'+photo(g)+esc(g.title)+(g.rent?'<small data-rental="'+g.id+'">Available to rent</small>':'<small>'+esc(g.era||g.kind)+'</small>')+'</button>').join('')||'<p>No matches.</p>';
  syncGames();
}
$('#search').oninput=drawGrid;
$('#grid').onclick=e=>{
  const b=e.target.closest('button');
  if(b)detail(Number(b.dataset.index));
};
function detail(i){
  const g=visible[i];
  viewer.innerHTML='<div class="head"><button data-close>Close</button><span>'+(i+1)+' / '+visible.length+'</span><button id="next">Next</button></div>'+photo(g)+'<h3>'+esc(g.title)+'</h3><p>'+esc([g.era,g.credit].filter(Boolean).join(' · '))+'</p>'+
  (g.source?'<a href="'+esc(g.source)+'" target="_blank" rel="noopener noreferrer">View source</a>':'')+
  (g.rent?'<button class="pick" data-game="'+g.id+'"></button><a class="cta" href="#book">Start enquiry</a>':'');
  $('#next').onclick=()=>detail((i+1)%visible.length);
  syncGames();show(viewer);viewer.scrollTop=0;
}
function openRoute(id){
  const open=all('dialog[open]');
  if(open.length&&(id!=='book'||panel.open)){
    for(const d of open)d.close();
    history.replaceState(null,'');
  }
  if(id==='book'){
    order.reset();
    show(enquiry);enquiry.scrollTop=0;return;
  }
  if(id==='games'||id==='archive'){browse(id==='archive');return}
  if(['home','sessions','catalogue','setup-section','finale'].includes(id)){
    history.replaceState(null,'','#'+id);
    document.getElementById(id).scrollIntoView({block:'start'});
  }
}
applyCopy();
order=setupOrder($('#order'),()=>plan,choosePlan,chosen,syncGames);
const route=location.hash.slice(1);
if(route&&route!=='home')openRoute(route);
window.addEventListener('hashchange',()=>openRoute(location.hash.slice(1)||'home'));