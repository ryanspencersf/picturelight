/* The app marks, shared by every theme. Each is fetched as a vector, reduced to bare shapes, cut to its
   exact edges and drawn inline, so it is as sharp as the panel at any size and takes any color with no filter.
   plate: the app's own color. ink: the mark on that color. optical: a nudge for how heavy the mark looks.
   For the TV, save the finished <symbol>s into the app so nothing is fetched. */
var APPS=(function(){
  var SI="https://cdn.simpleicons.org/",WM="https://upload.wikimedia.org/wikipedia/commons/";
  return[
  {id:"com.wbd.stream",name:"HBO Max",plate:"#0a0a0c",ink:"#fff",src:WM+"b/b3/HBO_Max_%282025%29.svg",optical:1},
  {id:"netflix",name:"Netflix",plate:"#0a0a0c",ink:"#e50914",src:SI+"netflix",optical:.98},
  {id:"youtube.leanback.v4",name:"YouTube",plate:"#fff",ink:"#f00",src:SI+"youtube",optical:.96},
  {id:"com.apple.appletv",name:"Apple TV",plate:"#0a0a0c",ink:"#fff",src:SI+"appletv",optical:1.04},
  {id:"spotify-beehive",name:"Spotify",plate:"#1ed760",ink:"#0a0a0c",src:SI+"spotify",optical:.96},
  {id:"com.disney.disneyplus-prod",name:"Disney+",plate:"#054553",ink:"#fff",src:WM+"3/3e/Disney%2B_logo.svg",optical:1.26},
  {id:"hulu",name:"Hulu",plate:"#000",ink:"#1ce783",src:WM+"f/f9/Hulu_logo_%282018%29.svg",optical:.98},
  {id:"amazon",name:"Prime Video",plate:"#0578ff",ink:"#fff",src:WM+"c/ca/Amazon_Prime_Video_logo_%282024%29.svg",skip:"rect",optical:1.1},
  {id:"com.cbs-all-access.webapp.prod",name:"Paramount+",plate:"#0064ff",ink:"#fff",src:SI+"paramountplus",optical:1.06},
  {id:"com.onepeloton-lg",name:"Peloton",plate:"#181a1d",ink:"#fff",src:SI+"peloton",optical:1.04},
  {id:"com.directv.lg",name:"DIRECTV",plate:"#000443",ink:"#fff",src:WM+"5/5f/DIRECTV_2021_icon.svg",optical:.94},
  // Published only as one long line, so the eye is set over the word, as the app itself does.
  {id:"com.cbs-sports.webapp.prod",name:"CBS Sports",plate:"#004ace",ink:"#fff",src:WM+"1/13/CBS_Sports_%282021%29.svg",stack:[107,350],optical:1.1},
  {id:"com.webos.app.igallery",name:"Art Gallery",plate:"#fff",ink:"#22333b",draw:'<path fill-rule="evenodd" d="M4 8h40v32H4zM8.500 12.500v23h31v-23z"/><path d="M12 32l8.500-12 5.500 7.500 3.500-4L36 32z"/><circle cx="31.500" cy="18" r="2.500"/>',optical:.92},
  {id:"com.webos.app.browser",name:"Web Browser",plate:"#fff",ink:"#2f7fc4",draw:'<path fill-rule="evenodd" d="M24 4a20 20 0 1 1 0 40 20 20 0 0 1 0-40zM35 13 20 20l-7 15 15-7zM24 21.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z"/>',optical:.94},
  // More apps, so every theme is designed for a full television. Stand-ins for whatever else is installed.
  {id:"sample.plex",name:"Plex",plate:"#1f2326",ink:"#ebaf00",src:SI+"plex",optical:0.96},
  {id:"sample.twitch",name:"Twitch",plate:"#9146ff",ink:"#fff",src:SI+"twitch",optical:0.94},
  {id:"sample.tubi",name:"Tubi",plate:"#7408ff",ink:"#fff",src:SI+"tubi",optical:1},
  {id:"sample.crunchyroll",name:"Crunchyroll",plate:"#ff5e00",ink:"#fff",src:SI+"crunchyroll",optical:0.96},
  {id:"sample.applemusic",name:"Apple Music",plate:"#fa2d48",ink:"#fff",src:SI+"applemusic",optical:0.96},
  {id:"sample.tidal",name:"TIDAL",plate:"#0a0a0c",ink:"#fff",src:SI+"tidal",optical:0.96},
  {id:"sample.soundcloud",name:"SoundCloud",plate:"#ff5500",ink:"#fff",src:SI+"soundcloud",optical:0.98},
  {id:"sample.nba",name:"NBA",plate:"#17408b",ink:"#fff",src:SI+"nba",optical:1.1},
  {id:"sample.mlb",name:"MLB",plate:"#041e42",ink:"#fff",src:SI+"mlb",optical:1},
  {id:"sample.f1",name:"Formula 1",plate:"#e10600",ink:"#fff",src:SI+"f1",optical:1.15},
  {id:"sample.vimeo",name:"Vimeo",plate:"#17d5ff",ink:"#07222a",src:SI+"vimeo",optical:0.94},
  {id:"sample.mubi",name:"MUBI",plate:"#0a0a0c",ink:"#fff",src:SI+"mubi",optical:0.96},
  {id:"sample.audible",name:"Audible",plate:"#f8991c",ink:"#171009",src:SI+"audible",optical:1}]})();

