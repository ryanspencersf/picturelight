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
