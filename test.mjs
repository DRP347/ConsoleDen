import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";
import assert from "node:assert/strict";
import {Store} from "./store.mjs";

function setup(){
  const db=new DatabaseSync(":memory:");
  return new Store({exec(query,...args){
    const rows=db.prepare(query).all(...args);
    return {toArray:()=>rows};
  }});
}
const uid=()=>crypto.randomUUID();
test("inventory: add, retry, edit with version, prevent conflicting edits and duplicate serials",()=>{
  const desk=setup();
  const item={id:uid(),code:"PAD-02",name:"DualSense",category:"Controller",location:"Vapi",holder:"Mayur",status:"Available",serial:"CD023",version:0};
  desk.save("inventory",item,"Deepak");
  desk.save("inventory",item,"Deepak");
  assert.equal(desk.snapshot("Deepak").items.length,1);
  assert.throws(()=>desk.save("inventory",{...item,id:uid()},"Mayur"));
  assert.throws(()=>desk.save("inventory",{...item,id:uid(),code:"pad-03",serial:"cd023"},"Suraj"));
  const edited={...item,id:uid(),status:"Rented",version:1};
  desk.save("inventory",edited,"Karan");
  assert.throws(()=>desk.save("inventory",{...edited,id:uid(),status:"Retired"},"Mayur"));
  const snapshot=desk.snapshot("Suraj");
  assert.equal(snapshot.items[0].status,"Rented");
  assert.equal(snapshot.itemEvents.length,2);
  assert.equal(snapshot.entries.length,0);
  assert.throws(()=>desk.save("inventory",item,null));
  desk.save("inventory",{...item,id:uid(),code:"rack-1",category:"Custom rig",serial:""},"Suraj");
});
test("enquiries, partner expenses, partial settlements, corrections and deposits",()=>{
  const desk=setup();
  const id=uid();
  desk.save("request",{id,plan:0,name:"Test",phone:"9000000000",city:"Vapi",games:[]},null);
  assert.equal(desk.snapshot("Deepak").enquiries[0].price,799);
  const post=(kind,amount,extra={})=>desk.save("money",{kind,amount,day:"2025-01-01",id:uid(),note:"Test",wallet:"Bank",partner:"Suraj",category:"Delivery",ref:id,...extra},"Mayur");
  post("personal",125.5);
  post("repay",100);
  assert.throws(()=>post("repay",26));
  post("deposit",500);
  post("returndeposit",500);
  assert.throws(()=>post("returndeposit",100));
  post("invoice",799);
  post("collection",799);
  const refund=post("refund",599);
  assert.throws(()=>post("refund",201));
  post("reverse",0,{reverses:refund});
  assert.throws(()=>post("reverse",0,{reverses:refund}));
  post("purchase",5000,{ref:"pad-02"});
  assert.throws(()=>post("loss",5100,{ref:"pad-02"}));
  assert.equal(desk.snapshot("Deepak").entries[0].debit,"equipment:pad-02");
});
test("partner settings, validated totals, versions and handoffs",()=>{
 const desk=setup();
 const shop=structuredClone(desk.storefront().shop);
 shop.extras=[{name:"TV",max:2,fee:400}];
 shop.plans[0].fee=125;
 shop.areas[0].fee=null;
 shop.questions=[{name:"Location",required:true}];
 const change={id:uid(),shop,revision:0,note:"Added TV"};
 assert.throws(()=>desk.save("catalog",change,null));
 desk.save("catalog",change,"Mayur");
 assert.equal(desk.storefront().revision,1);
 assert.deepEqual(Object.keys(desk.storefront()),["shop","revision"]);
 assert.throws(()=>desk.save("catalog",{...change,id:uid()},"Deepak"));
 const order={id:uid(),plan:0,revision:1,price:1,controllers:3,name:"Test",city:"Daman",phone:"9000000000",games:[],answers:["Home"],extras:[{name:"TV",quantity:2,fee:1}]};
 for(const bad of [{revision:0},{controllers:5},{extras:[{name:"TV",quantity:-1}]},{answers:[]},{city:"<x>"},{games:["fake"]}])
   assert.throws(()=>desk.save("request",{...order,...bad},null));
 desk.save("request",order,null);desk.save("request",order,null);
 const record=desk.snapshot("Suraj").enquiries[0];
 assert.equal(record.price,1849);assert.equal(record.needsQuote,true);
 const update={id:uid(),ref:order.id,status:"Confirmed",owner:"Mayur",version:0,agreed:2000};
 assert.throws(()=>desk.save("case",update,"Deepak"));
 desk.save("case",{...update,day:"2027-01-30",time:"12:00"},"Deepak");
 assert.throws(()=>desk.save("case",{...update,id:uid(),status:"Collected"},"Suraj"));
 shop.plans[0].price=499;shop.extras=[];
 desk.save("catalog",{...change,id:uid(),revision:1},"Karan");
 const after=desk.snapshot("Deepak");
 assert.equal(after.entries.length,0);assert.equal(after.enquiries.length,1);
 assert.equal(after.enquiries[0].price,1849);assert.equal(after.cases[0].agreed,2000);
 assert.equal(after.changes[1].actor,"Mayur");
});
test("any place, trusted routes, included km and historical delivery quotes",()=>{
 const desk=setup();
 const shop=structuredClone(desk.storefront().shop);
 shop.delivery={origin:'Depot',included:5,rate:12};
 shop.areas[0].km=15;shop.areas[1].km=3;
 const publish=revision=>desk.save('catalog',{id:uid(),revision,shop,note:'Distance'},'Deepak');
 publish(0);
 function request(city){
   const order={id:uid(),revision:1,name:"Test",plan:0,phone:"9000000000",city,games:[],delivery:0,km:1};
   desk.save('request',order,null);
   return desk.snapshot('Deepak').enquiries[0];
 }
 assert.equal(request('daman').price,919);
 assert.equal(request('Vapi').delivery,0);
 assert.equal(request('396210').needsQuote,true);
 const unknown=request('नाशिक, महाराष्ट्र');
 assert.equal(unknown.delivery,null);
 assert.equal(unknown.price,799);
 shop.delivery.rate=15;
 publish(1);
 const handoff=km=>desk.save('case',{id:uid(),ref:unknown.id,km,version:0,status:'Contacted'},'Suraj');
 assert.throws(()=>handoff(-1));
 handoff(22);
 assert.equal(desk.snapshot('Deepak').cases[0].delivery,204);
 assert.equal(desk.snapshot('Deepak').enquiries[0].delivery,null);
});
