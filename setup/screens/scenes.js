// What the television on the wall shows. All of it is drawn here; none of it is LG's artwork.
(function(){
  'use strict';
  var WRENCH='<svg viewBox="0 0 24 24" fill="none" stroke="#f1ede6" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5"/></svg>';
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function pic(n,soft){return'<div class="pic" style="background-image:url(art/'+n+'.jpg);'+(soft?'filter:blur('+soft+'px) saturate(.8);':'')+'"></div>'}
  function row(name,value,lit){return'<div class="row'+(lit?' lit':'')+'"><b>'+name+'</b><span>'+value+'</span></div>'}
  var S=window.SCENES={
    esc:esc,
    off:function(){return''},
    painting:function(n,soft){return pic(n,soft)},
    lg:function(){return'<div class="pane" style="background:#1c1f23"><div class="big"></div><div class="big"></div><div class="tiles"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>'},
    site:function(){return'<div class="pane paper"><h2>Developer site</h2><div class="line"></div><div class="line s"></div><p style="margin:2em 0 .8em">Sign in, or</p><span class="box">Create account</span></div>'},
    store:function(){return'<div class="pane"><div class="find">Developer Mode</div><div class="app"><i>'+WRENCH+'</i><div><b style="font-weight:500">Developer Mode</b><br><span style="opacity:.66">Free, from LG</span></div></div></div>'},
    // lit: the line that matters now. o: what is on, for the pretend TV.
    devmode:function(lit,o){o=o||{};return'<div class="pane'+(lit?' quiet':'')+'"><h2>Developer Mode</h2>'+row('Dev Mode Status',o.mode===false?'OFF':'ON',lit==='mode')+row('Key Server',o.key===false?'OFF':'ON',lit==='key')+row('Remain Session','Extend',lit==='extend')+
      '<div class="foot'+(lit==='key'?' lit':'')+'">Passphrase<b>'+esc(o.phrase||'••••••')+'</b></div></div>'},
    network:function(){return'<div class="pane quiet"><h2>Network</h2>'+row('Connection','Connected')+row('IP address','192.168.1.20',true)+row('Gateway','192.168.1.1')+'</div>'},
    pairing:function(){return'<div class="pane" style="background:#1a1b1f"><h2>Home Helper setup</h2><p style="opacity:.66;margin:0 0 2.2em">Pair with this TV</p><span class="box" style="background:#f1ede6;color:#17181a">OK &nbsp; Pair with this TV</span></div>'},
    asking:function(){return'<div class="pane" style="background:#1a1b1f"></div><div class="ask"><p>Allow this app to connect to the TV?</p><span class="box">Accept</span><span class="box">Decline</span></div>'},
    remote:function(k){return'<svg class="remote" viewBox="0 0 84 300"><rect x="4" y="2" width="76" height="296" rx="30" fill="#1b1b1c"/><rect x="5" y="3" width="74" height="294" rx="29" fill="none" stroke="#fff" stroke-opacity=".13"/>'+
      '<circle cx="24" cy="28" r="6" fill="#3a3a3c"/><circle cx="60" cy="28" r="6" fill="#3a3a3c"/>'+[56,72,88].map(function(y){return[24,42,60].map(function(x){return'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#343436"/>'}).join('')}).join('')+
      '<rect x="15" y="108" width="17" height="40" rx="8" fill="#343436"/><rect x="52" y="108" width="17" height="40" rx="8" fill="#343436"/>'+
      '<g'+(k==='home'?' class="press"':'')+'><circle cx="42" cy="172" r="12.5" fill="'+(k==='home'?'#f1ede6':'#343436')+'"/><path d="M36 173v5.5h12V173M34.5 173.5L42 166.5l7.5 7" fill="none" stroke="'+(k==='home'?'#1b1b1c':'#777')+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>'+
      '<circle cx="42" cy="222" r="24" fill="#2a2a2c"/><g'+(k==='ok'?' class="press"':'')+'><circle cx="42" cy="222" r="11" fill="'+(k==='ok'?'#f1ede6':'#3d3d40')+'"/></g></svg>'}
  };
  // Shows a scene, and lets the one before it fade.
  var last=null;
  S.show=function(wall,html,o){
    o=o||{};var tv=wall.querySelector('.tv');
    if(!tv){wall.innerHTML='<div class="tv"><div class="glass"></div></div><p class="sketch"></p>';tv=wall.firstChild;var size=function(){tv.style.setProperty('--u',tv.offsetWidth/100+'px')};size();new ResizeObserver(size).observe(tv)}
    var glass=tv.firstChild,key=o.key||html,note=wall.querySelector('.sketch');note.textContent=o.note||'';
    var r=wall.querySelector('.remote');if((r&&r.dataset.k)!==o.remote){if(r)r.remove();if(o.remote){wall.insertAdjacentHTML('beforeend',S.remote(o.remote));wall.lastChild.dataset.k=o.remote}}
    if(key===last)return glass.lastChild;last=key;
    var n=document.createElement('div');n.className='layer new';n.innerHTML=html;var olds=[].slice.call(glass.children);glass.appendChild(n);n.offsetWidth;n.classList.remove('new');
    setTimeout(function(){olds.forEach(function(x){x.remove()})},760);return n};
})();
