// Album. Salon, with the owner's own photos on the wall and the month each was taken for its label. It is added to a
// build only when there are photos (tools/photos.py), so it is never part of the public site.
(function(){
  'use strict';
  var H=window.Home,salon=H.directions.original;
  H.directions.album=Object.assign({},salon,{name:'Album',own:true,
    start:function(){H.stage().classList.add('original');salon.start.apply(this,arguments)}});
  if(!ART.some(function(a){return a.own})){delete H.directions.album;return}
  THEMES.list.splice(1,0,{id:'album',name:'Album',line:'Your own photographs'});
})();
