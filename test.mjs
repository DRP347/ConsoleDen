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
