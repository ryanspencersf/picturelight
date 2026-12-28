// Before anything else on the TV: no tuning panel, and what earlier versions of Home remembered.
(function(){
  try{if(!/[?&]clean/.test(location.search))history.replaceState(null,'',location.pathname+'?clean')}catch(e){}
  try{
    ['order','hidden'].forEach(function(k){var v=localStorage.getItem(k);if(v&&!localStorage.getItem('gallery-home-'+k))localStorage.setItem('gallery-home-'+k,v)});
    var t=localStorage.getItem('theme');if(t==='other'||t==='salon')localStorage.setItem('theme',localStorage.getItem('gallery-home-theme')||(t==='other'?'pleinair':'original'));
  }catch(e){}
})();
