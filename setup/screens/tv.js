// The pretend television, for trying the setup app. Never part of the app people get.
(function(){
  'use strict';
  var WRONG=[['blocked','The Mac forbids the network'],['silent-search','The TV does not answer the search'],['gx','A 2020 GX'],['old-tv','An old TV'],['new-tv','A TV nobody has tried'],['no-space','No space'],['other-helper','Someone else’s helper is there'],['expired','Developer Mode runs out, now'],
    ['cut','The connection drops, now'],['drop','It drops half way through the install'],['home-pressed-once','Home is pressed during the install'],['home-pressed','Home is pressed again and again'],['refuse-install','The TV refuses the package'],['pair-unavailable','The TV cannot keep a permission'],['helper-wont-start','The helper does not start'],
    ['home-fails','Home is heard, but LG’s opens'],['helper-wont-stop','The helper will not let go'],['refuse-remove','The TV refuses to remove it'],['new-identity','Another TV at the same address, now']];
  var SAY={'lg-home':'LG’s own Home.',live:'A TV channel.',gallery:'Gallery Home.',devmode:'LG’s Developer Mode app.',pairing:'The helper asks. Press OK.',asking:'LG asks. Allow or decline.',restarting:'Restarting.',off:'Asleep.'};
  function tell(a){window.webkit.messageHandlers.setup.postMessage({act:a,value:''})}
  function put(id,list){document.getElementById(id).innerHTML=list.map(function(b){return'<button class="link'+(b[2]?' on':'')+'" data-a="'+b[0]+'"'+(b[3]?' disabled':'')+'>'+b[1]+'</button>'}).join('')}
  window.render=function(v){
    var s=v.screen,html=s==='gallery'?SCENES.painting('friedrich'):s==='live'?SCENES.painting('aivazovsky',3):s==='devmode'?(v.signedIn?SCENES.devmode(null,{mode:v.mode,key:v.keyServer,phrase:v.mode?v.passphrase:' '}):'<div class="pane"><h2>Developer Mode</h2><p>Sign in with your LG account</p></div>'):s==='pairing'?SCENES.pairing():s==='asking'?SCENES.asking():s==='lg-home'?SCENES.lg():'';
    SCENES.show(document.getElementById('wall'),html);
    document.getElementById('say').textContent=(SAY[s]||'')+(v.message?' '+v.message+'.':'')+(v.town&&v.hasHome?' Its town is '+v.town.split(/ -?[0-9]/)[0]+'.':'')+(v.hasHome||v.hasHelper?' On it: '+[v.hasHome?'Gallery Home':'',v.hasHelper?'the helper'+(v.helper?', running':', stopped'):''].filter(Boolean).join(' and ')+'.':'');
    var d=s==='devmode';
    put('tv',s==='asking'?[['allow','Accept'],['deny','Decline']]:[v.devApp?['open-devmode','Open Developer Mode',d]:['get-devmode','Install Developer Mode from the store'],['sign-in','Sign in',v.signedIn,!d||v.signedIn],['mode','Dev Mode Status',v.mode,!d||!v.signedIn],['key-server','Key Server',v.keyServer,!d||!v.mode],['extend','Extend',false,!d||!v.mode],['live','Watch a channel',s==='live'],['restart','Restart']]);
    put('remote',[['power',s==='off'?'Turn on':'Turn off'],['home','Home'],['home3','Home three times'],['ok','OK',false,s!=='pairing'],['back','Back']]);
    put('wrong',WRONG.map(function(w){return['trouble:'+w[0],w[1],v.troubles.indexOf(w[0])>=0]}))};
  document.addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(b)tell(b.dataset.a)});
  tell('ready');
})();
