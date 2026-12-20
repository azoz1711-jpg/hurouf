function Net(role,room,on){
 let ws,off=0,open=false;const q=[];
 const me={send:o=>{const s=JSON.stringify(o);if(open)ws.send(s);else q.push(s)},now:()=>Date.now()+off};
 (function c(){
  ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/ws?room='+room+'&role='+role);
  ws.onopen=()=>{open=true;q.splice(0).forEach(s=>ws.send(s));on({type:'open'})};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.now)off=m.now-Date.now();on(m)};
  ws.onclose=()=>{open=false;on({type:'close'});setTimeout(c,1500)};
 })();
 setInterval(()=>{if(open)ws.send('{"type":"ping"}')},20000);
 return me}
