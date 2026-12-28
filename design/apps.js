// The apps as the person has arranged them: their order and the ones they have hidden. One arrangement, shared by
// every theme. Hiding only hides; nothing is ever uninstalled. What is installed comes from Platform.
var Apps=(function(){
  'use strict';
  function read(k){try{return JSON.parse(localStorage.getItem('gallery-home-'+k))||null}catch(e){return null}}
  function keep(k,v){try{localStorage.setItem('gallery-home-'+k,JSON.stringify(v))}catch(e){}}
  function ids(v){return Array.isArray(v)?v.filter(function(x){return typeof x==='string'}):[]}
  var order=ids(read('order')),hidden=ids(read('hidden')),made={};
  function known(id){return APPS.filter(function(a){return a.id===id})[0]}
  // An app without a mark of its own is set in type, on a quiet plate.
  function app(x){return known(x.id)||(made[x.id]=made[x.id]&&made[x.id].name===x.name?made[x.id]:{id:x.id,name:x.name,plate:/^#[0-9a-f]{6}$/i.test(x.plate||'')?x.plate:'#26262a',ink:'#fff'})}
  function device(x){return{id:x.id,name:x.name,port:x.port,live:!!x.live,fixed:true,plate:'#16171b',ink:'#fff'}}
  function installed(){var l=(Platform.apps()||[]).map(app);return l.length?l:APPS.slice()}
  function by(id){return installed().filter(function(a){return a.id===id})[0]||inputs().filter(function(a){return a.id===id})[0]||known(id)}
  function inputs(){return(Platform.inputs()||[]).map(device)}
  // Their own order first; then the ones that have marks; anything new joins the end.
  function all(){return installed().map(function(a,i){var n=order.indexOf(a.id),k=APPS.indexOf(a);return{a:a,n:n>=0?n:1000+(k>=0?k:500+i)}}).sort(function(x,y){return x.n-y.n}).map(function(x){return x.a})}
  return{by:by,inputs:inputs,
    list:function(){var l=all().filter(function(a){return hidden.indexOf(a.id)<0});if(!l.length){hidden=[];l=all()}return inputs().concat(l)},
    hidden:function(){return hidden.filter(function(id){return installed().some(function(a){return a.id===id})})},
    // Hidden apps keep their place, so they come back where they were. So do any that are not installed just now.
    arrange:function(ids){var full=all().map(function(a){return a.id}),n=0;order=full.map(function(id){return hidden.indexOf(id)>=0?id:ids[n++]}).filter(Boolean).concat(order.filter(function(id){return full.indexOf(id)<0}));keep('order',order)},
    hide:function(id){if(!order.length)order=all().map(function(a){return a.id});keep('order',order);hidden.push(id);keep('hidden',hidden)},
    unhide:function(){var back=this.hidden();hidden=[];keep('hidden',hidden);return back},
    reset:function(){order=[];hidden=[];keep('order',order);keep('hidden',hidden)}}
})();
