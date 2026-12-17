import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

test('restrict board to a valid session and revoke it on logout', async t=>{
 const password=randomUUID(), origin='https://staff.example.invalid';
 Object.assign(process.env,{TTPA_PORT:'0',TTPA_PORTAL_PASSWORD:password,TTPA_PUBLIC_ORIGIN:origin,TTPA_BOARD_PATH:fileURLToPath(import.meta.url)});
 const {server}=await import('./portal.mjs');
 t.after(()=>server.close());
 if(!server.listening)await once(server,'listening');
 const {request}=await import('node:http');
 function send(path,pass,cookie='',source=origin){
  return new Promise((resolve,reject)=>{
   const req=request({hostname:'127.0.0.1',port:server.address().port,path,method:pass===undefined?'GET':'POST',
    headers:{Host:new URL(origin).host,Origin:source,Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'}},res=>{
     let text='';res.on('data',s=>text+=s);res.on('end',()=>resolve({code:res.statusCode,text,headers:res.headers}));
    });
   req.on('error',reject);req.end(pass===undefined?'':new URLSearchParams({password:pass}).toString());
  });
 }
 const denied=await send('/board');
 assert.equal(denied.code,401);assert(!denied.text.includes('randomUUID'));
 assert.equal((await send('/login','wrong')).code,401);
 assert.equal((await send('/login',password,'','https://other.invalid')).code,403);
 const ok=await send('/login',password);
 assert.equal(ok.code,303);
 const token=ok.headers['set-cookie'][0];
 assert.match(token,/HttpOnly; SameSite=Strict;.*Secure/);
 const cookie=token.split(';')[0];
 const board=await send('/board',undefined,cookie);
 assert.equal(board.code,200);assert.match(board.text,/randomUUID/);
 assert.match(board.headers['cache-control'],/no-store/);
 assert.equal((await send('/logout','',cookie)).code,303);
 assert.equal((await send('/board',undefined,cookie)).code,401);
 for(let i=0;i<5;i++)await send('/login','wrong');
 assert.equal((await send('/login','wrong')).code,429);
});
