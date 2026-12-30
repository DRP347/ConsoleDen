import {readFileSync, readdirSync, mkdirSync, writeFileSync} from "node:fs";
const files = readdirSync("customer").filter(name => /^part-\d+$/.test(name)).sort();
if (files.length !== 21) throw Error("Incomplete customer website");
const site = Buffer.concat(files.map(name => readFileSync("customer/" + name)));
if (!site.toString("utf8").trimEnd().endsWith("</html>")) throw Error("Incomplete customer website");
mkdirSync("public", {recursive: true});
import {createHash} from 'node:crypto';
const source=site.toString('utf8')
 .replace('Plan a PS5 session in Daman, Vapi or Silvassa.', 'Request a PS5 setup at your place. Delivery is priced by distance.')
 .replaceAll('PS5 rentals in Daman, Vapi &amp; Silvassa','PS5 rentals · Delivery priced by distance');
const read=name=>readFileSync(name,'utf8');
const preview=process.argv.includes('--preview');
mkdirSync('public/art',{recursive:true});
// Defer images until the relevant gallery opens. Keep the offline demo portable.
const html=preview?source:source.replace(/data:image\/(webp|png);base64,([a-zA-Z0-9+/=]+)/g,(_,ext,bytes)=>{
  const buffer=Buffer.from(bytes,'base64');
  const hash=createHash('sha256').update(buffer).digest('hex').slice(0,20);
  const url='/art/'+hash+'.'+ext;
  writeFileSync('public'+url,buffer);
  return url;
});
const take=(pattern)=>{const m=html.match(pattern);if(!m)throw Error('Missing customer asset '+pattern);return m[1]};
const fonts=take(/<style>([\s\S]*?)\n:root/);
const head=html.slice(0,html.indexOf('<style>'));
const desktop=html.slice(html.indexOf('<style>')+7,html.indexOf('</style>')).slice(fonts.length);
const body=take(/<body>([\s\S]*?)<script>/);
const data=take(/<script>(const media=[\s\S]*?)const \$=/);
const padLine=take(/(const pad=.*;)\n/);
writeFileSync(preview?'demo-login.html':'login.generated.html',read('login.html')
 .replace('/*FONTS*/',()=>fonts)
 .replace('%LOGO%',()=>take(/class="brand".*?(<svg.*?<\/svg>)/))
 .replace('%PAD%',()=>take(/const pad="([^"]+)"/)));
const tools=read('catalog.mjs').replaceAll('export ','');
writeFileSync('admin.generated.html',read('desk.html').replace('/*SHOP_TOOLS*/',()=>tools).replace('/*SHOP_EDITOR*/',()=>read('editor.js')));
const noise=take(/(const noise=.*;)\n/);
const original=take(/<script>[\s\S]*?(const \$=[\s\S]*)<\/script>/).replace(padLine,'');
const phone=read('mobile.html')
 .replace('%logo%',()=>take(/class="brand".*?(<svg.*?<\/svg>)/))
 .replace('%steps%',()=>take(/<div class="manual">([\s\S]*?)\n <\/div>\n<\/section>/))
 .replace('%sofa%',()=>take(/<div class="etch">(<img[^>]*>)/).replace('<img','<img loading="lazy"'));
const narrow='(max-width: 699px), (max-aspect-ratio: 2/3) and (max-width: 1024px), (max-height: 510px) and (max-width: 1050px) and (pointer: coarse)';
const mode='matchMedia('+JSON.stringify(narrow)+').matches';
const css=desktop;
const boot=original
 .replace(/const plans=.*;\n/,'')
 .replace(/const enquiryAPI=[\s\S]*?const routes=/,()=>'let bookingUI; function syncDraft(){bookingUI?.paint()} function book(){bookingUI=setupOrder($("#book"),()=>plan,setKit,selected,syncSelected);applyCopy()} const routes=')
 .replace("i===3?'₹500 per day on the 30-day rental':name+' · '+h","name+' · '+h")
 .replace('gamePos=2','gamePos=Math.min(2,rentals.length-1)')
 .replace("+' / 07'","+' / '+rentals.length")
 .replace('((gamePos+1)/7','((gamePos+1)/rentals.length')

 .replaceAll('${name}', '${esc(name)}').replaceAll('${h}', '${esc(h)}');
// Choose once per page load. Address bar, keyboard and rotation never reset a form.
const result=[
  preview?head.replace('<meta name="consoleden-api" content="cloud">',''):head,
  '<style>'+fonts+'</style>',
  '<style id="wide">'+css+'</style>',
  '<style id="narrow" media="not all">'+read('mobile.css')+'</style>',
  '<style>'+read('order.css')+'</style>',
  '<script>const phoneMode='+mode+';if(phoneMode){document.getElementById("wide").media="not all";document.getElementById("narrow").media="all";document.querySelector("meta[name=theme-color]").content="#050b4f"}</script></head>',
  '<body><template id="phone">'+phone+'</template>'+body,
  '<script>'+data+padLine,tools,read('places.js'),read('customize.js'),
  'if(phoneMode){document.body.replaceChildren(document.getElementById("phone").content);',
  noise,read('mobile.js'),
  '}else{',boot,'}</script></body></html>'
].join('\n');
if(preview)writeFileSync('demo-customer.html',result);
else writeFileSync('public/index.html',result);

