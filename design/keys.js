// For demonstrations and for finding your way: a card names the theme whenever it changes, and, when asked for,
// every key pressed is shown at the foot of the page. K, or the button in the panel, turns the keys on and off.
var Keys=(function(){
  'use strict';
  var on=false,card,strip,cardTimer,fade,LABEL={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Enter:'OK',Escape:'Back',Backspace:'Back'},held=null,holdTimer;
  try{on=/[?&]keys\b/.test(location.search)||localStorage.getItem('gallery-home-keys')==='on'}catch(e){}
  var css=document.createElement('style');css.textContent='.cap{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:1.9em;height:1.9em;padding:0 .5em;border-radius:.42em;background:#fff;color:#111;font-weight:500;line-height:1}'+
    '#card{position:fixed;left:50%;top:50%;z-index:8;display:flex;align-items:center;padding:22px 34px 22px 24px;border-radius:26px;background:rgba(16,16,18,.94);color:#fff;font:400 34px/1.150 "Geist",sans-serif;letter-spacing:-.02em;white-space:nowrap;box-shadow:0 24px 80px rgba(0,0,0,.45);opacity:0;visibility:hidden;transform:translate(-50%,-50%) scale(.94);transition:opacity 260ms,transform 260ms,visibility 0s 260ms;pointer-events:none}'+
    '#card.on{opacity:1;visibility:visible;transform:translate(-50%,-50%);transition:opacity 120ms,transform 320ms cubic-bezier(.2,.9,.3,1.120)}#card .cap{margin-right:20px;font-size:30px}#card small{display:block;margin-top:5px;font-size:17px;letter-spacing:0;color:#a9a9b0}'+
    '#strip{position:fixed;left:50%;bottom:22px;z-index:8;display:flex;transform:translateX(-50%);font:500 21px "Geist",sans-serif;pointer-events:none;transition:opacity 400ms}#strip.idle{opacity:0}#strip .cap{margin:0 5px;background:rgba(18,18,20,.94);color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.16),0 6px 24px rgba(0,0,0,.35);transition:background-color 200ms,color 200ms,opacity 300ms;opacity:.55}#strip .cap.now{background:#fff;color:#111;opacity:1}'+
    '@media (max-width:700px){#card{font-size:24px;padding:16px 22px 16px 16px}#card .cap{font-size:22px;margin-right:14px}#card small{font-size:14px}}';
  document.head.appendChild(css);
  card=document.createElement('div');card.id='card';card.setAttribute('role','status');strip=document.createElement('div');strip.id='strip';strip.className='idle';document.body.appendChild(card);document.body.appendChild(strip);
  // The theme's number and name, large, for a second and a half.
  function announce(id){var t=THEMES.named(id),n=THEMES.list.map(function(x){return x.id}).indexOf(id)+1;card.innerHTML='<span class="cap">'+n+'</span><span>'+t.name+'<small>'+t.line+'</small></span>';card.classList.remove('on');void card.offsetWidth;card.classList.add('on');clearTimeout(cardTimer);cardTimer=setTimeout(function(){card.classList.remove('on')},1700)}
  function press(text){var c=document.createElement('span');[].forEach.call(strip.children,function(x){x.classList.remove('now')});c.className='cap now';c.textContent=text;strip.appendChild(c);while(strip.children.length>6)strip.removeChild(strip.firstChild);strip.classList.remove('idle');clearTimeout(fade);fade=setTimeout(function(){strip.classList.add('idle');setTimeout(function(){if(strip.classList.contains('idle'))strip.innerHTML=''},450)},1800);return c}
  document.addEventListener('keydown',function(e){if(e.metaKey||e.ctrlKey||e.altKey||/input|select|textarea/i.test(e.target.tagName||''))return;
    if(e.key==='k')return set(!on);if(!on||e.repeat)return;var t=LABEL[e.key]||(THEMES.key(e.key)?e.key:'');if(!t)return;var c=press(t);
    if(e.key==='Enter'){clearTimeout(holdTimer);holdTimer=setTimeout(function(){c.textContent='Hold OK'},420)}},true);
  document.addEventListener('keyup',function(e){if(e.key==='Enter')clearTimeout(holdTimer)},true);
  function set(v){on=v;try{localStorage.setItem('gallery-home-keys',on?'on':'off')}catch(e){}if(on)press('Keys on');else{strip.innerHTML=''}var b=document.getElementById('keys-button');if(b)b.textContent=on?'Hide keys on screen':'Show keys on screen'}
  return{announce:announce,shown:function(){return on},toggle:function(){set(!on)}}
})();
