// A pretend LG television, put in place before the page loads. window.__tv records what Home asks for and lets a test answer.
(function(){
  if(window.__tv)return;var T=window.__tv={calls:[],closed:0,subs:{},reply:{returnValue:true},inputs:null};
  function send(b,o){setTimeout(function(){b.onservicecallback&&b.onservicecallback(JSON.stringify(o))},5)}
  T.devices=function(a,b){return{returnValue:true,devices:[{appId:'com.webos.app.hdmi1',label:'Apple OTT',activate:a,connected:true,subList:[{osdName:'Apple TV'}]},{appId:'com.webos.app.hdmi2',label:'Switch2 Game Console',activate:b,connected:true},{appId:'com.webos.app.hdmi3',label:'HDMI 3',activate:false,connected:false},{appId:'com.gathin.tvhome',activate:true,connected:true}]}};
  T.video=function(o){return{returnValue:true,video:[Object.assign({connected:false,appId:'unknown',contentType:'unknown',width:0,height:0,frameRate:0,muted:false},o)]}};
  T.push=function(k,o){(T.subs[k]||[]).forEach(function(b){send(b,o)})};
  window.PalmServiceBridge=function(){this.cancel=function(){}};
  PalmServiceBridge.prototype.call=function(u,p){var d=JSON.parse(p||'{}');T.calls.push([u.replace('luna://',''),d]);
    if(/getAllInputStatus/.test(u)){(T.subs.inputs=T.subs.inputs||[]).push(this);send(this,T.devices(true,false))}
    else if(/videooutput/.test(u)){(T.subs.video=T.subs.video||[]).push(this);send(this,T.video({}))}
    else if(/settingsservice/.test(u))send(this,{returnValue:true,settings:{smartServiceCountryCode2:'US'}})
    else if(/webos\.media/.test(u)){(T.subs.media=T.subs.media||[]).push(this);send(this,{returnValue:true,subscription:true})}
    else if(/launch$/.test(u)&&T.reply)send(this,T.reply)};
  window.PalmSystem={launchParams:sessionStorage.getItem('params')||'{}',activate:function(){}};
  window.close=function(){T.closed++};
  // Desktop Chrome cannot open ext://hdmi; a television can, so its complaint is not passed on.
  window.addEventListener('error',function(e){if(e.target&&/^(SOURCE|VIDEO)$/.test(e.target.tagName))e.stopImmediatePropagation()},true);
  T.launches=function(){return T.calls.filter(function(c){return/launch$/.test(c[0])}).map(function(c){return c[1].id})};
  T.tell=function(p){document.dispatchEvent(new CustomEvent('webOSRelaunch',{detail:p}))};
  T.key=function(k,code){var e=new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true});if(code)Object.defineProperty(e,'keyCode',{value:code});document.body.dispatchEvent(e);var u=new KeyboardEvent('keyup',{key:k,bubbles:true});document.body.dispatchEvent(u)};
  T.wait=function(n){return new Promise(function(r){setTimeout(r,n)})};
})();
