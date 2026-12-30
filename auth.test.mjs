import {DatabaseSync} from 'node:sqlite';
import {timingSafeEqual} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Sessions,idleMs,lifetime,randomToken} from './auth.mjs';

function setup(){
  const db=new DatabaseSync(':memory:');
  const sql={exec(q,...args){const rows=db.prepare(q).all(...args);return {toArray:()=>rows}}};
  const env={LOGIN_DEEPAK:randomToken(),LOGIN_KARAN:randomToken()};
  const sessions=new Sessions(sql,env,(a,b)=>timingSafeEqual(Buffer.from(a),Buffer.from(b)));
  const login=(username='Deepak',password=env.LOGIN_DEEPAK,prior)=>sessions.signIn({username,password},'test',prior);
  return {login,env,db,sessions};
}
test('unconfigured and unknown partners fail closed, as do short secrets',async()=>{
  const {login,env}=setup();
  assert.deepEqual(await login('Mayur'),{});
  assert.deepEqual(await login('test'),{});
  env.LOGIN_DEEPAK='short';
  assert.deepEqual(await login(),{});
});
test('independent sessions, rotation, sign out and revocation',async()=>{
  const {login,env,db,sessions}=setup();
  const {token:a}=await login('deepak');
  const {token:b}=await login('Deepak',env.LOGIN_DEEPAK,a);
  assert.notEqual(a,b);
  assert.equal(await sessions.session(a),null);
  assert.equal(await sessions.session(b),'Deepak');
  const {token:c}=await login();
  const {token:d}=await login('Karan',env.LOGIN_KARAN);
  const rows=JSON.stringify(db.prepare('SELECT * FROM partner_sessions').all());
  assert(!rows.includes(c)&&!rows.includes(env.LOGIN_DEEPAK));
  await sessions.session(b,'logout');
  assert.equal(await sessions.session(b),null);
  assert.equal(await sessions.session(c),'Deepak');
  const {token:e}=await login();
  await sessions.session(c,'logout-all');
  assert.equal(await sessions.session(e),null);
  assert.equal(await sessions.session(d),'Karan');
  env.LOGIN_KARAN=randomToken();
  assert.equal(await sessions.session(d),null);
});
test('session timeout is enforced on the server, reads do not renew sessions',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1000000});
  const {login,sessions}=setup();
  const {token}=await login();
  t.mock.timers.tick(idleMs-1000);
  assert.equal(await sessions.session(token,'check'),'Deepak');
  t.mock.timers.tick(1000);
  assert.equal(await sessions.session(token,'check'),null);
  const {token:fresh}=await login();
  for(let i=0;i<lifetime*1000/idleMs*2-1;i++){
    t.mock.timers.tick(idleMs/2);
    assert.equal(await sessions.session(fresh,'touch'),'Deepak');
  }
  t.mock.timers.tick(idleMs/2);
  assert.equal(await sessions.session(fresh),null);
});
test('temporary rate limits expire without manual unlock',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1000000});
  const {login}=setup();
  for(let i=0;i<8;i++)assert.deepEqual(await login('Deepak',''),{});
  assert.equal((await login()).retry,600);
  t.mock.timers.tick(600000);
  assert.ok((await login()).token);
});
test('Owner invitations are single-use, private, expiring, revocable and bound to a partner',async()=>{
 const {login,sessions,db}=setup();
 const issue=()=>sessions.manage('Deepak','Mayur','invite');
 assert.equal(await sessions.manage('Suraj','Mayur','invite'),null);
 assert.equal(await sessions.manage('Deepak','Karan','invite'),null);
 assert.equal(await sessions.manage('Deepak','Another','invite'),null);
 const old=await issue(),next=await issue();
 assert.equal(await sessions.activate('Mayur',old.invite),null);
 assert.equal(await sessions.activate('Suraj',next.invite),null);
 db.prepare('UPDATE member_access SET until_ms=0').run();
 assert.equal(await sessions.activate('Mayur',next.invite),null);
 const {invite}=await issue();
 const results=await Promise.all([sessions.activate('Mayur',invite),sessions.activate('Mayur',invite)]);
 assert.equal(results.filter(Boolean).length,1);
 const {password}=results.find(Boolean);
 assert.equal(await issue(),null);
 assert.equal(JSON.stringify(db.prepare('SELECT * FROM member_access').all()).includes(password),false);
 assert.deepEqual(await login('Mayur',invite),{});
 const {token}=await login('Mayur',password);
 assert.equal(await sessions.session(token),'Mayur');
 assert.equal(sessions.access('Mayur').length,0);
 assert.equal(await sessions.manage('Mayur','Mayur','revoke'),null);
 await sessions.manage('Deepak','Mayur','revoke');
 assert.equal(await sessions.session(token),null);
 assert.deepEqual(await login('Mayur',password),{});
});
