// A pretend Hue Bridge, for building without one. The parts of the real one's local interface that Home uses: be found,
// make a user after the button is pressed, read the lamps, change one.   node lights/pretend-bridge.js [port]
// It refuses what a real one refuses, as Philips describes it. Extra pages here only: /press is the button, /state shows
// the lamps and everything asked, /hand?id=2&bri=90 is somebody in the room changing a lamp.
// A test may set: delay (ms before each answer), down (never answers), eases (reports a lamp part way through a change).
const http=require('http'),dgram=require('dgram');
const GAMUT=[[.6915,.3083],[.17,.7],[.1532,.0475]],COLOR='Extended color light',WHITE='Color temperature light',DIM='Dimmable light';
// The color of a white of so many mireds, near enough.
function white(ct){const T=1e6/ct,x=T<4000?-.2661239e9/T**3-.2343589e6/T**2+.8776956e3/T+.17991:-3.0258469e9/T**3+2.1070379e6/T**2+.2226347e3/T+.24039;
  return[x,T<2222?-1.1063814*x**3-1.3481102*x*x+2.18555832*x-.20219683:T<4000?-.9549476*x**3-1.37418593*x*x+2.09137015*x-.16748867:3.081758*x**3-5.8733867*x*x+3.75112997*x-.37001483].map(v=>+v.toFixed(4))}
function hs(h,s){h=h/65536*6;s/=254;const f=n=>{const k=(n+h)%6;return(1-s*Math.max(0,Math.min(k,4-k,1)))**2.2},r=f(5),g=f(3),b=f(1),X=r*.4124+g*.3576+b*.1805,Y=r*.2126+g*.7152+b*.0722,Z=r*.0193+g*.1192+b*.9505;return[X,Y].map(v=>+(v/(X+Y+Z)).toFixed(4))}
function reach(p){let best=p,least=1e9;const side=GAMUT.map((a,i)=>{const b=GAMUT[(i+1)%3],d=[b[0]-a[0],b[1]-a[1]],t=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2))),q=[a[0]+t*d[0],a[1]+t*d[1]],n=Math.hypot(p[0]-q[0],p[1]-q[1]);if(n<least){least=n;best=q}return d[0]*(p[1]-a[1])-d[1]*(p[0]-a[0])>0});return side.every(x=>x===side[0])?p:best.map(v=>+v.toFixed(4))}
function lamp(name,on,bri,type,ct){type=type||COLOR;ct=ct||366;const state={on,bri,alert:'none',mode:'homeautomation',reachable:true};if(type!==DIM)Object.assign(state,{ct,colormode:'ct'});if(type===COLOR)Object.assign(state,{hue:8402,sat:140,effect:'none',xy:white(ct)});
  return{state,type,name,capabilities:{control:Object.assign({mindimlevel:200},type===COLOR?{colorgamuttype:'C',colorgamut:GAMUT}:{},type===DIM?{}:{ct:{min:153,max:type===COLOR?500:454}})}}}
