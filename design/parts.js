// Parts that several themes are put together from, so each is made in one way only.
(function(){
  'use strict';
  var H=window.Home;
  // The icons at the top right, with what is playing hung from the first of them. Gives back the first.
  H.tools=function(row,names,size,grow){
    var made=names.map(function(n){var b=document.createElement('button');b.setAttribute('aria-label',n);b.innerHTML=H.icon(n,size||32);row.appendChild(b);return H.add(b,{grow:grow||1.1})});
    H.playingLine(row,made[0]);return made[0]};
  // A picture, handed over once it is ready to be shown without a pause.
  H.load=function(url,done,failed){var i=new Image();function ready(){done(i)}
    i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(ready,ready)};if(failed)i.onerror=failed;i.src=url;return i};
})();
