const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const https=require('https');
const AR=[...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'],rooms=new Map(),askedQuestions=new Set();
let BANK=JSON.parse(fs.readFileSync(path.join(__dirname,'questions.json'),'utf8'));
const files={'/':'index.html','/index.html':'index.html','/mod.html':'mod.html','/play.html':'play.html','/net.js':'net.js','/questions.html':'questions.html','/questions.json':'questions.json'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/api/questions'&&req.method==='POST'){
  const adminKey=process.env.QUESTIONS_ADMIN_KEY,githubToken=process.env.GITHUB_TOKEN;
  if(!adminKey||!githubToken){res.writeHead(503,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({error:'إعداد الحفظ المركزي غير مكتمل على الخادم'}))}
  if(req.headers['x-admin-key']!==adminKey){res.writeHead(401,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({error:'رمز الإدارة غير صحيح'}))}
  let raw='';req.on('data',chunk=>{raw+=chunk;if(raw.length>1500000){res.writeHead(413);res.end();req.destroy()}});
  req.on('end',async()=>{try{
   const submitted=JSON.parse(raw),bank={};
   for(const l of AR){if(!Array.isArray(submitted[l]))throw Error('بنية بنك الأسئلة غير صحيحة');bank[l]=submitted[l].map(x=>{if(!x||typeof x.q!=='string'||typeof x.a!=='string')throw Error('سؤال غير صالح');const q=x.q.trim(),a=x.a.trim();if(!q||!a||q.length>300||a.length>100)throw Error('تحقق من السؤال والإجابة');return{q,a}});if(bank[l].length>100)throw Error('عدد الأسئلة للحرف يتجاوز الحد المسموح')}
   const body=JSON.stringify(bank,null,2);
   const get=await fetch('https://api.github.com/repos/azoz1711-jpg/hurouf/contents/questions.json',{headers:{Authorization:'Bearer '+githubToken,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
   if(!get.ok)throw Error('تعذر قراءة ملف الأسئلة من GitHub');
   const current=await get.json();
   const put=await fetch('https://api.github.com/repos/azoz1711-jpg/hurouf/contents/questions.json',{method:'PUT',headers:{Authorization:'Bearer '+githubToken,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:JSON.stringify({message:'Update question bank from editor',content:Buffer.from(body,'utf8').toString('base64'),sha:current.sha})});
   if(!put.ok){const detail=await put.text();console.error('GitHub question save failed',put.status,detail.slice(0,500));throw Error('رفض GitHub حفظ ملف الأسئلة')}
   BANK=bank;for(const r of rooms.values()){if(!r.R)r.bank=JSON.parse(JSON.stringify(bank))}
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({ok:true,count:Object.values(bank).reduce((n,a)=>n+a.length,0)}));
  }catch(e){res.writeHead(400,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:e.message||'تعذر حفظ بنك الأسئلة'}))}});
  return
 }
 if(pathname==='/questions.json'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});return res.end(JSON.stringify(BANK))}
 const f=files[pathname];if(!f){res.writeHead(404);return res.end('404')}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/json; charset=utf-8','Cache-Control':'no-store'});fs.createReadStream(path.join(__dirname,f)).pipe(res)
});
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let s='';for(let i=0;i<6;i++)s+=alphabet[Math.random()*alphabet.length|0];return s}
function broadcast(r){r.last=Date.now();for(const c of r.clients)if(c.readyState===1)c.send(JSON.stringify(view(r,c.role==='mod')))}
function event(r,type,extra={}){r.ev={id:++r.seq,type,...extra}}
function makeRoom(id,host){const letters=[...AR.filter(x=>(BANK[x]||[]).length)].sort(()=>Math.random()-.5).slice(0,25);const r={id,host,clients:new Set(),bank:JSON.parse(JSON.stringify(BANK)),names:['الفريق البرتقالي','الفريق الأخضر'],cells:letters.map(l=>({l,o:0})), turn:1,started:false,over:false,win:null,R:null,seq:0,ev:{id:0,type:'new'},last:Date.now(),used:new Set()};rooms.set(id,r);return r}
function roomCode(){let x;do{x=code()}while(rooms.has(x));return x}
function winPath(r,t){const id=(a,b)=>a*5+b,starts=[];for(let k=0;k<5;k++){const i=t===1?id(0,k):id(k,0);if(r.cells[i]?.o===t)starts.push(i)}const prev=new Map(starts.map(i=>[i,-1])),q=[...starts];while(q.length){const i=q.shift(),a=i/5|0,b=i%5;if(t===1?a===4:b===4){const p=[];for(let x=i;x!==-1;x=prev.get(x))p.push(x);return p}const neighbors=[[a,b-1],[a,b+1]];for(const A of [a-1,a+1])if(A>=0&&A<5){if(a%2===0){neighbors.push([A,b],[A,b+1])}else{neighbors.push([A,b],[A,b-1])}}for(const[A,B]of neighbors){if(A<0||A>4||B<0||B>4)continue;const j=id(A,B);if(r.cells[j]?.o===t&&!prev.has(j)){prev.set(j,i);q.push(j)}}}return null}
function clearTimer(r){clearTimeout(r.timer);r.timer=null}
function reopenQuestion(r,reason='question-reopened'){const R=r.R;if(!R)return;R.phase='open';R.eligible=0;R.until=0;event(r,reason);clearTimer(r)}
function award(r,t){const R=r.R;if(!R||!Number.isInteger(t)||![1,2].includes(t)||R.q===undefined||R.phase==='closed'||r.over||r.cells[R.i]?.o)return;clearTimer(r);r.cells[R.i].o=t;r.turn=t;const p=winPath(r,t);if(p){r.over=true;r.win={t,path:p}}R.phase='closed';R.until=Date.now()+2500;event(r,p?'win':'capture',{team:t});clearTimer(r);broadcast(r);r.timer=setTimeout(()=>{if(r.R===R){r.R=null;broadcast(r)}},2550)}
function settle(r,ok,t){const R=r.R;if(!R||!['answer1','answer2','answerOpen'].includes(R.phase))return;delete R.beforeBuzz;if(ok)return award(r,t);clearTimer(r);
 if(R.phase==='answer1'){
  if(R.source==='read'){R.phase='read2';R.until=0;event(r,'resume-reading',{team:t})}
  else {R.phase='steal';R.eligible=3-t;R.until=Date.now()+10000;event(r,'steal-open',{team:R.eligible});clearTimer(r);r.timer=setTimeout(()=>{if(r.R===R&&R.phase==='steal'){reopenQuestion(r,'steal-expired');broadcast(r)}},10000)}
 }else if(R.phase==='answer2'||R.phase==='answerOpen'){reopenQuestion(r)}
 broadcast(r)}