function bridge(o){
  o=o||{};const B={pressed:0,users:{test:1},log:[],delay:o.delay||0,down:false,eases:false,lights:o.lights||{1:lamp('Left lamp',true,180),2:lamp('Shelf',true,120),3:lamp('Right lamp',true,180),4:lamp('Hall',false,254)}},trips={};
  // Changes one lamp and answers as the bridge does, a line for each thing asked.
  function change(id,c){const l=B.lights[id],s=l.state,was=seen(id),out=[];if(c.on!==undefined){s.on=!!c.on;out.push({success:{['/lights/'+id+'/state/on']:s.on}})}
    for(const k of Object.keys(c)){if(k==='on'||k==='transitiontime')continue;const at='/lights/'+id+'/state/'+k,no=(type,description)=>out.push({error:{type,address:at,description}});
      if(s[k]===undefined)no(6,'parameter, '+k+', not available');else if(!s.on)no(201,'parameter, '+k+', is not modifiable. Device is set to off.');
      else if(k==='bri'&&!(c.bri>=1&&c.bri<=254)||k==='ct'&&!(c.ct>=153&&c.ct<=500)||k==='xy'&&!(Array.isArray(c.xy)&&c.xy.every(v=>v>=0&&v<=1)))no(7,'invalid value, '+c[k]+', for parameter, '+k);
      else{s[k]=k==='xy'?reach(c.xy):c[k];if(k==='xy')s.colormode='xy';if(k==='ct'){s.colormode='ct';if(s.xy)s.xy=white(c.ct)}if(k==='hue'||k==='sat'){s.colormode='hs';s.xy=hs(s.hue,s.sat)}out.push({success:{[at]:c[k]}})}}
    trips[id]={from:was,at:Date.now(),ms:(c.transitiontime===undefined?4:c.transitiontime)*100};return out}
  // Where a lamp really is just now, part way through a change.
  function seen(id){const s=Object.assign({},B.lights[id].state),t=trips[id];if(!t)return s;const k=Math.min(1,(Date.now()-t.at)/Math.max(1,t.ms)),mix=(a,b)=>a+(b-a)*k;s.bri=Math.round(mix(t.from.bri,s.bri));if(s.xy)s.xy=s.xy.map((v,i)=>+mix(t.from.xy[i],v).toFixed(4));if(s.ct)s.ct=Math.round(mix(t.from.ct,s.ct));return s}
  const tell=id=>Object.assign({},B.lights[id],{state:B.eases?seen(id):Object.assign({},B.lights[id].state)});
  B.hand=change;B.seen=seen;B.told=(id,method)=>B.log.filter(x=>x.method===(method||'PUT')&&(!id||x.id===String(id)));
  const s=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{
    if(q.url==='/press'||q.url==='/state'||q.url.startsWith('/hand?')){r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Content-Type','application/json');
      if(q.url==='/press')B.pressed=Date.now();if(q.url.startsWith('/hand?')){const c={};let id;new URL(q.url,'http://x').searchParams.forEach((v,k)=>{if(k==='id')id=v;else c[k]=JSON.parse(v)});if(B.lights[id])change(id,c)}
      return r.end(JSON.stringify({lights:Object.fromEntries(Object.keys(B.lights).map(id=>[id,Object.assign({},B.lights[id],{state:seen(id)})])),log:B.log.slice(-60)}))}
    if(B.down)return;setTimeout(()=>{if(!q.socket.destroyed||q.method==='PUT')answer(q,r,b)},B.delay)})});
  function answer(q,r,b){
    const p=q.url.split('?')[0].split('/').filter(Boolean),send=x=>r.end(JSON.stringify(x)),no=(type,description)=>send([{error:{type,address:q.url,description}}]);
    r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS, PUT, DELETE, HEAD');r.setHeader('Access-Control-Allow-Headers','Content-Type');r.setHeader('Content-Type','application/json');
    if(q.method==='OPTIONS')return r.end();if(p[0]!=='api')return r.writeHead(404).end();
    let c={};try{c=JSON.parse(b||'{}')}catch(e){return no(2,'body contains invalid json')}
    if(p.length===1&&q.method==='POST'){if(!c.devicetype)return no(5,'missing parameters in body');if(Date.now()-B.pressed>30000)return no(101,'link button not pressed');const u='pretend'+Math.random().toString(36).slice(2);B.users[u]=c.devicetype;return send([{success:{username:u}}])}
    if(p[p.length-1]==='config'&&!B.users[p[1]])return send({name:'Pretend Bridge',bridgeid:'001788FFFE000000',modelid:'BSB002',apiversion:'1.60.0'});
    if(!B.users[p[1]])return no(1,'unauthorized user');
    if(p[2]==='lights'&&p.length===3)return send(Object.fromEntries(Object.keys(B.lights).map(id=>[id,tell(id)])));
    if(p[2]==='lights'&&!B.lights[p[3]])return no(3,'resource, '+q.url+', not available');
    if(p[2]==='lights'&&p.length===4&&q.method==='GET'){B.log.push({method:'GET',id:p[3],at:Date.now()});return send(tell(p[3]))}
    if(p[2]==='lights'&&p[4]==='state'&&q.method==='PUT'){B.log.push({method:'PUT',id:p[3],at:Date.now(),change:c});return send(change(p[3],c))}
    no(4,'method not available')}
  /* The way a bridge says where it is: it answers a question for _hue._tcp. This one listens on this computer only, not to
     the network, so nothing but a test can ask it. */
  B.announce=()=>new Promise(ok=>{const u=dgram.createSocket('udp4');u.on('message',(m,from)=>{
      if(!m.includes(Buffer.from('\x04_hue\x04_tcp\x05local\0','latin1')))return;
      const n=x=>Buffer.concat(x.split('.').map(w=>Buffer.concat([Buffer.from([w.length]),Buffer.from(w)]))),rec=(name,type,data)=>{const h=Buffer.alloc(10);h.writeUInt16BE(type,0);h.writeUInt16BE(1,2);h.writeUInt32BE(120,4);h.writeUInt16BE(data.length,8);return Buffer.concat([name,h,data])},
        head=Buffer.from([m[0],m[1],0x84,0,0,1,0,1,0,0,0,2]),ask=Buffer.concat([n('_hue._tcp.local'),Buffer.from([0,0,12,0,1])]),service=Buffer.from([0xc0,12]),port=Buffer.alloc(6);port.writeUInt16BE(B.port,4);
      const ptr=rec(service,12,Buffer.concat([n('Pretend Bridge'),service])),inst=Buffer.from([0xc0,head.length+ask.length+12]),host=Buffer.concat([n('pretend'),Buffer.from([0xc0,12+10])]);
      u.send(Buffer.concat([head,ask,ptr,rec(inst,33,Buffer.concat([port,host])),rec(host,1,Buffer.from([127,0,0,1]))]),from.port,from.address)});
    u.bind(0,'127.0.0.1',()=>{B.udp=u;ok(u.address().port)})});
  return new Promise(ok=>s.listen(o.port||0,'127.0.0.1',()=>{B.port=s.address().port;B.host='127.0.0.1:'+B.port;B.close=()=>{s.close();s.closeAllConnections();if(B.udp){B.udp.close();B.udp=null}};ok(B)}))}
module.exports=bridge;Object.assign(bridge,{lamp,WHITE,DIM});
if(require.main===module)bridge({port:+process.argv[2]||8899}).then(b=>console.log('Pretend bridge on http://'+b.host+'  (user: test; /press is the button; /state shows the lamps)'));