var LOGOS=(function(){
  var NS="http://www.w3.org/2000/svg",SHAPES={path:["d"],polygon:["points"],circle:["cx","cy","r"],ellipse:["cx","cy","rx","ry"],rect:["x","y","width","height","rx","ry"]};
  var sheet=document.createElementNS(NS,"svg");sheet.setAttribute("aria-hidden","true");sheet.style.cssText="position:absolute;width:0;height:0;overflow:hidden";document.body.appendChild(sheet);
  function group(){return sheet.appendChild(document.createElementNS(NS,"g"))}
  // Copies geometry only, never markup, from the fetched file.
  function shapes(text,app){
    var file=new DOMParser().parseFromString(text,"image/svg+xml"),g=group();
    [].forEach.call(file.querySelectorAll(Object.keys(SHAPES).join()),function(s){var n=s.localName;
      if(n===app.skip||s.closest("defs,clipPath,mask"))return;
      var c=document.createElementNS(NS,n),into=g,moves=[];
      SHAPES[n].concat("transform","fill-rule").forEach(function(a){if(s.hasAttribute(a))c.setAttribute(a,s.getAttribute(a))});
      for(var p=s.parentNode;p&&p.getAttribute;p=p.parentNode)if(p.localName==="g"&&p.getAttribute("transform"))moves.unshift(p.getAttribute("transform"));
      if(moves.length){into=g.appendChild(document.createElementNS(NS,"g"));into.setAttribute("transform",moves.join(" "))}
      into.appendChild(c)});
    return g}
  // One long wordmark becomes two lines: what lies left of the first number, over what lies right of the second.
  function stack(g,cut){
    var parts=g.querySelector("path").getAttribute("d").trim().split(/(?=M)/),lines=["",""];
    parts.forEach(function(d){var p=g.appendChild(document.createElementNS(NS,"path"));p.setAttribute("d",d);var x=p.getBBox().x;g.removeChild(p);if(x<cut[0])lines[0]+=d;else if(x>cut[1])lines[1]+=d});
    g.innerHTML="";var made=lines.map(function(d){var p=g.appendChild(document.createElementNS(NS,"path"));p.setAttribute("d",d);return p}),a=made[0].getBBox(),b=made[1].getBBox(),k=b.width*.62/a.width;
    made[0].setAttribute("transform","translate("+(b.x+b.width*.19-a.x*k)+","+(b.y-a.height*k-b.width*.08-a.y*k)+") scale("+k+")")}
  function finish(app,g){
    if(app.stack)stack(g,app.stack);
    var b=g.getBBox();if(!b.width)throw new Error("empty mark");
    var s=document.createElementNS(NS,"symbol"),bleed=b.width*.004;s.id="logo-"+APPS.indexOf(app);
    s.setAttribute("viewBox",[b.x-bleed,b.y-bleed,b.width+2*bleed,b.height+2*bleed].join(" "));
    while(g.firstChild)s.appendChild(g.firstChild);sheet.removeChild(g);sheet.appendChild(s);app.ratio=b.width/b.height;app.ready=true}
  /* window.MARKS, if a file has set it, holds finished marks: {id: {box, ratio, body}}. Then nothing is fetched.
     LOGOS.save() gives that object from what is loaded now. */
  function given(app){var m=window.MARKS&&MARKS[app.id];if(!m)return false;var s=document.createElementNS(NS,'symbol');s.id='logo-'+APPS.indexOf(app);s.setAttribute('viewBox',m.box);s.innerHTML=m.body;sheet.appendChild(s);app.ratio=m.ratio;app.ready=true;return true}
  return{save:function(){var o={};APPS.forEach(function(a,i){var s=document.getElementById('logo-'+i);if(a.ready)o[a.id]={box:s.getAttribute('viewBox'),ratio:+a.ratio.toFixed(4),body:s.innerHTML}});return o},
  ready:Promise.all(APPS.map(function(app){
    if(given(app)||window.MARKS&&!app.draw)return;
    // Company logos are not part of this project. Add ?logos to the address to have them fetched for a look.
    if(app.src&&!/[?&]logos\b/.test(location.search))return;
    if(app.draw){var g=group();g.innerHTML=app.draw;finish(app,g);return}
    return fetch(app.src).then(function(r){if(!r.ok)throw new Error(r.status);return r.text()}).then(function(t){finish(app,shapes(t,app))}).catch(function(e){console.warn("No vector for "+app.name+": "+e.message)})}))}
})();
// size is the side of a square with the same area as the mark. tone: "brand", or any color.
function mark(app,size,tone){
  if(!app.ready)return'<span class="mark" style="fill:none;color:'+(tone==="brand"?app.ink:tone)+';font:500 '+Math.round(size*.36)+'px Geist,sans-serif;max-width:'+Math.round(size*3)+'px;text-align:center;line-height:1.15">'+app.name+'</span>';
  var k=size*app.optical,w=k*Math.sqrt(app.ratio),h=w/app.ratio;
  return'<svg class="mark" aria-hidden="true" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" style="color:'+(tone==="brand"?app.ink:tone)+'"><use href="#logo-'+APPS.indexOf(app.like||app)+'"/></svg>'}
