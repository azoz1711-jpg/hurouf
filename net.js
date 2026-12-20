function Net(role,room,on){
 let ws,off=0,open=false;const me={send:o=>{if(open)ws.send(JSON.stringify(o));return open},now:()=>Date.now()+off};
 (function c(){
  ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/ws?room='+encodeURIComponent(room)+'&role='+encodeURIComponent(role));
  ws.onopen=()=>{open=true;on({type:'open'})};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.now)off=m.now-Date.now();on(m)};
  ws.onclose=()=>{open=false;on({type:'close'});setTimeout(c,1500)};
 })();
 setInterval(()=>{if(open&&ws.readyState===WebSocket.OPEN)ws.send('{"type":"ping"}')},20000);
 return me}
