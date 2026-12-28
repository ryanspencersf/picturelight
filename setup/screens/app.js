// Draws what the app says is true, and tells it what was pressed. It decides nothing itself.
(function(){
  'use strict';
  var words=document.getElementById('words'),wall=document.getElementById('wall'),look=null,credits=false,was='',screenWas='';
  function tell(act,value){window.webkit.messageHandlers.setup.postMessage({act:act,value:value||''})}
  function button(b,c){return'<button class="'+c+'" data-act="'+b[1]+'" data-value="'+(b[2]||'')+'">'+b[0]+'</button>'}
  // A problem on a page with something to type keeps the page, and says what was wrong above the field.
  function page(l){
    if(credits)return WORDS.credits(l);
    var w=WORDS[l.screen](l),t=l.problem&&!l.busy?TROUBLES[l.problem]||TROUBLES.unknown:null;
    if(!t)return w;
    var body=typeof t.body==='function'?t.body(l):t.body;
    if(w.input)return{title:t.title,body:body,input:w.input,after:w.after,main:w.main,more:(t.more||[]).concat(w.more||[]),scene:t.scene||w.scene,note:w.note};
    if(l.tries>2&&/^home-/.test(l.problem)&&l.screen==='press')return{title:t.title,body:body,main:['Tell someone what happened','report'],more:[['Take everything off','undo'],['Start it once more','again']],scene:t.scene,remote:t.remote};
    return{title:t.title,body:body,main:t.main||(t.again?[t.again,'again']:w.main),more:(t.more||[]).concat(t.details?[['Tell someone what happened','report']]:[]).concat([['Back to the start','home']]),scene:t.scene||w.scene,note:t.scene?t.note:w.note,remote:t.remote}}

  window.render=function(l){
    look=l;var w=page(l),shown=JSON.stringify([w.title,w.body,w.main,w.more,w.wait,!!w.input,w.progress!=null]);
    if(shown!==was){
      was=shown;
      words.innerHTML='<div><h1 tabindex="-1">'+w.title+'</h1>'+(w.body||'')+
        (w.input?'<form><label>'+w.input.label+'<input name="v" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" '+(w.input.phrase?'class="phrase" maxlength="6"':'placeholder="'+w.input.hint+'"')+'></label></form>':'')+(w.after||'')+
        (w.progress!=null?'<div class="bar"><i></i></div><p class="soft" role="status" id="line"></p>':w.wait?'<div class="bar wait"><i></i></div>':'')+
        '<div class="go">'+(w.main?(w.input?'<button class="key" data-submit>'+w.main[0]+'</button>':button(w.main,'key')):'')+(w.more||[]).map(function(b){return button(b,'link')}).join('')+'</div></div>';
      words.classList.remove('in');words.offsetWidth;words.classList.add('in');words.scrollTop=0;
      var f=words.querySelector('form'),i=f&&f.v;if(i)i.focus();else words.querySelector('h1').focus();
      if(f)f.onsubmit=function(e){e.preventDefault();var v=i.value;if(w.input.phrase)i.value='';tell(w.input.act,v)}
    }
    if(w.progress!=null){words.querySelector('.bar i').style.transform='scaleX('+Math.max(.01,w.progress)+')';document.getElementById('line').textContent=w.line||''}
    var s=(w.scene||['off']).slice(),live=null;
    if(s[2]==='progress'){live=26*(1-l.progress);s[2]=26}else if(s[2]==='fading'){live=26*l.progress;s[2]=0}
    var layer=SCENES.show(wall,SCENES[s[0]].apply(null,s.slice(1)),{note:w.note,remote:w.remote,key:s[0]==='painting'?'painting '+s[1]:null});
    if(s[0]==='painting'&&layer.firstChild){var soft=live==null?s[2]||0:live;layer.firstChild.style.filter=soft>.2?'blur('+soft+'px) saturate(.85)':'none'}
  };
  document.addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-submit')){words.querySelector('form').requestSubmit();return}
    var a=b.dataset.act;if(!a)return;
    if(a==='credits'||a==='close-credits'){credits=a==='credits';render(look);return}
    tell(a,b.dataset.value)});
  document.addEventListener('contextmenu',function(e){if(e.target.tagName!=='INPUT')e.preventDefault()});
  tell('ready');
})();