function skip(r,reason='skip'){const R=r.R;if(!R)return;clearTimer(r);r.turn=3-r.turn;r.R=null;event(r,reason);broadcast(r)}
function pick(r,i){if(r.R||r.over||!Number.isInteger(i)||!r.cells[i]||r.cells[i].o)return;r.bank=JSON.parse(JSON.stringify(BANK));r.started=true;const l=r.cells[i].l,list=r.bank[l]||[];if(!list.length)return;r.R={i,l,questions:list.map(x=>({q:String(x.q),a:String(x.a)})),phase:'choose',first:0,eligible:0,source:'read',until:0};event(r,'pick',{i,l});broadcast(r)}
function questionKey(l,q){return String(q||'').trim().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ').toLowerCase()}
function chooseQuestion(r,n){const R=r.R;if(!R||R.phase!=='choose'||!Number.isInteger(n)||!R.questions?.[n])return;const q=R.questions[n];r.used.add(questionKey(R.l,q.q));askedQuestions.add(questionKey(R.l,q.q));R.q=q.q;R.a=q.a;delete R.questions;R.phase='read';event(r,'question-ready',{i:R.i,l:R.l});broadcast(r)}
function chooseRandomQuestion(r,excluded){const R=r.R;if(!R||R.phase!=='choose')return;const known=new Set(Array.isArray(excluded)?excluded.filter(x=>typeof x==='string').slice(0,100).map(x=>x.replace(/^[\u0621-\u064a]\|/,'')):[]);const options=R.questions.map((q,i)=>({i,key:questionKey(R.l,q.q)})).filter(x=>!r.used.has(x.key)&&!askedQuestions.has(x.key)&&!known.has(x.key));if(!options.length){event(r,'questions-exhausted');broadcast(r);return}chooseQuestion(r,options[Math.floor(Math.random()*options.length)].i)}
function pickRandom(r){if(r.R||r.over)return;const choices=r.cells.map((cell,i)=>cell.o?null:i).filter(i=>i!==null);if(!choices.length)return;pick(r,choices[Math.random()*choices.length|0])}
function rechooseQuestion(r){const R=r.R;if(!R||R.phase==='closed'||R.phase==='choose'||r.over)return;const list=r.bank[R.l]||[];if(!list.length)return;clearTimer(r);r.R={i:R.i,l:R.l,questions:list.map(x=>({q:String(x.q),a:String(x.a)})),phase:'choose',first:0,eligible:0,source:'read',until:0};event(r,'rechoose',{i:R.i,l:R.l});broadcast(r)}
function cancelPick(r){if(r.R?.phase!=='choose')return;r.R=null;event(r,'cancel-pick');broadcast(r)}
function startAnswer(r,t,source,player){const R=r.R;R.buzzPlayer=player||'';R.beforeBuzz={phase:R.phase,first:R.first,eligible:R.eligible,until:R.until,remaining:Math.max(0,(R.until||0)-Date.now())};R.first=R.first||t;R.eligible=t;R.source=source;R.phase=source==='steal'?'answer2':source==='open'?'answerOpen':'answer1';R.until=Date.now()+5000;event(r,'buzz',{team:t,player:player||''});clearTimer(r);r.timer=setTimeout(()=>{if(r.R!==R)return;if(R.phase==='answer1'){if(R.source==='read'){R.phase='read2';R.until=0;event(r,'answer-timeout',{team:t})}else{R.phase='steal';R.eligible=3-t;R.until=Date.now()+10000;event(r,'steal-open',{team:R.eligible});r.timer=setTimeout(()=>{if(r.R===R&&R.phase==='steal'){reopenQuestion(r,'steal-expired');broadcast(r)}},10000)}}else if(R.phase==='answerOpen'||R.phase==='answer2'){reopenQuestion(r)}else reopenQuestion(r,'attempt-expired');broadcast(r)},5000);broadcast(r)}
function buzz(r,t,player){const R=r.R;if(!R||![1,2].includes(t))return;if(R.phase==='read'&&!R.first)startAnswer(r,t,'read',player);else if(R.phase==='free')startAnswer(r,t,'free',player);else if(R.phase==='open')startAnswer(r,t,'open',player);else if(R.phase==='steal'&&R.eligible===t)startAnswer(r,t,'steal',player)}
function resetBuzz(r){const R=r.R,b=R?.beforeBuzz;if(!b||!['answer1','answer2','answerOpen','read2'].includes(R.phase))return;clearTimer(r);R.phase=b.phase;R.first=b.first;R.eligible=b.eligible;R.until=0;delete R.beforeBuzz;if((b.phase==='free'||b.phase==='steal')&&b.remaining>0){R.until=Date.now()+b.remaining;r.timer=setTimeout(()=>{if(r.R===R&&R.phase===b.phase){reopenQuestion(r,'buzz-window-expired');broadcast(r)}},b.remaining)}else if(b.phase==='free'||b.phase==='steal'){reopenQuestion(r,'buzz-window-expired')}event(r,'buzz-reset');broadcast(r)}
function doneReading(r){const R=r.R;if(!R)return;delete R.beforeBuzz;if(R.phase==='open'){skip(r,'host-ended-question');return}if(R.phase==='read'&&!R.first){R.phase='free';R.until=Date.now()+10000;event(r,'reading-done');clearTimer(r);r.timer=setTimeout(()=>{if(r.R===R&&R.phase==='free'){reopenQuestion(r,'free-expired');broadcast(r)}},10000)}else if(R.phase==='read2'&&R.first){R.phase='steal';R.eligible=3-R.first;R.until=Date.now()+10000;event(r,'steal-open',{team:R.eligible});clearTimer(r);r.timer=setTimeout(()=>{if(r.R===R&&R.phase==='steal'){reopenQuestion(r,'steal-expired');broadcast(r)}},10000)}broadcast(r)}
function roster(r){return [1,2].map(t=>[...r.clients].filter(c=>c.role==='t'+t&&c.player).map(c=>c.player))}
function counts(r){const c={tv:0,mod:0,t1:0,t2:0};for(const x of r.clients)c[x.role]++;return c}
function view(r,priv){const R=r.R;const secret=priv?(R?.phase==='choose'?{questions:R.questions.map(x=>x.q)}:R&&R.q!==undefined?{q:R.q,a:R.a}:{ }):{};return{type:'state',now:Date.now(),room:r.id,names:r.names,cells:r.cells,turn:r.turn,started:r.started,over:r.over,win:r.win,conn:counts(r),...(priv?{players:roster(r)}:{}),ev:r.ev,R:R?{i:R.i,l:R.l,phase:R.phase,first:R.first,eligible:R.eligible,source:R.source,until:R.until,...(priv?{canResetBuzz:!!R.beforeBuzz&&['answer1','answer2','answerOpen','read2'].includes(R.phase),buzzPlayer:R.buzzPlayer||''}:{}),...secret}:null}}
function action(r,c,m){const role=c.role;if(!m||typeof m!=='object')return;if(role==='tv'){
 if(m.type==='bank'&&m.bank&&typeof m.bank==='object'){const bank={};for(const l of AR){bank[l]=Array.isArray(m.bank[l])?m.bank[l].filter(x=>x&&typeof x.q==='string'&&typeof x.a==='string').map(x=>({q:x.q.trim().slice(0,300),a:x.a.trim().slice(0,100)})).filter(x=>x.q&&x.a).slice(0,100):[]}r.bank=bank;if(!r.R&&r.cells.every(c=>!c.o)){const available=AR.filter(l=>r.bank[l]?.length);r.cells=[...available].sort(()=>Math.random()-.5).slice(0,25).map(l=>({l,o:0}))}event(r,'bank-updated');broadcast(r)}
 if(m.type==='names'&&Array.isArray(m.names)){r.names=[0,1].map(i=>String(m.names[i]||'').trim().slice(0,24)||`الفريق ${i+1}`);broadcast(r)}
 if(m.type==='new'){clearTimer(r);r.cells=[...AR.filter(x=>(r.bank[x]||[]).length)].sort(()=>Math.random()-.5).slice(0,25).map(l=>({l,o:0}));r.turn=+m.first===2?2:1;r.started=false;r.over=false;r.win=null;r.R=null;event(r,'new');broadcast(r)}
 }
 if(role==='mod'){if(m.type==='pick')pick(r,+m.i);else if(m.type==='pickRandom')pickRandom(r);else if(m.type==='question')chooseQuestion(r,+m.i);else if(m.type==='randomQuestion')chooseRandomQuestion(r,m.excluded);else if(m.type==='award')award(r,+m.team);else if(m.type==='resetBuzz')resetBuzz(r);else if(m.type==='rechoose')rechooseQuestion(r);else if(m.type==='cancelPick')cancelPick(r);else if(m.type==='done')doneReading(r);else if(m.type==='judge')settle(r,!!m.ok,RTeam(r));else if(m.type==='skip')skip(r);else if(m.type==='buzz')buzz(r,+m.team)}
 if((role==='t1'||role==='t2')&&m.type==='buzz')buzz(r,role==='t1'?1:2,c.player)
}
function RTeam(r){return r.R?.phase==='answer2'?r.R.eligible:r.R?.eligible}
const wss=new WebSocketServer({server,path:'/ws',perMessageDeflate:false});
wss.on('connection',(c,req)=>{const u=new URL(req.url,'http://localhost'),role=u.searchParams.get('role'),id=(u.searchParams.get('room')||'').toUpperCase(),host=u.searchParams.get('host')||'';if(!/^[A-Z2-9]{6}$/.test(id)||!['tv','mod','t1','t2'].includes(role)){c.close(1008,'invalid room or role');return}if((role==='tv'||role==='mod')&&!/^[a-f0-9]{32}$/i.test(host)){c.send(JSON.stringify({type:'error',message:'رابط المضيف غير صالح'}));c.close(1008,'missing host key');return}let r=rooms.get(id);if(!r&&role==='tv')r=makeRoom(id,host);if((role==='tv'||role==='mod')&&r?.host!==host){c.send(JSON.stringify({type:'error',message:'لا تملك صلاحية المضيف لهذه الغرفة'}));c.close(1008,'host authorization failed');return}if(!r){c.send(JSON.stringify({type:'error',message:'الغرفة غير موجودة'}));c.close();return}if(role==='t1'||role==='t2'){const player=(u.searchParams.get('player')||'').trim().replace(/\s+/g,' ');if(player.length<2||player.length>24||/[\p{Script=Hebrew}\p{Cc}\p{Cf}]/u.test(player)){c.send(JSON.stringify({type:'error',message:'أدخل اسم لاعب صالحًا من حرفين إلى ٢٤ حرفًا'}));c.close(1008,'invalid player name');return}c.player=player}c.role=role;r.clients.add(c);c.send(JSON.stringify(view(r,role==='mod')));broadcast(r);c.on('message',raw=>{try{const m=JSON.parse(raw);if(m.type!=='ping')action(r,c,m)}catch{}});c.on('close',()=>{r.clients.delete(c);broadcast(r)})});
const PORT=process.env.PORT||3000;
if(require.main===module){setInterval(()=>{for(const[id,r]of rooms)if(!r.clients.size&&Date.now()-r.last>6*3600000){clearTimer(r);rooms.delete(id)}},600000);server.listen(PORT,()=>console.log('listening',PORT))}
module.exports={server,winPath};
