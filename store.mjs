import {initialShop,stages,quoteFor,cleanShop,routePrice} from "./catalog.mjs";
export const partners = ["Deepak", "Mayur", "Suraj", "Karan"];
const actions = {
  "rental": [
    "Paid rental",
    "wallet",
    "income"
  ],
  "invoice": [
    "Rental earned, payment due",
    "due:ref",
    "income"
  ],
  "collection": [
    "Collect a rental balance",
    "wallet",
    "due:ref"
  ],
  "advance": [
    "Receive a rental advance",
    "wallet",
    "advance:ref"
  ],
  "earnadvance": [
    "Apply advance to earned rental",
    "advance:ref",
    "income"
  ],
  "returnadvance": [
    "Return a rental advance",
    "advance:ref",
    "wallet"
  ],
  "refund": [
    "Refund earned rental income",
    "income",
    "wallet"
  ],
  "offsetadvance": [
    "Settle an unpaid rental with its advance",
    "advance:ref",
    "due:ref"
  ],
  "deposit": [
    "Receive security deposit",
    "wallet",
    "deposit:ref"
  ],
  "returndeposit": [
    "Return security deposit",
    "deposit:ref",
    "wallet"
  ],
  "expense": [
    "Business paid an expense",
    "expense",
    "wallet"
  ],
  "personal": [
    "Partner paid an expense",
    "expense",
    "owed:partner"
  ],
  "repay": [
    "Reimburse a partner",
    "owed:partner",
    "wallet"
  ],
  "invest": [
    "Partner invested money",
    "wallet",
    "capital:partner"
  ],
  "draw": [
    "Partner withdrew money",
    "draw:partner",
    "wallet"
  ],
  "purchase": [
    "Buy equipment",
    "equipment:ref",
    "wallet"
  ],
  "personalgear": [
    "Partner bought equipment personally",
    "equipment:ref",
    "owed:partner"
  ],
  "loss": [
    "Write down equipment value",
    "loss",
    "equipment:ref"
  ],
  "baddebt": [
    "Write off unpaid rental",
    "loss",
    "due:ref"
  ],
  "bill": [
    "Record an unpaid supplier bill",
    "expense",
    "bill:ref"
  ],
  "paybill": [
    "Pay a supplier bill",
    "bill:ref",
    "wallet"
  ],
  "opening": [
    "Opening funds at start of tracking",
    "wallet",
    "opening"
  ],
  "transfer": [
    "Move business funds between holders",
    "otherwallet",
    "wallet"
  ]
};
const categories = ["Delivery", "Games & subscriptions", "Repairs", "Marketing", "Supplies", "Fees", "Other"];
const wallets = ["Cash","Bank",...partners.map(p=>p+" holds")];
const today = () => new Date(Date.now()+19800000).toISOString().slice(0,10);
export class InputError extends Error {}
function check(ok,message) {
  if(!ok) throw new InputError(message);
}
function text(d,key,max=100,required=false) {
  const value=d[key]??"";
  check(typeof value==="string" && value.length<=max && (!required||value.trim()),"Check "+key+".");
  return value.trim();
}
function uuid(id) {
  check(typeof id==="string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id),"Invalid reference.");
  return id.toLowerCase();
}
function validDate(day) {
  const d=new Date(day+"T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
}
function safeOperation(fn){
  try{return fn()}catch(e){throw new InputError(e.message)}
}
function enquiry(d,current){
  const {shop,revision}=current;
  check((d.revision??0)===revision,"Options changed. Reload the page and check the new price.");
  const quote=safeOperation(()=>quoteFor(shop,d));
  const {name,duration}=shop.plans[d.plan];
  const details={name:text(d,"name",90,true),phone:text(d,"phone",20,true),city:text(d,"city",80,true),date:text(d,"date",10),slot:text(d,"slot",50),notes:text(d,"notes",360)};
  check(/^(91)?[6-9]\d{9}$/.test(details.phone.replace(/[+ -]/g,"")),"Check the mobile number.");
  check(!details.date||(validDate(details.date)&&details.date>=today()),"Check date.");
  check(!details.slot||shop.slots.some(x=>x.name===details.slot),"Check your time window.");
  check(Array.isArray(d.games)&&d.games.length<=shop.games.length&&d.games.every(g=>shop.games.some(x=>x.name===g)),"Check games.");
  details.games=[...new Set(d.games)];
  details.answers=shop.questions.map((q,i)=>({name:q.name,answer:text(d.answers||{},i,200,q.required)}));
  return {id:uuid(d.id),package:name,duration,details,revision,...quote};
}
function caseUpdate(d,actor,current){
  const status=text(d,'status',24,true),owner=text(d,'owner',30),note=text(d,'note',500),ref=uuid(d.ref);
  check(stages.includes(status)&&(!owner||partners.includes(owner)),"Check status and partner.");
  check(current.enquiries.some(x=>x.id===ref),"Request no longer available.");
  const prev=current.cases.find(x=>x.ref===ref);
  check((prev?.version??0)===d.version,"Another partner changed this request. Refresh before saving.");
  const date=text(d,'day',10),time=text(d,'time',5);
  check(!date||validDate(date),"Check booking date.");
  check(!time||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time),"Check start time.");
  check(!['Confirmed','Delivered'].includes(status)||(owner&&date&&time),"Choose a partner, date and time to confirm.");
  const agreed=d.agreed??null;
  check(agreed===null||(Number.isInteger(agreed)&&agreed>=0&&agreed<=100000000),"Check the agreed price.");
  const km=d.km??null;
  check(km===null||Number.isInteger(km)&&km>=0&&km<=10000,"Check distance.");
  const request=current.enquiries.find(x=>x.id===ref);
  const rule=request.rule?.rate?request.rule:prev?.rule?.rate?prev.rule:current.shop.delivery;
  return {id:uuid(d.id),ref,km,rule,delivery:routePrice(rule,km),actor,status,owner,note,day:date,time,agreed,version:d.version+1};
}
export function normalizeItem(d) {
  const item={code:text(d,"code",48,true).toLowerCase(),name:text(d,"name",90,true),category:text(d,"category",48,true),
    serial:text(d,"serial",80),location:text(d,"location",90),holder:text(d,"holder",24),
    status:text(d,"status",30),note:text(d,"note",360),version:d.version};
  check(/^[a-z0-9][a-z0-9._-]*$/.test(item.code),"Use letters, numbers, hyphens, underscores or periods for the item ID.");
  check(["Available","Reserved","Rented","In repair","Retired"].includes(item.status),"Select a status.");
  check(!item.holder||partners.includes(item.holder),"Select a partner.");
  check(Number.isSafeInteger(item.version)&&item.version>=0,"Check the item version.");
  return item;
}
function money(d,actor,rows) {
  const id=uuid(d.id),day=text(d,"day",10),kind=text(d,"kind",24),note=text(d,"note",240,true);
  check(validDate(day)&&day<=today(),"Choose today or an earlier date.");
  let e={id,day,kind,note,actor,payment_ref:text(d,"payment_ref"),reverses:null};
  if(kind==="reverse") {
    const original=rows.find(r=>r.id===uuid(d.reverses));
    check(original&&!original.reverses&&day>=original.day,"Choose a valid entry and correction date.");
    const {amount,partner,wallet,category,ref,debit,credit}=original;
    return {...e,amount,partner,wallet,category,ref,debit:credit,credit:debit,reverses:original.id};
  }
  check(Object.hasOwn(actions,kind),"Select an entry type.");
  const raw=String(d.amount);
  check(/^\d{1,9}(\.\d{1,2})?$/.test(raw)&&+raw>0,"Check the amount.");
  e.amount=Math.round(+raw*100);
  const [,dr,cr]=actions[kind],pair=dr+" "+cr;
  e.partner=pair.includes(":partner")?text(d,"partner",20,true):"";
  e.wallet=pair.includes("wallet")?text(d,"wallet",30,true):"";
  e.ref=text(d,"ref",90,pair.includes(":ref")||["refund","rental"].includes(kind)).toLowerCase();
  e.category=dr==="expense"?text(d,"category",60,true):"";
  check(!e.partner||partners.includes(e.partner),"Select a partner.");
  check(!e.wallet||wallets.includes(e.wallet),"Select an account.");
  check(!e.category||categories.includes(e.category),"Select a category.");
  function resolve(k) {
    if(k==="wallet")return e.wallet;
    if(k==="otherwallet"){
      check(wallets.includes(d.destination)&&d.destination!==e.wallet,"Select a different destination.");
      return d.destination;
    }
    return k.replace(":partner",()=>":"+e.partner).replace(":ref",()=>":"+e.ref);
  }
  return {...e,debit:resolve(dr),credit:resolve(cr)};
}
function validateBalances(rows,e) {
  check(!e.reverses||!rows.some(x=>x.reverses===e.reverses),"This entry was already corrected.");
  const byId=new Map(rows.map(x=>[x.id,x]));
  const daily=new Map();
  for(const r of [...rows,e]){
    if(!daily.has(r.day))daily.set(r.day,[0,0,0]);
    const changes=daily.get(r.day);
    for(const [i,account] of [e.debit,e.credit].entries()){
      if(account===r.debit)changes[i]+=r.amount;
      if(account===r.credit)changes[i]-=r.amount;
    }
    if(r.ref===e.ref&&e.ref){
      const type=r.reverses?byId.get(r.reverses)?.kind:r.kind;
      if(["rental","collection","earnadvance","offsetadvance","refund"].includes(type))
        changes[2]+=r.amount*(r.reverses?-1:1)*(type==="refund"?-1:1);
    }
  }
  const running=[0,0,0];
  for(const day of [...daily.keys()].sort()){
    daily.get(day).forEach((v,i)=>running[i]+=v);
    for(const [i,account] of [e.debit,e.credit].entries()){
      const type=account.split(":")[0];
      if(["due","equipment","advance","deposit","bill","owed"].includes(type)){
        const sign=["due","equipment"].includes(type)?1:-1;
        check(running[i]*sign>=0,"Amount exceeds the recorded balance for this date.");
      }
    }
    check(running[2]>=0,"Refund exceeds collected rental payments.");
  }
}
export class Store {
  constructor(sql){
    this.sql=sql;
    sql.exec("CREATE TABLE IF NOT EXISTS records(kind TEXT, id TEXT, body TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(kind,id))");
    sql.exec("CREATE TABLE IF NOT EXISTS items(code TEXT PRIMARY KEY, serial TEXT UNIQUE, body TEXT)");
  }
  rows(kind){
    return this.sql.exec("SELECT created,body FROM records WHERE kind=? ORDER BY rowid DESC",kind).toArray().map(r=>({...JSON.parse(r.body),created:r.created}));
  }
  storefront(){
    const entry=this.sql.exec("SELECT body FROM records WHERE kind='catalog' ORDER BY rowid DESC LIMIT 1").toArray()[0];
    if(!entry)return {shop:initialShop,revision:0};
    const {shop,revision}=JSON.parse(entry.body);
    return {shop,revision};
  }
  snapshot(actor){
    const entries=this.rows("money").sort((a,b)=>b.day.localeCompare(a.day));
    const items=this.sql.exec("SELECT body FROM items ORDER BY code").toArray().map(x=>JSON.parse(x.body));
    return {...this.storefront(),changes:[...this.rows("catalog"),{revision:0,actor:"ConsoleDen",shop:initialShop,note:"Original settings",created:null}],cases:this.rows("case"),actor,today:today(),partners,categories,actions,entries,enquiries:this.rows("request"),items,itemEvents:this.rows("inventory")};
  }
  save(kind,d,actor){
    check(d&&typeof d==="object","Invalid input.");
    check(kind==="request"||partners.includes(actor),"Partner sign-in required.");
    check(["request","money","inventory","catalog","case"].includes(kind),"Unknown operation.");
    const id=uuid(d.id);
    const saved=this.sql.exec("SELECT body FROM records WHERE kind=? AND id=?",kind,id).toArray()[0];
    if(saved&&["catalog","case"].includes(kind)){
      const old=JSON.parse(saved.body);
      check(old.actor===actor,"This reference is already used.");
      return id;
    }
    if(kind==="catalog"||kind==="case"){
      let change;
      if(kind==="catalog"){
        const current=this.storefront();
        check(current.revision===d.revision,"A partner changed these settings. Refresh and try again.");
        change={id,actor,revision:current.revision+1,shop:safeOperation(()=>cleanShop(d.shop)),note:text(d,"note",120,true)};
      }else change=caseUpdate(d,actor,this.snapshot(actor));
      this.sql.exec("INSERT INTO records(kind,id,body) VALUES(?,?,?)",kind,id,JSON.stringify(change));
      return id;
    }
    const rows=kind==="money"?this.rows("money"):[];
    const record=kind==="request"?enquiry(d,this.storefront()):kind==="money"?money(d,actor,rows):{id,actor,...normalizeItem(d)};
    const serialized=JSON.stringify(record);
    const prior=this.sql.exec("SELECT body FROM records WHERE kind=? AND id=?",kind,id).toArray()[0];
    if(prior){
      check(prior.body===serialized,"This reference is already used.");
      return id;
    }
    if(kind==="money")validateBalances(rows,record);
    if(kind==="inventory"){
      const {code,serial,version}=record;
      const existing=this.sql.exec("SELECT body FROM items WHERE code=?",code).toArray()[0];
      check(version===(existing?JSON.parse(existing.body).version:0),version?"Another partner updated this item. Refresh and retry.":"Item ID already in use.");
      if(serial)check(!this.sql.exec("SELECT code FROM items WHERE serial=? AND code<>?",serial.toLowerCase(),code).toArray().length,"Serial number already in use.");
      this.sql.exec("INSERT INTO items VALUES (?,?,?) ON CONFLICT(code) DO UPDATE SET serial=excluded.serial,body=excluded.body",code,serial.toLowerCase()||null,JSON.stringify({...record,version:version+1}));
    }
    this.sql.exec("INSERT INTO records(kind,id,body) VALUES(?,?,?)",kind,id,serialized);
    return id;
  }
}
