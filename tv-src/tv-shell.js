/* Home as a webOS popup: coming into view, stepping aside, and the keys only a television has. */
(function(){
  'use strict';
  var H=window.Home,system=TV.system,frame=document.getElementById('frame'),stage=H.stage(),saver=false,late=0,upAt=0,restedAt=0,wanted=false,ready=false;

  /* Home shows itself only when there is something to show, and closes for good when an app takes over: a hidden
     popup can keep the remote. The Home Helper loads it again out of sight. */
  /* A window that has only just come up is drawn once a second until something has been drawn in it, so waiting for even two
     frames before showing anything cost two seconds at every press. What is there must be right in the very first frame. */
  function reveal(){if(!wanted||document.hidden)return;wanted=false;frame.classList.remove('leaving');frame.classList.remove('away');if(!TV.opening())TV.name()}
  function appear(){clearTimeout(going);wanted=true;if(ready)reveal();else setTimeout(reveal,900)}
  // Asked for again before it has quite gone, Home stays.
  var going=0;TV.leave=function(){if(frame.classList.contains('leaving'))return;frame.classList.add('leaving');going=setTimeout(function(){TV.stopPreview();window.close()},190)};
  document.addEventListener('visibilitychange',function(){if(document.hidden){frame.classList.add('away');H.hidden()}else if(wanted)reveal()});
  (function drawn(n){if(stage.querySelector('.picture,.gallery *,canvas,.ground *')||n>80){ready=true;reveal();if(document.hidden&&!wanted)setTimeout(function(){if(document.hidden)H.hidden()},1500);return}setTimeout(function(){drawn(n+1)},50)})(0);

  /* The title is how the Home Helper knows what Home is doing: 'hidden'; 'up' over the TV; 'saver' once the picture is
     really showing, without which the helper gives the screen back to the TV's own; 'opening:<app>' while one starts. */
  TV.name=function(){document.title=document.hidden?'hidden':saver?'saver':'up'};
  document.addEventListener('visibilitychange',function(){if(document.hidden)TV.name()});
  var go0=H.go;H.go=function(x){go0(x);TV.name()};
  function nap(){clearTimeout(late);stage.classList.remove('late');late=setTimeout(function(){if(saver)stage.classList.add('late')},3*3600000)}
  function awake(){if(!saver)return false;saver=false;clearTimeout(late);stage.classList.remove('saver');stage.classList.remove('late');TV.name();return true}
  /* Ending the screensaver. Soon after, someone only paused, and goes back to what was on. Later they are starting
     again, so they get Home, on the app they had left; Back still returns to it. */
  var AWAY=20*60000,savedAt=0;
  function wake(){if(!awake())return false;if(TV.over&&Date.now()-savedAt<AWAY)TV.leave();else H.enter({over:TV.over,last:TV.under});return true}
  /* The setup app asks for the person's town and hands it over with a launch. Once only: the TV can repeat a launch, and
     that must never undo a town chosen here later. */
  function given(t){var k='gallery-home-town-given',s=JSON.stringify(t);try{if(localStorage.getItem(k)===s)return;if(window.Town&&Town.take(t))localStorage.setItem(k,s)}catch(e){}}
  function enter(raw){
    var p={};try{p=typeof raw==='string'?JSON.parse(raw||'{}'):raw||{}}catch(e){}
    // An app Home opened has drawn, or another came up behind it by its own button: either way, make way.
    if(p.town)given(p.town);
    if(p.opened){if(p.other?!document.hidden:TV.opening()||document.hidden){TV.opened();TV.leave()}return}
    TV.setApps(p.apps);TV.setRecent(p.recent);if(p.preload)return;
    // The TV asks again every few minutes. If the picture is already up there is nothing to do, and nothing may change.
    if(p.saver===true&&saver&&!document.hidden){TV.name();return}
    var wasOpening=TV.opening();TV.opened();
    if(p.saver===true){
      // If Home was already on screen, what it is over has not changed.
      if(document.hidden||frame.classList.contains('away')){TV.over=p.over===true;TV.under=p.under||null}
      saver=true;restedAt=savedAt=Date.now();appear();stage.classList.add('saver');H.picture();
      // Nobody has touched the remote for three hours: go very dim, and stay so until they do.
      nap();
    }else{
      /* Home, pressed again while the apps are up, lets them go and leaves the picture; once more brings them back. Not
         in the first second, when a second press only means the first seemed slow, and not out of a menu or an app
         that is opening, where Home means "never mind". */
      var shown=!document.hidden&&!frame.classList.contains('away')&&!frame.classList.contains('leaving'),busy=wasOpening||Settings.isOpen()||stage.classList.contains('asking')||stage.classList.contains('moving');
      if(shown&&!saver&&!H.resting&&!busy&&Date.now()-upAt>1000){TV.over=p.over===true;TV.under=p.under||null;return H.rest(true,true)}
      awake();TV.over=p.over===true;TV.under=p.under||null;if(!shown||H.resting)upAt=Date.now();appear();var last=TV.recent()[0];H.enter({over:TV.over,last:TV.under||last&&last.id});
      alone=p.asleep?TV.under:null;if(alone){var d=TV.inputName(alone);H.say((d||'This device')+' is asleep. Its picture comes back when it wakes.',7000)}}
    if(system&&system.activate)system.activate()}
  /* The window comes up a little before the TV says why, but the reason can be read already. Taking it then puts the right thing in that
     first frame; the message that follows says the same again and is let go. */
  var heard=system&&system.launchParams,early=0;
  document.addEventListener('visibilitychange',function(){var raw=system&&system.launchParams;if(document.hidden||!raw||raw===heard)return;var p={};try{p=JSON.parse(raw)}catch(e){}if(p.preload||p.opened||p.town)return;heard=raw;early=Date.now();enter(raw)});
  document.addEventListener('webOSRelaunch',function(e){var raw=system&&system.launchParams;if(early&&Date.now()-early<1500&&raw===heard){early=0;return}early=0;heard=raw;enter(e.detail||raw)},true);

  window.addEventListener('keydown',function(e){
    var c=e.keyCode;function stop(){e.preventDefault();e.stopImmediatePropagation()}
    // The key that ends the screensaver does only that.
    if(wake())return stop();
    // Numbers belong to the TV, which opens a channel or a shortcut with them.
    if(c>=48&&c<=57||c>=96&&c<=105)return stop();
    if((c===33||c===34)&&!TV.opening()){stop();if(e.repeat||Settings.isOpen()||stage.classList.contains('asking')||stage.classList.contains('moving'))return;
      var ids=THEMES.list.map(function(t){return t.id}).filter(function(id){return H.directions[id]}),n=ids.indexOf(H.name)+(c===33?1:-1);H.pick(ids[(n+ids.length)%ids.length])}},true);
  // A click or a turn of the wheel ends it like any key, and the click is spent on that.
  var spent=0;['pointerdown','wheel'].forEach(function(n){window.addEventListener(n,function(e){if(!saver)return;e.preventDefault();e.stopImmediatePropagation();spent=Date.now();wake()},{capture:true,passive:false})});
  ['pointerup','click'].forEach(function(n){window.addEventListener(n,function(e){if(Date.now()-spent<800){e.preventDefault();e.stopImmediatePropagation()}},true)});
  // Showing itself can nudge the pointer; only a real wave of the remote ends the screensaver.
  window.addEventListener('mousemove',function(e){if(!saver)return;e.stopImmediatePropagation();if(Date.now()-restedAt>1500&&H.waved(e))wake()},true);

  // Home came up by itself because a device went to sleep. If it wakes before anyone touches the remote, it has the screen.
  var alone=null;['keydown','pointerdown','wheel'].forEach(function(n){window.addEventListener(n,function(){alone=null},{capture:true,passive:true})});
  TV.woken=function(id){if(alone!==id||document.hidden)return;alone=null;TV.leave()};
  function start(){enter(system&&system.launchParams)}
  if(H.name){TV.name();start()}else{var go=H.go;H.go=function(x){H.go=go;go(x);start()}}
})();
