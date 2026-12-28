// A short welcome for someone who has never seen this: what it is, and the few keys that work it.
(function(){
  'use strict';
  var KEY='gallery-home-welcomed';try{if(localStorage.getItem(KEY)||/[?&]clean/.test(location.search))return}catch(e){}
  var touch=window.matchMedia&&matchMedia('(pointer:coarse)').matches,d=document.createElement('div');d.id='hint';d.setAttribute('role','dialog');d.setAttribute('aria-label','How this works');
  function row(k,t){return'<li><span>'+k.map(function(x){return'<kbd>'+x+'</kbd>'}).join('')+'</span>'+t+'</li>'}
  d.innerHTML='<h2>Home screens for a television</h2><p>'+(touch?'Your finger is the remote.':'Your keyboard is the remote.')+' Nothing here opens a real app.</p><ul>'+
    (touch?row(['Swipe'],'Move around')+row(['Tap'],'Choose')+row(['Hold'],'Move or hide an app')+row(['Edge tab'],'Change theme and settings')
    :row(['←','↑','↓','→'],'Move around')+row(['Enter'],'Choose. Hold it to move or hide an app')+row(['Esc'],'Back, then just the picture')+row(['1','to','5'],'Change theme'))+'</ul>'+(touch&&innerHeight>innerWidth?'<p>Turn your phone on its side for the full view.</p>':'')+'<button>Look around</button>';
  var css=document.createElement('style');css.textContent='#hint{position:fixed;left:50%;top:50%;z-index:9;width:400px;max-width:calc(100vw - 32px);max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:26px 26px 24px;border-radius:20px;background:rgba(20,20,22,.97);color:#eee;font:15px/1.450 "Geist",sans-serif;transform:translate(-50%,-50%);transition:opacity 200ms;box-shadow:0 24px 80px rgba(0,0,0,.5)}#hint h2{margin:0 0 6px;font-size:20px;line-height:1.300;font-weight:500}#hint p{margin:0;color:#b4b4ba}#hint ul{list-style:none;margin:20px 0;padding:0}#hint li{display:flex;align-items:center;margin:0 0 12px}#hint li span{flex:none;width:128px;display:flex}#hint kbd{min-width:26px;margin-right:5px;padding:0 7px;box-sizing:border-box;border-radius:7px;background:#36363a;font:500 13px/26px "Geist",sans-serif;text-align:center;white-space:nowrap}#hint button{width:100%;height:46px;margin-top:20px;border:0;border-radius:12px;background:#fff;color:#111;font:500 15px "Geist",sans-serif;cursor:pointer}#hint button:focus{outline:0}#hint button:focus-visible{box-shadow:0 0 0 3px rgba(255,255,255,.4)}';
  document.head.appendChild(css);document.body.appendChild(d);
  function done(){try{localStorage.setItem(KEY,'1')}catch(e){}d.style.opacity=0;setTimeout(function(){d.remove()},220);document.removeEventListener('keydown',any,true)}
  // The first key only closes this, so nobody opens something by accident.
  function any(e){if(e.metaKey||e.ctrlKey||e.key==='Tab')return;e.preventDefault();e.stopImmediatePropagation();done()}
  document.addEventListener('keydown',any,true);d.querySelector('button').onclick=done;d.querySelector('button').focus()
})();
