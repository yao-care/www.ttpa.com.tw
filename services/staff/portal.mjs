// Node 22+. The only listener is loopback. Production requires a dedicated HTTPS reverse proxy.
import {createServer} from 'node:http';
import {randomBytes, scrypt, scryptSync, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {statSync} from 'node:fs';

const derive=promisify(scrypt);
const port=Number(process.env.TTPA_PORT||43127);
const host='127.0.0.1';

const base=new URL(process.env.TTPA_PUBLIC_ORIGIN);
if((base.protocol!=='https:' || base.href!==base.origin+'/'))throw Error('指定獨立 HTTPS 網域');
if(!process.env.TTPA_BOARD_PATH) throw Error('未指定私有頁面');
const file=resolve(process.env.TTPA_BOARD_PATH);
if(!statSync(file).isFile()) throw Error('找不到私有頁面');
const jar='__Host-ttpa_session';
const cookie=(token,seconds)=>jar+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+'; Secure';
const salt=randomBytes(32);
function setup(){
 const password=process.env.TTPA_PORTAL_PASSWORD;
 delete process.env.TTPA_PORTAL_PASSWORD;
 if(!password?.trim()||(password.length<16 || password.length>160))throw Error('請於啟動時提供內部密碼，正式環境至少 16 字元。');
 return scryptSync(password,salt,32);
}
const hash=setup();
const sessions=new Map(),attempts=new Map();
const login=readFileSync(new URL('signin.html',import.meta.url),'utf8');
const life=30*60,windowMs=10*60*1000;
let inflight=0;
function cleanup(){
 const now=Date.now();
 for(const [key,expiry] of sessions)if(expiry<=now)sessions.delete(key);
 for(const [key,list] of attempts){
  const fresh=list.filter(t=>now-t<windowMs);
  if(fresh.length)attempts.set(key,fresh);else attempts.delete(key);
 }
}
setInterval(cleanup,60000).unref();
function page(code,message,res){
 res.writeHead(code,{'Content-Type':'text/html; charset=utf-8'});
 res.end(login.replace('<!-- MESSAGE -->',message).replace('<!-- RETURN -->','https://www.ttpa.com.tw/links/#work-with-us'));
}
async function handle(req,res){
 res.setHeader('Cache-Control','no-store, private, max-age=0');
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self' data: blob:; font-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'");
 res.setHeader('Strict-Transport-Security','max-age=31536000');
 const end=(code,body='')=>{res.writeHead(code);res.end(body)};
 const redirect=to=>{res.setHeader('Location',to);end(303)};
 if(req.headers.host!==base.host)return end(400);
 const path=req.url;
 const token=(req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(jar+'='))?.slice(jar.length+1);
 const signedIn=(sessions.get(token)||0)>Date.now();
 if(req.method==='GET'){
  if(path==='/'||path==='/login')return signedIn?redirect('/board'):page(200,'',res);
  if(path==='/board'){
   if(!signedIn)return page(401,'請先輸入內部密碼。',res);
   const html=readFileSync(file,'utf8');
   const controls='<form class="leave-session" action="/logout" method="post"><button type="submit">登出</button></form>';
   res.setHeader('Content-Type','text/html; charset=utf-8');
   return end(200,html.replace('<div class="library">','<div class="library">'+controls)
    .replace(/<\/body><\/html>\s*$/,'<script>addEventListener("pageshow",e=>{if(e.persisted)location.reload()});setTimeout(()=>location.replace("/login"),'+Math.max(0,sessions.get(token)-Date.now())+')</script></body></html>'));
  }
  return end(404);
 }
 if(req.method!=='POST'||!['/login','/logout'].includes(path))return end(405);
 if(req.headers.origin!==base.origin)return end(403);
 if(path==='/logout'){sessions.delete(token);res.setHeader('Set-Cookie',cookie('',0));return redirect('/login')}
 if(req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')return end(415);
 if(Number(req.headers['content-length'])>2048)return end(413);
 let data='';
 req.setEncoding('utf8');
 for await(const chunk of req){data+=chunk;if(data.length>2048)return end(413)}
 const input=new URLSearchParams(data).get('password');
 if(!input)return page(400,'請輸入密碼。',res);
 const key=(req.headers['x-real-ip']||host);
 cleanup();
 const log=attempts.get(key)||[];
 if(log.length>=5 || inflight>=4){
   res.setHeader('Retry-After','600');
   return page(429,'嘗試次數過多，請稍後再試。',res);
 }
 log.push(Date.now());attempts.set(key,log);
 inflight++;
 let ok;
 try{ok=timingSafeEqual(hash,await derive(input,salt,32))}finally{inflight--}
 if(!ok)return page(401,'密碼不正確，請再試一次。',res);
 attempts.delete(key);sessions.delete(token);
 const next=randomBytes(32).toString('hex');
 sessions.set(next,Date.now()+life*1000);res.setHeader('Set-Cookie',cookie(next,life));
 return redirect('/board');
}
export const server=createServer({requestTimeout:15000,headersTimeout:10000},(req,res)=>{
 handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end('Unable to open this page.')});
});
server.listen(port,host,()=>console.log('TTPA '+base.origin+('/login')));
