// Runs inside the same SQLite Durable Object as the partner workspace.
// Session IDs and rate limit keys are stored only as digests.
import {scrypt} from '@noble/hashes/scrypt.js';
import {partners} from "./store.mjs";
export const lifetime=12*60*60;
export const idleMs=30*60*1000;
const windowMs=10*60*1000;
const bytes=new TextEncoder();
const hex=arr=>Array.from(new Uint8Array(arr),x=>x.toString(16).padStart(2,'0')).join('');
const hash=s=>crypto.subtle.digest('SHA-256',bytes.encode(s));
export const randomToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const valid=token=>typeof token==='string'&&/^[a-f0-9]{64}$/.test(token);
// Versioned separately from the old digest of a randomly generated key.
function passwordVerifier(password,salt=randomToken()){
  const key=scrypt(bytes.encode(password),bytes.encode(salt),{N:32768,r:8,p:3,dkLen:32});
  return 's1:'+salt+':'+hex(key);
}
function configured(env,actor){
  const v=actor&&env['LOGIN_'+actor.toUpperCase()];
  return typeof v==='string'&&v.trim().length>=16?v:null;
}
export class Sessions{
  constructor(sql,env,same){
    this.sql=sql;this.env=env;this.same=same;
    sql.exec('CREATE TABLE IF NOT EXISTS member_access (actor TEXT PRIMARY KEY, credential TEXT, invite TEXT, until_ms INTEGER)');
    sql.exec('CREATE TABLE IF NOT EXISTS partner_sessions (key TEXT PRIMARY KEY, actor TEXT, proof TEXT, expires INTEGER, idle INTEGER)');
    sql.exec('CREATE TABLE IF NOT EXISTS login_limits (key TEXT PRIMARY KEY, hits INTEGER, until_ms INTEGER)');
    sql.exec('CREATE INDEX IF NOT EXISTS limit_expiry ON login_limits(until_ms)');
  }
  first(query,...values){return this.sql.exec(query,...values).toArray()[0]}
  member(actor){
    if(!actor||actor==='Deepak'||configured(this.env,actor))return null;
    return this.first('SELECT * FROM member_access WHERE actor=?',actor);
  }
  async manage(owner,actor,action){
    if(owner!=='Deepak'||!partners.includes(actor)||actor==='Deepak'||configured(this.env,actor))return null;
    if(action==='revoke'){
      this.sql.exec('DELETE FROM member_access WHERE actor=?',actor);
      this.sql.exec('DELETE FROM partner_sessions WHERE actor=?',actor);
      return {revoked:true};
    }
    if(action==='cancel-reset'&&this.member(actor)?.credential){
      this.sql.exec('UPDATE member_access SET invite=NULL,until_ms=NULL WHERE actor=?',actor);
      return {cancelled:true};
    }
    if(!['invite','reset'].includes(action))return null;
    const invite=randomToken(),digest=hex(await hash('invite:'+invite));
    const current=this.member(actor);
    if(action==='reset'){
      if(!current?.credential)return null;
      this.sql.exec('UPDATE member_access SET invite=?,until_ms=? WHERE actor=?',digest,Date.now()+3600000,actor);
    }else{
      if(current?.credential)return null;
      this.sql.exec('INSERT OR REPLACE INTO member_access VALUES(?,NULL,?,?)',actor,digest,Date.now()+86400000);
    }
    return {invite};
  }
  access(owner){
    if(owner!=='Deepak')return [];
    const now=Date.now();
    return partners.slice(1).map(actor=>{
      const state=this.member(actor);
      const sessions=this.first('SELECT count(*) AS n FROM partner_sessions WHERE actor=? AND expires>? AND idle>?',actor,now,now).n;
      return {actor,sessions,resetPending:!!state?.credential&&state.until_ms>now,
        status:configured(this.env,actor)?'Cloudflare':state?.credential?'Password set':state?.until_ms>now?'Invited':'Inactive'};
    });
  }
  async activate(actor,invite,password,ip){
    if(!partners.includes(actor)||!valid(invite))return null;
    if(typeof password!=='string'||password.length>256||Array.from(password.trim()).length<15)return null;
    const [digest,ipKey]=await Promise.all([hash('invite:'+invite),hash('source:'+ip)]);
    const row=this.member(actor);
    if(!row?.invite||row.until_ms<=Date.now()||!this.same(bytes.encode(row.invite),bytes.encode(hex(digest))))return null;
    // No await between checking the single-use link and replacing the credential.
    const verifier=passwordVerifier(password);
    this.sql.exec('UPDATE member_access SET credential=?,invite=NULL,until_ms=NULL WHERE actor=?',verifier,actor);
    this.sql.exec('DELETE FROM partner_sessions WHERE actor=?',actor);
    this.sql.exec('DELETE FROM login_limits WHERE key IN (?,?)','partner:'+actor,hex(ipKey));
    return {saved:true};
  }
  async signIn(input,ip,previous){
    const name=typeof input?.username==='string'?input.username.trim().toLowerCase():'';
    const actor=partners.find(p=>p.toLowerCase()===name);
    const credential=this.member(actor)?.credential;
    const secret=configured(this.env,actor)||credential;
    const candidate=typeof input?.password==='string'?input.password:'';
    const ipKey=hex(await hash('source:'+ip));
    // Run a fixed number of digests for unknown and disabled partners too.
    const token=randomToken();
    const [expected,provided,key,proof,old]=await Promise.all([
      hash(secret??token),hash(candidate),hash(token),hash(token+':'+(secret??token)),hash(valid(previous)?previous:'')
    ]);

    const now=Date.now();
    this.sql.exec('DELETE FROM login_limits WHERE until_ms<=?',now);
    this.sql.exec('DELETE FROM partner_sessions WHERE expires<=? OR idle<=?',now,now);
    // All checks and writes after hashing run synchronously in the object.
    const limits=[[ipKey,8],['partner:'+(actor||'unknown'),20]];
    for(const [k,max] of limits){
      const row=this.first('SELECT hits,until_ms FROM login_limits WHERE key=?',k);
      if(row&&row.hits>=max)return {retry:Math.max(1,Math.ceil((row.until_ms-now)/1000))};
    }
    // Check the limits before doing any costly password verification.
    let correct=Boolean(secret)&&this.same(expected,provided);
    if(credential){
      const candidateHash=credential.startsWith('s1:')?
        passwordVerifier(candidate,credential.split(':')[1]):hex(provided);
      correct=this.same(bytes.encode(credential),bytes.encode(candidateHash))&&this.member(actor)?.credential===credential;
    }
    if(!correct){
      for(const [k] of limits)this.sql.exec('INSERT INTO login_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1',k,now+windowMs);
      return {};
    }
    this.sql.exec('DELETE FROM login_limits WHERE key=?','partner:'+actor);
    this.sql.exec('DELETE FROM partner_sessions WHERE key=?',hex(old));
    this.sql.exec('INSERT INTO partner_sessions VALUES(?,?,?,?,?)',hex(key),actor,hex(proof),now+lifetime*1000,now+idleMs);
    return {token};
  }
  async session(token,action){
    if(!valid(token))return null;
    const key=hex(await hash(token));
    const row=this.first('SELECT * FROM partner_sessions WHERE key=?',key);
    if(!row)return null;
    const secret=configured(this.env,row.actor)||this.member(row.actor)?.credential;
    const proof=hex(await hash(token+':'+(secret??'')));
    const now=Date.now();
    if(!secret||row.expires<=now||row.idle<=now||!this.same(bytes.encode(proof),bytes.encode(row.proof))){
      this.sql.exec('DELETE FROM partner_sessions WHERE key=?',key);
      return null;
    }
    if(!this.first('SELECT key FROM partner_sessions WHERE key=?',key))return null;
    if(action==='logout')this.sql.exec('DELETE FROM partner_sessions WHERE key=?',key);
    else if(action==='logout-all')this.sql.exec('DELETE FROM partner_sessions WHERE actor=?',row.actor);
    else if(action==='touch')this.sql.exec('UPDATE partner_sessions SET idle=? WHERE key=?',now+idleMs,key);
    return row.actor;
  }
}
