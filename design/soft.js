/* A softened copy of a picture, 320 pixels wide and already darkened, with a trace of grain so it never bands. It is shrunk and grown
   again in small steps, which every browser can do, so nothing depends on a canvas filter and nothing is blurred while things move.
   No step is larger than 256 by 256: above that a browser keeps a canvas on the graphics chip, below it in memory, and copying from one
   to the other makes a television stop and wait. */
function softCopy(image,at,blur,dim,trim){
  var W=320,H=180,f=at.split(' '),k=Math.max(W/image.naturalWidth,H/image.naturalHeight)*(1.040+(trim||0)*.02),iw=image.naturalWidth*k,ih=image.naturalHeight*k;
  function sheet(w,h){var c=document.createElement('canvas');c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));var x=c.getContext('2d',{alpha:false});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';return[c,x]}
  var a=sheet(W,H);var ex=W*(trim||0)*.01,ey=H*(trim||0)*.01;a[1].drawImage(image,-ex-(iw-W-2*ex)*parseFloat(f[0])/100,-ey-(ih-H-2*ey)*parseFloat(f[1])/100,iw,ih);
  var least=200/Math.max(1,blur*1.500),w=W,now=a[0];
  while(w>least*1.3){w=Math.max(least,w/1.6);var s=sheet(w,w*H/W);s[1].drawImage(now,0,0,s[0].width,s[0].height);now=s[0]}
  while(w<W){w=Math.min(W,w*1.6);var g=sheet(w,w*H/W);g[1].drawImage(now,0,0,g[0].width,g[0].height);now=g[0]}
  var x=now.getContext('2d');x.fillStyle='rgba(6,7,9,'+dim+')';x.fillRect(0,0,now.width,now.height);x.fillStyle=x.createPattern(softCopy.grain,'repeat');x.fillRect(0,0,now.width,now.height);return now}
softCopy.grain=(function(){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),d=x.createImageData(128,128);for(var i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()<.5?0:255;d.data[i+3]=Math.random()*2.4}x.putImageData(d,0,0);return c})();
/* The same for a part of the page itself: what is on it is painted roughly, a sixth of its size, softened, and laid on its own ground.
   It is only ever seen blurred, so blocks, covers, marks and lines of text in the right places and colors are enough. It is solid, so
   once it is up nothing behind it need be drawn. frame: the element it will fill. under: paints the ground, given the canvas and its
   size. parts: what to paint, from within root. pictures: covers already loaded, by address. much: how much of it shows. */
function softStill(frame,under,root,parts,blur,pictures,much){
  var W=320,H=180,s=frame.getBoundingClientRect(),zx=W/s.width,zy=H/s.height;
  function sheet(w,h,solid){var c=document.createElement('canvas');c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));var x=c.getContext('2d',{alpha:!solid});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';return[c,x]}
  function box(e){var r=e.getBoundingClientRect();return[(r.left-s.left)*zx,(r.top-s.top)*zy,r.width*zx,r.height*zy]}
  function glyph(x,e,b){var v=e.viewBox.baseVal,n=v&&v.width?b[2]/v.width:1,ink=getComputedStyle(e).color;[].forEach.call(e.querySelectorAll('path'),function(p){var f=getComputedStyle(p).fill;x.save();x.translate(b[0],b[1]);x.scale(n,n);x.fillStyle=f==='none'?ink:f;x.fill(new Path2D(p.getAttribute('d')),p.getAttribute('fill-rule')||'nonzero');x.restore()})}
  var a=sheet(W,H),x=a[1],out=sheet(W,H,true),y=out[1];
  [].forEach.call(root.querySelectorAll(parts),function(e){var q=getComputedStyle(e),b=box(e);
    // Under a live picture the tile's own face is hidden, but it is what will be there once the picture stops.
    if(q.visibility==='hidden'&&!e.closest('.live')||b[2]<1||b[3]<1)return;
    var url=/url\("?([^"]*?)"?\)/.exec(q.backgroundImage),i=url&&pictures[url[1]];
    if(i){var m=Math.max(b[2]/i.naturalWidth,b[3]/i.naturalHeight),w=b[2]/m,h=b[3]/m;x.drawImage(i,(i.naturalWidth-w)/2,(i.naturalHeight-h)/2,w,h,b[0],b[1],b[2],b[3])}
    else if(q.backgroundColor!=='rgba(0, 0, 0, 0)'){x.fillStyle=q.backgroundColor;x.fillRect(b[0],b[1],b[2],b[3])}
    if(e.tagName.toLowerCase()==='svg')glyph(x,e,b);
    else if(!e.children.length&&e.textContent.trim()){x.fillStyle=q.color;x.font=q.fontWeight+' '+b[3]*.8+'px '+q.fontFamily;x.textBaseline='middle';x.fillText(e.textContent.trim(),b[0],b[1]+b[3]/2,b[2])}});
  var least=200/Math.max(1,blur*1.500),w=W,now=a[0];
  while(w>least*1.3){w=Math.max(least,w/1.6);var d=sheet(w,w*H/W);d[1].drawImage(now,0,0,d[0].width,d[0].height);now=d[0]}
  while(w<W){w=Math.min(W,w*1.6);var g=sheet(w,w*H/W);g[1].drawImage(now,0,0,g[0].width,g[0].height);now=g[0]}
  under(y,W,H,function(e){glyph(y,e,box(e))});y.globalAlpha=much;y.drawImage(now,0,0,W,H);y.globalAlpha=.5;y.fillStyle=y.createPattern(softCopy.grain,'repeat');y.fillRect(0,0,W,H);return out[0]}
