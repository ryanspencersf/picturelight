/* The weather over Terra. NASA's GIBS gives what two satellites over the equator, GOES West and GOES East, see of the clouds, by day and by night,
   every hour. They are laid over the painted Earth by the television's graphics chip, together with the light of the Sun.
   Air.paint(view, moment, then) draws one view of the globe; Air.day() is the last day as a list of hours. */
var Air=(function(){
  'use strict';
  var HOUR=3600000,D=Math.PI/180,W=1024,H=640,NORTH=72,SOUTH=-40,MID=-120,URL_='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&CRS=EPSG:4326&FORMAT=image/jpeg&STYLES=&LAYERS=GOES-';
  // Which satellite sees which part best, from the left edge of the piece of world we need: 150 east, over the date line, to 30 west.
  var PARTS=[['West',150,180],['West',-180,-105],['East',-105,-30]];
  var kept={},canvas=null,gl=null,prog,at={},grid=null,art={key:''},cloud={},none,failed=false;
  function wide(p){return p[2]-p[1]}
  function name(t){return new Date(t).toISOString().slice(0,19)+'Z'}
  function open(url){return new Promise(function(ok,no){var i=new Image();if(/^(https?|blob):/.test(url))i.crossOrigin='anonymous';i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=no;i.src=url})}
  // One hour of cloud, w points across. Pictures are kept as they came, so that a day of them is about 4 MB. A piece that has not been published is nearly empty.
  function hour(t,w){var key=t+'/'+w;if(kept[key])return kept[key];var h=Math.round(w*(NORTH-SOUTH)/180);
    return kept[key]=Promise.all(PARTS.map(function(p){return fetch(URL_+p[0]+'_ABI_GeoColor&TIME='+name(t)+'&BBOX='+[SOUTH,p[1],NORTH,p[2]].join()+'&WIDTH='+Math.round(w*wide(p)/180)+'&HEIGHT='+h).then(function(r){if(!r.ok)throw Error(r.status);return r.blob()}).then(function(b){if(b.size<w*3)throw Error('nothing yet');return b})})).catch(function(e){delete kept[key];throw e})}
  function forget(before){Object.keys(kept).forEach(function(k){if(+k.split('/')[0]<before)delete kept[k]})}
  // The newest hour there is a picture of.
  function newest(){var t=Math.floor((Date.now()-40*60000)/HOUR)*HOUR;return hour(t,W).then(function(){return t},function(){return hour(t-HOUR,W).then(function(){return t-HOUR})})}
  // The last whole day, the oldest hour first, two at a time so the television is not kept busy. Hours that are missing are left out.
  function day(last){var list=[],k=24,left=[];for(;k>=0;k--)list.push(last-k*HOUR);var have=[];function next(){var t=list.shift();if(t===undefined)return Promise.resolve();return hour(t,W).then(function(){have.push(t)},function(){}).then(next)}
    return Promise.all([next(),next()]).then(function(){forget(last-25*HOUR);return have.sort()})}

  /* ---- The graphics chip ---- */
  var VS='precision highp float;attribute vec2 a;uniform vec4 g;uniform vec2 o,s;uniform vec3 sun;uniform float tilt;varying vec2 v,c;varying vec3 lit,air;varying float dark,on,sunny;'+
    'void main(){vec2 px=o+a*s,p=vec2(px.x-g.x,g.y-px.y)/g.z;float r=length(p),f=r>.999?.999/r:1.;vec3 q=vec3(p*f,0.);q.z=sqrt(max(0.,1.-dot(q.xy,q.xy)));'+
    'float mu=dot(q,sun),l=pow(smoothstep(-.04,.52,mu),.8),low=1.-smoothstep(.02,.36,mu),gold=exp(-pow((mu-.07)/.06,2.)),rose=exp(-pow((mu+.005)/.045,2.));'+
    'lit=vec3(l*1.04+gold*.20+rose*.11,l*(1.04-.20*low)+gold*.115+rose*.045,l*(1.04-.36*low)+gold*.06+rose*.055);dark=1.-smoothstep(-.13,.05,mu);sunny=smoothstep(-.05,.12,mu);'+
    'float rim=pow(1.-q.z,2.8)*smoothstep(-.14,.34,mu)*(r>1.?exp(-(r-1.)*55.):1.);air=rim*vec3(.10,.24,.50);on=r;'+
    'float Y=q.y*cos(tilt)+q.z*sin(tilt),Z=q.z*cos(tilt)-q.y*sin(tilt),la=asin(clamp(Y,-1.,1.))*57.29578,lo=atan(q.x,Z)*57.29578;c=vec2((lo+90.)/180.,('+NORTH+'.-la)/'+(NORTH-SOUTH)+'.);v=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}';
  /* How much cloud there is in a picture. By day cloud is what is white; by night high cloud is gray and low cloud blue, and what is orange is a city.
     The ground is in the pictures too, but it is never as white. */
  var FS='precision mediump float;varying highp vec2 v,c;varying vec3 lit,air;varying float dark,sunny;varying highp float on;uniform sampler2D dayT,nightT,A,B;uniform float mixB,much,seed,edge;'+
    'float cl(vec3 g){float lo=min(min(g.r,g.g),g.b),hi=max(max(g.r,g.g),g.b),d=smoothstep(.30,.92,lo)*(1.-smoothstep(.12,.34,hi-lo)),n=smoothstep(.20,.86,g.g)*(1.-smoothstep(.05,.2,g.r-g.b));return mix(n,d,sunny);}'+
    'float at(highp vec2 p){float e=smoothstep(0.,.06,p.y)*smoothstep(1.,.95,p.y);return e*much*mix(cl(texture2D(A,p).rgb),cl(texture2D(B,p).rgb),mixB);}'+
    'void main(){vec3 d=texture2D(dayT,v).rgb,n=texture2D(nightT,v).rgb;float in_=1.-smoothstep(.9965,.9995,on),k=at(c)*in_,under=at(c+vec2(-.0022,-.0030))*in_,up=at(c+vec2(.0018,.0024))*in_;'+
    'float side=clamp((k-up)*.34,-.16,.10);d*=1.-.36*under*(1.-k);d=mix(d,(.60+.32*k)*(1.+side)*vec3(.985,.995,1.02),k*.95);'+
    'n=mix(n,n*.42+vec3(.105,.126,.178)*(.35+.65*k)*(1.+side*2.),k);vec3 o=n*dark+d*lit+air;float a=1.-smoothstep(1.004,1.09,on);o*=step(on,1.12);'+
    'o+=(fract(sin(dot(v,vec2(12.9898,78.233))+seed)*43758.5453)-.5)/255.*min(1.,(o.r+o.g+o.b)*60.);float z=edge>.5?max(a,0.):1.;gl_FragColor=vec4(o*z,z);}';
  function start(){if(gl||failed)return!!gl;canvas=document.createElement('canvas');gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096){failed=true;gl=null;return false}
    function part(kind,text){var s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
    try{prog=gl.createProgram();gl.attachShader(prog,part(gl.VERTEX_SHADER,VS));gl.attachShader(prog,part(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(prog,0,'a');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('link')}catch(e){failed=true;gl=null;return false}
    gl.useProgram(prog);['g','o','s','sun','tilt','dayT','nightT','A','B','mixB','much','seed','edge'].forEach(function(n){at[n]=gl.getUniformLocation(prog,n)});['dayT','nightT','A','B'].forEach(function(n,i){gl.uniform1i(at[n],i)});
    none=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0]));
    canvas.addEventListener('webglcontextlost',function(){gl=null;art={key:''};cloud={};grid=null});net(120,68);return true}
  function texture(){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p[0],p[1])});return t}
  // The light and the map are worked out at the knots of a net, and only the pictures at every point.
  function net(nx,ny){var p=[],i=[],x,y;for(y=0;y<=ny;y++)for(x=0;x<=nx;x++)p.push(x/nx,y/ny);for(y=0;y<ny;y++)for(x=0;x<nx;x++){var a=y*(nx+1)+x,b=a+nx+1;i.push(a,b,a+1,a+1,b,b+1)}
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(p),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(i),gl.STATIC_DRAW);grid=i.length}
  // Earth by day and by night for one view, a strip at a time, so never more than one strip is in memory twice.
  function load(v,path,strips){var key=path;if(art.key===key)return art.ready;drop();var mine=art={key:key},w=Math.round(v.W*v.K),h=Math.round(v.H*v.K),list=[];['day','night'].forEach(function(n){var t=mine[n]=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);for(var k=0;k<strips;k++)list.push([t,path+n+'-'+k+'.jpg',k*h/strips])});
    return mine.ready=list.reduce(function(p,s){return p.then(function(){return open(s[1])}).then(function(i){if(art!==mine||!gl)throw Error('gone');gl.bindTexture(gl.TEXTURE_2D,s[0]);gl.texSubImage2D(gl.TEXTURE_2D,0,0,s[2],gl.RGB,gl.UNSIGNED_BYTE,i)})},Promise.resolve()).catch(function(e){if(art===mine)art={key:''};throw e})}
  function drop(){if(gl){if(art.day)gl.deleteTexture(art.day);if(art.night)gl.deleteTexture(art.night)}art={key:''}}
  // An hour of cloud on the chip. Two or three are held at once.
  function cover(t,w){var key=t+'/'+w;if(cloud[key])return cloud[key].ready;var me=cloud[key]={};
    // Hour 0 is a piece of weather that comes with the theme, for a television without internet.
    return me.ready=(t?hour(t,w).then(function(b){return Promise.all(b.map(function(x){var u=URL.createObjectURL(x);return open(u).then(function(i){URL.revokeObjectURL(u);return i})}))}):open('art/terra/clouds.jpg').then(function(i){return[i]})).then(function(im){if(cloud[key]!==me||!gl)return;var c=document.createElement('canvas'),x=0;c.width=w;c.height=im[0].height;var g=c.getContext('2d',{alpha:false});im.forEach(function(i){g.drawImage(i,x,0);x+=i.width});
      me.t=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,c);c.width=c.height=0}).catch(function(e){if(cloud[key]===me)delete cloud[key];throw e})}
  function clear(keep){Object.keys(cloud).forEach(function(k){if(keep&&keep.indexOf(k)>=0)return;if(gl&&cloud[k].t)gl.deleteTexture(cloud[k].t);delete cloud[k]})}
  function has(k){return!!(k&&cloud[k]&&cloud[k].t)}
  /* Draws. a and b are hours of cloud, by key, and f how far it is from one to the other. points: how many to a pixel, fewer while it moves. */
  function paint(v,sun,a,b,f,much,points){if(!gl||!art.day)return false;var K=points||v.K,w=Math.round(v.W*K),h=Math.round(v.H*K);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);if(!has(a))a=has(b)?b:null;if(!has(b))b=a;
    gl.uniform4f(at.g,v.CX,v.CY,v.R,0);gl.uniform2f(at.o,v.X0,v.Y0);gl.uniform2f(at.s,v.W,v.H);gl.uniform3fv(at.sun,sun);gl.uniform1f(at.tilt,v.from*D);gl.uniform1f(at.mixB,f||0);gl.uniform1f(at.much,a?much===undefined?1:much:0);gl.uniform1f(at.seed,Math.random());gl.uniform1f(at.edge,v.sky?1:0);
    [art.day,art.night,a?cloud[a].t:none,b?cloud[b].t:none].forEach(function(t,i){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});gl.activeTexture(gl.TEXTURE0);gl.drawElements(gl.TRIANGLES,grid,gl.UNSIGNED_SHORT,0);return true}
  function end(){drop();clear();if(canvas&&gl){canvas.width=canvas.height=1}}
  return{start:start,load:load,cover:cover,clear:clear,has:has,paint:paint,newest:newest,day:day,end:end,get canvas(){return canvas},W:W,FINE:2048,HOUR:HOUR,MID:MID}
})();
