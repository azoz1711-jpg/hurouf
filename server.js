const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const FILES={'/':'index.html','/index.html':'index.html','/play.html':'play.html','/mod.html':'mod.html','/net.js':'net.js'};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const BANK=JSON.parse(fs.readFileSync(path.join(__dirname,'questions.json'),'utf8'));
const AR=[...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'],rooms=new Map(),N=[[0,-1],[0,1],[-1,0],[-1,1],[1,-1],[1,0]];
const srv=http.createServer((req,res)=>{
 const f=FILES[req.url.split('?')[0]];
 if(!f||!fs.existsSync(path.join(__dirname,f))){res.writeHead(404);return res.end('404')}
 res.writeHead(200,{'Content-Type':MIME[path.extname(f)],'Cache-Control':'no-cache'});
 fs.createReadStream(path.join(__dirname,f)).pipe(res)});
const has=(r,l)=>(r.bank[l]||[]).length>0,rnd=()=>Math.random()-.5;
function mkRoom(code){const r={code,cl:new Set(),bank:JSON.parse(JSON.stringify(BANK)),names:['الفريق البرتقالي','الفريق الفيروزي'],turn:1,seq:0,last:Date.now()};newGame(r);rooms.set(code,r);return r}
function newGame(r,first){
 clearTimeout(r.tm);
 const L=[...AR.filter(l=>has(r,l)).sort(rnd),...AR.filter(l=>!has(r,l)).sort(rnd)].slice(0,25);
 r.cells=L.map(l=>({l,o:0}));r.turn=first||1;r.over=false;r.win=null;r.R=null;r.rev=null;r.used={};E(r,{type:'new'});bc(r)}
function E(r,o){r.ev={k:++r.seq,...o}}
function timer(r,sec){clearTimeout(r.tm);const R=r.R;R.tot=sec;R.endsAt=sec?Date.now()+sec*1000:0;R.late=false;if(sec)r.tm=setTimeout(()=>{if(r.R===R){R.late=true;bc(r)}},sec*1000+30)}
function pick(r,i){
 if(r.R||r.over||!r.cells[i]||r.cells[i].o)return;
 const l=r.cells[i].l,list=r.bank[l]||[];if(!list.length)return;
 const u=r.used[l]=r.used[l]||[];let av=list.map((_,k)=>k).filter(k=>!u.includes(k));if(!av.length){u.length=0;av=list.map((_,k)=>k)}
 const k=av[Math.random()*av.length|0];u.push(k);r.rev=null;
 r.R={i,l,qa:list[k],ph:'read',att:0,first:0,p2team:0,done:false,buzzed:0,late:false,tot:0,endsAt:0};E(r,{type:'pick'});bc(r)}
function buzz(r,t){
 const R=r.R;if(!R||(t!=1&&t!=2))return;
 if(R.ph=='read'){R.att=t;R.ph='ans1';timer(r,3)}
 else if(R.ph=='free'){R.att=t;R.ph='ansf';timer(r,3)}
 else if(R.ph=='p2'&&t==R.p2team&&!R.buzzed){R.buzzed=t}
 else return;
 E(r,{type:'buzz',t});bc(r)}
function toP2(r){const R=r.R;R.ph='p2';R.p2team=3-R.first;R.att=0;R.buzzed=0;timer(r,10)}
function done(r){
 const R=r.R;if(!R)return;
 if(R.ph=='read'){R.done=true;R.ph='free';R.att=0;timer(r,0)}
 else if(R.ph=='read2'){R.done=true;toP2(r)}
 else R.done=true;
 bc(r)}
function judge(r,ok){
 const R=r.R;if(!R||!['ans1','ansf','p2'].includes(R.ph))return;
 const t=R.ph=='p2'?R.p2team:R.att;
 if(ok)return capture(r,t);
 E(r,{type:'wrong'});
 if(R.ph=='ans1'){R.first=t;R.att=0;if(R.done)toP2(r);else{R.ph='read2';timer(r,0)}}
 else{R.ph='free';R.att=0;R.buzzed=0;timer(r,0)}
 bc(r)}
function skip(r){
 const R=r.R;if(!R)return;clearTimeout(r.tm);
 const rev=r.rev={l:R.l,a:R.qa.a,until:Date.now()+7000};r.R=null;r.turn=3-r.turn;E(r,{type:'skip'});bc(r);
 setTimeout(()=>{if(r.rev===rev){r.rev=null;bc(r)}},7100)}
function winPath(r,t){
 const id=(a,b)=>a*5+b,st=[];for(let k=0;k<5;k++){const i=t==1?id(0,k):id(k,0);if(r.cells[i]&&r.cells[i].o==t)st.push(i)}
 const par={};st.forEach(i=>par[i]=-1);const q=[...st];
 while(q.length){const i=q.shift(),a=i/5|0,b=i%5;
  if(t==1?a==4:b==4){const p=[];for(let x=i;x!=-1;x=par[x])p.push(x);return p}
  for(const[da,db]of N){const A=a+da,B=b+db;if(A<0||B<0||A>4||B>4)continue;const j=id(A,B);if(r.cells[j]&&r.cells[j].o==t&&!(j in par)){par[j]=i;q.push(j)}}}
 return null}
function capture(r,t){
 const R=r.R;r.cells[R.i].o=t;r.turn=t;clearTimeout(r.tm);r.R=null;
 const p=winPath(r,t);if(p){r.over=true;r.win={t,path:p};E(r,{type:'win',t})}else E(r,{type:'cap',t});bc(r)}
function conn(r){const c={tv:0,mod:0,t1:0,t2:0};r.cl.forEach(w=>c[w.role]++);return c}
function view(r,priv){
 const R=r.R;
 return{type:'state',now:Date.now(),names:r.names,cells:r.cells,turn:r.turn,over:r.over,win:r.win,rev:r.rev,ev:r.ev,conn:conn(r),
  R:R?{i:R.i,l:R.l,ph:R.ph,att:R.att,first:R.first,p2:R.p2team,done:R.done,buzzed:R.buzzed,late:R.late,tot:R.tot,endsAt:R.endsAt,...(priv?{q:R.qa.q,a:R.qa.a}:{})}:null}}
function bc(r){r.last=Date.now();r.cl.forEach(w=>{if(w.readyState==1)w.send(JSON.stringify(view(r,w.role=='mod')))})}
function handle(r,ws,m){
 const role=ws.role;
 if(role=='tv'){
  if(m.type=='bank'&&m.bank&&typeof m.bank=='object'){
   const b={};for(const l of AR)if(Array.isArray(m.bank[l]))b[l]=m.bank[l].filter(x=>x&&x.q&&x.a).map(x=>({q:String(x.q),a:String(x.a)}));
   r.bank=b;if(!r.R&&r.cells.every(c=>!c.o))newGame(r,r.turn);else bc(r)}
  else if(m.type=='names'&&Array.isArray(m.names)){r.names=[0,1].map(i=>String(m.names[i]||'').trim().slice(0,24)||'الفريق '+(i+1));bc(r)}
 }
 if((role=='tv'||role=='mod')&&m.type=='new')newGame(r,+m.first||1);
 if(role=='mod'){
  if(m.type=='pick')pick(r,+m.i);else if(m.type=='done')done(r);else if(m.type=='judge')judge(r,!!m.ok);
  else if(m.type=='skip')skip(r);else if(m.type=='buzz')buzz(r,+m.t)}
 if((role=='t1'||role=='t2')&&m.type=='buzz')buzz(r,role=='t1'?1:2)}
const wss=new WebSocketServer({server:srv,path:'/ws'});
wss.on('connection',(ws,req)=>{
 const u=new URL(req.url,'http://x'),code=u.searchParams.get('room'),role=u.searchParams.get('role');
 if(!/^\d{4}$/.test(code||'')||!['tv','mod','t1','t2'].includes(role)){ws.close();return}
 let r=rooms.get(code);
 if(!r){if(role!='tv'){ws.send(JSON.stringify({type:'err',msg:'الغرفة غير موجودة، افتح شاشة اللعبة أولاً'}));ws.close();return}r=mkRoom(code)}
 ws.role=role;r.cl.add(ws);bc(r);
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(m&&m.type!='ping')handle(r,ws,m)});
 ws.on('close',()=>{r.cl.delete(ws);bc(r)})});
setInterval(()=>{for(const[c,r]of rooms)if(!r.cl.size&&Date.now()-r.last>6*3600e3)rooms.delete(c)},600e3);
const PORT=process.env.PORT||3000;srv.listen(PORT,()=>console.log('listening',PORT));
module.exports={srv};
