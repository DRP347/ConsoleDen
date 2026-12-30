import {DurableObject} from "cloudflare:workers";
import login from "./login.generated.html";
import {Sessions,randomToken,lifetime} from "./auth.mjs";
import dashboard from "./admin.generated.html";
import {Store,InputError,partners} from "./store.mjs";

const privateHeaders={
  "Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY",
  "Referrer-Policy":"no-referrer",
  "Cross-Origin-Resource-Policy":"same-origin",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security":"max-age=31536000",
  "X-Robots-Tag":"noindex, nofollow, noarchive"
};
export class RentalDesk extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.store=new Store(ctx.storage.sql);
    this.sessions=new Sessions(ctx.storage.sql,env,(a,b)=>crypto.subtle.timingSafeEqual(a,b));
  }
  signIn(input,ip,previous){return this.sessions.signIn(input,ip,previous)}
  session(token,action){return this.sessions.session(token,action)}
  activate(actor,invite,password,ip){return this.sessions.activate(actor,invite,password,ip)}
  manage(owner,actor,action){return this.sessions.manage(owner,actor,action)}
  access(owner){return this.sessions.access(owner)}
  storefront(){return this.store.storefront()}
  snapshot(actor){return this.store.snapshot(actor)}
  save(kind,data,actor){
    try{
      const reference=this.ctx.storage.transactionSync(()=>this.store.save(kind,data,actor));
      return {reference};
    }catch(error){
      if(error instanceof InputError)return {error:error.message};
      throw error;
    }
  }
}
const cookieName="__Host-cd_session";
function readToken(request){
  const pair=(request.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(cookieName+"="));
  return pair?.slice(cookieName.length+1)||"";
}
function cookie(token=""){
  return cookieName+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age="+(token?lifetime:0);
}
function pageResponse(body,privatePage=true){
  const nonce=randomToken();
  const headers={
    ...privateHeaders,
    "Content-Type":"text/html; charset=utf-8",
    "Content-Security-Policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'"
  };
  if(!privatePage)delete headers["X-Robots-Tag"];
  return new Response(body.replaceAll("<script>",'<script nonce="'+nonce+'">'),{headers});
}
const message=(status,text,extra={})=>new Response(text,{status,headers:{...privateHeaders,...extra}});
async function readJSON(request,limit){
  const reader=request.body?.getReader();
  if(!reader||Number(request.headers.get("Content-Length"))>limit)throw new Error();
  const decoder=new TextDecoder();
  let input="",length=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    length+=value.length;
    if(length>limit){await reader.cancel();throw new Error()}
    input+=decoder.decode(value,{stream:true});
  }
  const result=JSON.parse(input+decoder.decode());
  if(!result||typeof result!=="object"||Array.isArray(result))throw new Error();
  return result;
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const base='/room-7f42c9';
    const path=url.pathname;
    if(/^\/art\/[0-9a-f]{20}\.(webp|png)$/.test(path)&&["GET","HEAD"].includes(request.method))return env.SITE.fetch(request);
    if(path==="/"&&request.method==="GET"){
      const [page,config]=await Promise.all([env.SITE.fetch(new URL("/",url)),env.DESK.getByName("consoleden").storefront()]);
      if(!page.ok)return page;
      const html=(await page.text()).replace("/*STORE_DATA*/null",()=>JSON.stringify(config).replaceAll("<","\\u003c"));
      return pageResponse(html,false);
    }
    if(path===base+"/")return Response.redirect(url.origin+base,302);
    const admin=path===base||path.startsWith(base+"/");
    if(!admin&&path!=="/api/enquiries")return message(404,"Unknown page");
    const desk=env.DESK.getByName("consoleden");
    const token=admin?readToken(request):"";
    const post=request.method==="POST";
    if(post){
      if(request.headers.get("Origin")!==url.origin||!["same-origin",null].includes(request.headers.get("Sec-Fetch-Site")))return message(403,"Open ConsoleDen first.");
      if(request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()!=="application/json")return message(415,"Expected JSON");
    }
    if(path===base+"/activate"&&post){
      let input;
      try{input=await readJSON(request,4096)}catch{return message(400,"Invalid request")}
      const result=await desk.activate(input.username,input.invite,input.password,request.headers.get("CF-Connecting-IP")||"local");
      return result?Response.json(result,{headers:privateHeaders}):message(403,"Invalid or expired invitation.");
    }
    if(path===base+"/login"&&post){
      let input;
      try{input=await readJSON(request,8192)}catch{return message(400,"Invalid request")}
      const result=await desk.signIn(input,request.headers.get("CF-Connecting-IP")||"local",token);
      if(result.retry)return message(429,"Try again later.",{"Retry-After":String(result.retry)});
      if(!result.token)return message(401,"Sign-in failed.");
      return message(204,null,{"Set-Cookie":cookie(result.token)});
    }
    const signingOut=post&&(path===base+"/logout"||path===base+"/logout-all");
    const action=signingOut?path.slice(base.length+1):path===base+"/data"?"check":"touch";
    const actor=admin&&token?await desk.session(token,action):null;
    if(signingOut)return message(204,null,{"Set-Cookie":cookie()});
    if(request.method==="GET"&&(path===base||path===base+"/login")){
      if(path===base+"/login")return pageResponse(login.replaceAll("/admin",base));
      return pageResponse((actor?dashboard:login).replaceAll('/admin',base));
    }
    if(admin&&!actor)return message(401,"Partner sign-in required.");
    if(path===base+"/session"&&post)return message(204,null);
    if(path===base+"/data"&&request.method==="GET")return Response.json(await desk.snapshot(actor),{headers:privateHeaders});
    if(path===base+"/access"){
      if(actor!=="Deepak")return message(403,"Owner required.");
      if(request.method==="GET")return Response.json(await desk.access(actor),{headers:privateHeaders});
      if(post){
        let input;
        try{input=await readJSON(request,1024)}catch{return message(400,"Invalid request")}
        const result=await desk.manage(actor,input.partner,input.action);
        return result?Response.json(result,{headers:privateHeaders}):message(409,"Refresh partner access.");
      }
    }
    if(!post)return message(405,"Method not allowed");
    const kind=new Map([["/api/enquiries","request"],[base+"/record","money"],[base+"/items","inventory"],[base+"/catalog","catalog"],[base+"/case","case"]]).get(path);
    if(!kind)return message(404,"Unknown action");
    let payload;
    try{payload=await readJSON(request,32768)}catch{return message(400,"Invalid or oversized request")}
    const result=await desk.save(kind,payload,actor);
    if(result.error)return message(400,result.error);
    return Response.json(result,{headers:privateHeaders});
  }
};
