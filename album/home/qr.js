// A small QR code writer: short addresses only (up to 84 letters), medium error correction, drawn as one SVG path.
window.QR=(function(){
  'use strict';
  var KIND={2:[44,16,1],3:[70,26,1],4:[100,18,2],5:[134,24,2]},EXP=[],LOG=[],i,x=1;
  for(i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=285}for(;i<512;i++)EXP[i]=EXP[i-255];
  function extra(data,n){var g=[1],r=data.concat(),i,j;for(i=0;i<n;i++){var h=g.concat(0);for(j=0;j<g.length;j++)if(g[j])h[j+1]^=EXP[LOG[g[j]]+i];g=h}
    for(i=0;i<n;i++)r.push(0);for(i=0;i<data.length;i++)if(r[i])for(var f=LOG[r[i]],k=0;k<=n;k++)if(g[k])r[i+k]^=EXP[LOG[g[k]]+f];return r.slice(data.length)}
  function make(text){
    var v=2;while(text.length>KIND[v][0]-KIND[v][1]*KIND[v][2]-2)v++;var K=KIND[v],size=17+4*v,room=K[0]-K[1]*K[2],bits='0100'+('0000000'+text.length.toString(2)).slice(-8),i,j,r,c;
    for(i=0;i<text.length;i++)bits+=('0000000'+text.charCodeAt(i).toString(2)).slice(-8);bits+='0000';while(bits.length%8)bits+='0';
    var data=[];for(i=0;i<bits.length&&data.length<room;i+=8)data.push(parseInt(bits.substr(i,8),2));for(i=0;data.length<room;i++)data.push(i%2?17:236);
    var each=room/K[2],blocks=[],all=[];for(i=0;i<K[2];i++){var b=data.slice(i*each,i*each+each);blocks.push([b,extra(b,K[1])])}
    for(i=0;i<each;i++)blocks.forEach(function(b){all.push(b[0][i])});for(i=0;i<K[1];i++)blocks.forEach(function(b){all.push(b[1][i])});
    var m=[],set=[];for(r=0;r<size;r++){m.push(Array(size).fill(0));set.push(Array(size).fill(0))}
    function put(r,c,on){if(r<0||c<0||r>=size||c>=size)return;m[r][c]=on?1:0;set[r][c]=1}
    [[3,3],[3,size-4],[size-4,3]].forEach(function(o){for(var y=-4;y<=4;y++)for(var x=-4;x<=4;x++){var d=Math.max(Math.abs(x),Math.abs(y));put(o[0]+y,o[1]+x,d!==2&&d<4)}});
    for(i=8;i<size-8;i++){put(6,i,i%2===0);put(i,6,i%2===0)}var a=size-7;for(r=-2;r<=2;r++)for(c=-2;c<=2;c++)put(a+r,a+c,Math.max(Math.abs(r),Math.abs(c))!==1);
    function format(mask){var d=mask,e;e=d<<10;for(var k=14;k>=10;k--)if(e>>k&1)e^=1335<<(k-10);var f=(d<<10|e)^21522;function on(n){return f>>n&1}
      for(k=0;k<6;k++)put(k,8,on(k));put(7,8,on(6));put(8,8,on(7));put(8,7,on(8));for(k=9;k<15;k++)put(8,14-k,on(k));for(k=0;k<8;k++)put(8,size-1-k,on(k));for(k=8;k<15;k++)put(size-15+k,8,on(k));put(size-8,8,1)}
    format(0);var n=0,up=true;for(c=size-1;c>0;c-=2){if(c===6)c--;for(i=0;i<size;i++){r=up?size-1-i:i;for(j=0;j<2;j++)if(!set[r][c-j]){m[r][c-j]=n<all.length*8?all[n>>3]>>(7-n%8)&1:0;n++}}up=!up}
    var MASK=[function(r,c){return(r+c)%2},function(r){return r%2},function(r,c){return c%3},function(r,c){return(r+c)%3},function(r,c){return(Math.floor(r/2)+Math.floor(c/3))%2},function(r,c){return r*c%2+r*c%3},function(r,c){return(r*c%2+r*c%3)%2},function(r,c){return((r+c)%2+r*c%3)%2}],best,least=1e9,plain=m;
    MASK.forEach(function(f,k){m=plain.map(function(row,r){return row.map(function(x,c){return set[r][c]?x:x^(f(r,c)?0:1)})});format(k);var p=score(m);if(p<least){least=p;best=m}});return best}
  function score(m){var s=0,n=m.length,dark=0;[m,m[0].map(function(_,c){return m.map(function(r){return r[c]})})].forEach(function(g){g.forEach(function(row){var t=row.join('');(t.match(/0{5,}|1{5,}/g)||[]).forEach(function(x){s+=x.length-2});for(var i=0;i+11<=n;i++){var w=t.substr(i,11);if(w==='10111010000'||w==='00001011101')s+=40}})});
    for(var r=0;r<n;r++)for(var c=0;c<n;c++){dark+=m[r][c];if(r&&c&&m[r][c]===m[r-1][c]&&m[r][c]===m[r][c-1]&&m[r][c]===m[r-1][c-1])s+=3}return s+Math.floor(Math.abs(dark/n/n-.5)*20)*10}
  return{make:make,svg:function(text){var m=make(text),n=m.length+8,d='';m.forEach(function(row,r){row.forEach(function(x,c){if(x)d+='M'+(c+4)+' '+(r+4)+'h1v1h-1z'})});return'<svg viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges" role="img" aria-label="QR code"><path d="'+d+'" fill="#000"/></svg>'}}
})();
