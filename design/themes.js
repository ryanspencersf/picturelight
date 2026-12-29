// The list of themes and the menu that switches between them, shared by both pages.
(function(){
  'use strict';
  var LIST=[
    {id:'original',name:'Salon',line:'Pictures behind, apps in color'},
    {id:'sfumato',name:'Sfumato',line:'Apps rise as the picture softens'},
    {id:'listening',name:'Encore',line:'Back to what you had on last'},
    {id:'pleinair',name:'Plain Air',line:'The sky outside, right now'},
    {id:'almanac',name:'Almanac',line:'A thought for the day, and where the sun is'},
    {id:'tondo',name:'Tondo',line:'A clock made of today’s sky'},
    {id:'edo',name:'Edo',line:'A print to match the weather'},
    {id:'folio',name:'Folio',line:'What is in flower or ripe now'},
    {id:'luna',name:'Luna',line:'Tonight’s Moon'},
    {id:'terra',name:'Terra',line:'Earth, with your town in view'},
    {id:'cabinet',name:'Cabinet',line:'Everything in its own tile'}];
  var css=document.createElement('style');
  css.textContent='#dials .head{display:flex;align-items:flex-start}'+
    '#dials .themes{flex:1;min-width:0;border:0;padding:0;margin:0}'+
    '#dials .themes summary{display:flex;align-items:center;list-style:none;height:44px;margin:0;padding:0 14px;border-radius:11px;background:#2b2b2f;font-size:15px;font-weight:500;cursor:pointer}'+
    '#dials .themes summary::-webkit-details-marker{display:none}#dials .themes summary::marker{content:""}'+
    '#dials .themes summary svg{margin-left:auto;transition:transform 160ms}#dials .themes[open] summary svg{transform:rotate(180deg)}'+
    '#dials .themes summary:focus{outline:0}#dials .themes summary:focus-visible{box-shadow:0 0 0 2px #fff}'+
    '#dials .themes ul{list-style:none;margin:6px -52px 0 0;padding:0}'+
    '#dials .themes li button{display:block;width:100%;height:auto;padding:8px 14px 9px;border:0;border-radius:9px;background:transparent;color:#eee;font:13px/1.350 "Geist",sans-serif;text-align:left;cursor:pointer}'+
    '#dials .themes li button:hover,#dials .themes li button:focus-visible{background:#29292c;outline:0}#dials .themes li button.on{background:#38383c}'+
    '#dials .themes li button{position:relative;padding-left:46px}#dials .themes i{position:absolute;left:12px;top:50%;width:23px;height:23px;margin-top:-12px;border-radius:6px;background:#3d3d42;color:#eee;font-style:normal;font-size:12px;line-height:23px;text-align:center}#dials .themes .on i{background:#fff;color:#111}'+
    '#dials .themes b{display:block;font-weight:500;font-size:14px}#dials .themes span{color:#a3a3a9}'+
    '#dials .hide-panel{flex:none;width:44px;height:44px;margin:0 0 0 8px;padding:0;border:0;border-radius:11px;background:#2b2b2f;color:#ddd;cursor:pointer;display:flex;align-items:center;justify-content:center}#dials .hide-panel:hover{background:#3a3a3f}#dials .hide-panel:focus{outline:0}#dials .hide-panel:focus-visible{box-shadow:0 0 0 2px #fff}'+
    '.show-panel{position:fixed;right:0;top:50%;width:44px;height:60px;margin-top:-30px;padding:0;border:0;border-radius:14px 0 0 14px;background:rgba(24,24,26,.9);color:#eee;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 200ms;z-index:6}.show-panel.near,.show-panel:focus-visible{opacity:1}';
  document.head.appendChild(css);
  window.THEMES={list:LIST,
    named:function(id){return LIST.filter(function(t){return t.id===id})[0]||LIST[0]},
    menu:function(current,pick){
      var d=document.createElement('details');d.className='themes';
      d.innerHTML='<summary>'+THEMES.named(current).name+'<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5l4 4 4-4"/></svg></summary><ul></ul>';
      LIST.forEach(function(t,i){var li=document.createElement('li'),b=document.createElement('button');b.title='Key '+(i+1);if(t.id===current)b.className='on';
        b.innerHTML='<i>'+(i+1)+'</i><b>'+t.name+'</b><span>'+t.line+'</span>';b.onclick=function(){if(t.id===current){d.open=false;return}pick(t.id)};li.appendChild(b);d.lastChild.appendChild(li)});
      return d},
    // Hides the panel and brings it back: the button in its corner, the tab at the right edge, or T.
    hide:function(panel,clean){
      var open=!clean&&window.innerWidth>900;try{var was=localStorage.getItem('gallery-home-panel');if(!clean&&was)open=was==='shown'}catch(e){}
      var x=document.createElement('button'),tab=document.createElement('button'),timer,ICON='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">';
      x.className='hide-panel';x.title='Hide this panel (T)';x.setAttribute('aria-label','Hide this panel');x.innerHTML=ICON+'<path d="M6 6l12 12M18 6L6 18"/></svg>';
      tab.className='show-panel';tab.title='Show the settings (T)';tab.setAttribute('aria-label','Show the settings');tab.innerHTML=ICON+'<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.600"/><circle cx="8" cy="16" r="2.600"/></svg>';
      document.body.appendChild(tab);
      function set(on){open=on;panel.style.display=on?'block':'none';tab.style.display=on?'none':'';if(!clean)try{localStorage.setItem('gallery-home-panel',on?'shown':'hidden')}catch(e){}}
      // With the panel hidden the tab only appears while the mouse is moving, so the picture stays clear.
      document.addEventListener('pointermove',near);document.addEventListener('pointerdown',near);near();function near(){tab.classList.add('near');clearTimeout(timer);timer=setTimeout(function(){tab.classList.remove('near')},2600)}
      x.onclick=function(){set(false)};tab.onclick=function(){set(true);tab.blur()};
      document.addEventListener('keydown',function(e){if(e.key==='t'&&!e.metaKey&&!e.ctrlKey&&!/input|select/i.test(e.target.tagName||''))set(!open)});
      set(open);return x},
    next:function(id,by){var n=LIST.map(function(t){return t.id}).indexOf(id);return LIST[(n+by+LIST.length)%LIST.length].id},
    key:function(k){return LIST[k-1]&&LIST[k-1].id}};
})();
