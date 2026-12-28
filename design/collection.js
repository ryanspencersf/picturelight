// Which picture comes next: what kind, which collections, what light, and in what order. One choice, shared by every
// theme that shows pictures. "Varied" works for the feeling of variety: chance alone puts three seascapes in a row
// and it feels like a small collection, so each picture is picked to contrast with the last few.
window.Collection=(function(){
  'use strict';
  var NAMES=['sea','mountains','city','space','botanical','abstract','prints'],KEY='gallery-home-collection-2',PAST='gallery-home-shown';
  var choice={},past=[];
  function plain(){choice.source='mix';choice.balance=50;choice.order='varied';choice.mood='any';choice.on={};NAMES.forEach(function(n){choice.on[n]=true})}
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  plain();
  // Only what could have been chosen is taken back; anything else that has got into the store is left there.
  var had=read(KEY),MAY={source:['paintings','photographs','mix','own'],order:['varied','shuffled','in order'],mood:['any','bright','dusk','dark','time of day']};
  if(had&&typeof had==='object'){Object.keys(MAY).forEach(function(k){if(MAY[k].indexOf(had[k])>=0)choice[k]=had[k]});if(had.balance>=0&&had.balance<=100)choice.balance=+had.balance;if(had.on&&typeof had.on==='object')NAMES.forEach(function(n){if(typeof had.on[n]==='boolean')choice.on[n]=had.on[n]})}
  // What has been shown, newest first, kept between visits so Home does not open on the same picture every time.
  [].concat(read(PAST)||[]).forEach(function(f){ART.forEach(function(a){if(a.file===f)past.push(a)})});
  ART.forEach(function(a){a.rgb=[1,3,5].map(function(i){return parseInt(a.tone.slice(i,i+2),16)/255})});

  // By the clock: bright in the day, dusk either side, dark at night.
  function light(){if(choice.mood!=='time of day')return choice.mood;var h=new Date().getHours()+new Date().getMinutes()/60;return h>=9&&h<16.5?'bright':h>=6&&h<9||h>=16.5&&h<20?'dusk':'dark'}
  function pool(){var l=light();
    // A theme for the owner's own photos shows all of those and nothing else; every other theme leaves them out.
    if(own())return ART.filter(function(a){return a.own&&!a.broken});if(choice.source==='own')choice.source='mix';
    function fits(a,mood){return!a.own&&a.tags.some(function(t){return choice.on[t]})&&(mood==='any'||a.light===mood)&&(choice.source==='mix'||choice.source===a.kind+'s')&&!a.broken}
    var p=ART.filter(function(a){return fits(a,l)});
    // A narrow choice loosens its mood before it ever leaves the wall empty.
    if(p.length<2)p=ART.filter(function(a){return fits(a,'any')});
    return p.length?p:ART.filter(function(a){return!a.broken&&!a.own})}
  function own(){var H=window.Home,d=H&&H.directions&&H.directions[H.name];return!!(d&&d.own)&&ART.some(function(a){return a.own&&!a.broken})}

  // How alike two pictures feel, 0 to about 3.5.
  function alike(a,b){
    var shared=a.tags.filter(function(t){return b.tags.indexOf(t)>=0}).length,all=a.tags.length+b.tags.length-shared,d=0;
    a.rgb.forEach(function(v,i){d+=(v-b.rgb[i])*(v-b.rgb[i])});
    return(a.artist===b.artist?.9:0)+.9*shared/all+(a.light===b.light?.4:0)+(a.kind===b.kind?.35:0)+Math.max(0,1-Math.sqrt(d)*2.2)}
  var FADE=[1,.6,.38,.24,.15];
  function pick(from){
    if(choice.order==='in order')return from[0];
    if(choice.order==='shuffled')return from[Math.floor(Math.random()*from.length)];
    var best,least=1e9;from.forEach(function(a){var s=Math.random()*.35;FADE.forEach(function(w,i){if(past[i])s+=w*alike(a,past[i])});if(s<least){least=s;best=a}});return best}

  // Everything that fits is shown once before anything returns. In a mix each kind takes its own turn through.
  var KINDS=['painting','photograph'];
  function next(){
    if(!pool().length)ART.forEach(function(a){a.broken=false});var p=pool(),kinds=KINDS.filter(function(k){return p.some(function(a){return a.kind===k})}),from=p;
    if(kinds.length===2){var recent=past.filter(function(a){return p.indexOf(a)>=0}).slice(0,9),photos=recent.filter(function(a){return a.kind==='photograph'}).length,want=choice.balance/100;
      var kind=want<=0?'painting':want>=1?'photograph':(photos+.5)/(recent.length+1)<want?'photograph':'painting';from=p.filter(function(a){return a.kind===kind})}
    var fresh=from.filter(function(a){return!a.shown});
    if(!fresh.length){from.forEach(function(a){a.shown=false});fresh=from.filter(function(a){return past.slice(0,Math.floor(from.length/2)).indexOf(a)<0});if(!fresh.length)fresh=from}
    // The very first visit opens where the original did.
    var a=past.length?pick(fresh):fresh.indexOf(ART[0])>=0?ART[0]:pick(fresh);
    a.shown=true;past=[a].concat(past.filter(function(x){return x!==a})).slice(0,60);keep(PAST,past.map(function(x){return x.file}));return a}
  past.slice(0,40).forEach(function(a){a.shown=true});
  function save(){keep(KEY,choice)}
  return{names:NAMES,choice:choice,save:save,reset:function(){plain();save()},count:function(){return pool().length},next:next,alike:alike,
    // The current picture still belongs, so changing a dial need not change the wall.
    keeps:function(a){return pool().indexOf(a)>=0},
    forget:function(a){a.broken=true;past=past.filter(function(x){return x!==a})},
    // When the internet was away, not the pictures, they all deserve another try.
    forgive:function(){ART.forEach(function(a){a.broken=false})}}
})();
