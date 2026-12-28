// The family's own photos, handed over by the Home Helper while Home runs. Read straight after the picture library and
// before anything uses it: what was there last time is remembered, so the first picture never waits for an answer.
window.AlbumPhotos=(function(){
  'use strict';
  var KEY='gallery-home-album',kept={},ids='';
  try{kept=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}if(typeof kept!=='object'||Array.isArray(kept))kept={};
  function place(p){return!!p&&p.port>0&&p.port<65536&&/^[0-9a-f]{32}$/.test(p.key)}
  function good(x){return!!x&&/^[0-9a-f]{16}$/.test(x.id)&&/^#[0-9a-f]{6}$/.test(x.tone)&&/^#[0-9a-f]{6}$/.test(x.wall)&&/^(bright|dusk|dark)$/.test(x.light)&&Array.isArray(x.lum)&&x.lum.length===4}
  function base(){return place(kept.place)?'http://127.0.0.1:'+kept.place.port+'/'+kept.place.key+'/':''}
  function picture(x){return{file:'album-'+x.id,src:base()+'photo/'+x.id+'.jpg',small:base()+'photo/'+x.id+'-s.jpg',title:String(x.title||''),artist:'',place:'',kind:'photograph',own:true,album:x.id,tags:['own'],at:'50% 50%',light:x.light,wall:x.wall,tone:x.tone,lum:x.lum,rgb:[1,3,5].map(function(i){return parseInt(x.tone.slice(i,i+2),16)/255})}}
  // Makes the library agree with the list. Pictures that stay keep their place and their history.
  function hang(list){
    var want={};list.forEach(function(x){want[x.id]=x});
    for(var i=ART.length-1;i>=0;i--){var a=ART[i];if(!a.album)continue;if(want[a.album]){var p=picture(want[a.album]);a.src=p.src;a.small=p.small;delete want[a.album]}
      // Whoever still holds it finds nothing there and moves on.
      else{ART.splice(i,1);a.src=a.small='data:,';if(window.Collection)Collection.forget(a)}}
    list.forEach(function(x){if(want[x.id])ART.push(picture(x))});
    var now=list.map(function(x){return x.id}).join()+base(),changed=now!==ids;ids=now;return changed}
  function set(list){list=(Array.isArray(list)?list:[]).filter(good);kept.photos=list;save();return hang(list)}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(kept))}catch(e){}}
  if(base()&&Array.isArray(kept.photos))hang(kept.photos=kept.photos.filter(good));else kept.photos=[];
  return{base:base,set:set,count:function(){return ART.filter(function(a){return a.own}).length},
    at:function(p){if(!place(p))return false;if(!kept.place||p.port!==kept.place.port||p.key!==kept.place.key){kept.place={port:p.port,key:p.key};save();hang(kept.photos)}return true},
    // The helper is not there. Its photos cannot be drawn until it is, so they step aside, and are not forgotten.
    away:function(){return hang([])}}
})();
