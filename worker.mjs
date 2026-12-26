import {DurableObject} from "cloudflare:workers";
import dashboard from "./desk.html";
import {Store,InputError,partners} from "./store.mjs";

const privateHeaders={
  "Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY",
  "Referrer-Policy":"no-referrer"
};
export class RentalDesk extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.store=new Store(ctx.storage.sql);
  }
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
async function authenticate(req,env){
  const header=req.headers.get("Authorization");
  if(!header?.startsWith("Basic "))return null;
  try{
    const raw=atob(header.slice(6));
    const split=raw.indexOf(":");
    const partner=partners.find(p=>p.toLowerCase()===raw.slice(0,split).toLowerCase());
    if(!partner||split<0)return null;
    const secret=env["LOGIN_"+partner.toUpperCase()];
    if(!secret||secret.length<16)return null;
    const bytes=new TextEncoder();
    const [expected,submitted]=await Promise.all([secret,raw.slice(split+1)].map(s=>crypto.subtle.digest("SHA-256",bytes.encode(s))));
    return crypto.subtle.timingSafeEqual(expected,submitted)?partner:null;
  }catch{return null}
}
const message=(status,text)=>new Response(text,{status,headers:privateHeaders});
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const path=url.pathname;
    if(path==="/"&&request.method==="GET")return env.SITE.fetch(request);
    if(path==="/admin/")return Response.redirect(url.origin+"/admin",302);
    const admin=path==="/admin"||path.startsWith("/admin/");
    if(!admin&&path!=="/api/enquiries")return message(404,"Unknown page");
    const actor=admin?await authenticate(request,env):null;
    if(admin&&!actor)return new Response("Partner login required.",{status:401,headers:{...privateHeaders,"WWW-Authenticate":'Basic realm="ConsoleDen partners"'}});
    if(path==="/admin"&&request.method==="GET")return new Response(dashboard,{headers:{...privateHeaders,"Content-Type":"text/html; charset=utf-8"}});
    const desk=env.DESK.getByName("consoleden");
    if(path==="/admin/data"&&request.method==="GET")return Response.json(await desk.snapshot(actor),{headers:privateHeaders});
    if(request.method!=="POST")return message(405,"Method not allowed");
    if(request.headers.get("Origin")!==url.origin)return message(403,"Open the application first.");
    const kind=new Map([["/api/enquiries","request"],["/admin/record","money"],["/admin/items","inventory"]]).get(path);
    if(!kind)return message(404,"Unknown action");
    if(!request.headers.get("Content-Type")?.startsWith("application/json"))return message(415,"Expected JSON");
    const length=Number(request.headers.get("Content-Length"));
    if(length<1||length>32768)return message(413,"Check request size");
    let payload;
    try{payload=await request.json()}catch{return message(400,"Invalid JSON")}
    const result=await desk.save(kind,payload,actor);
    if(result.error)return message(400,result.error);
    return Response.json(result,{headers:privateHeaders});
  }
};
