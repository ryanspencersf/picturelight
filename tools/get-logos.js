// Fetch the streaming services' logos for your own TV.   node tools/get-logos.js      Then build Home as usual. To stop: delete the file.
// They are the companies' trademarks, not part of this project, and are kept out of git. Without them an app shows its name.
// They come from Simple Icons and Wikimedia Commons, at the addresses in design/logos.js.
const fs=require('fs'),path=require('path'),{serve,launch,sleep}=require('../checks/chrome'),root=path.join(__dirname,'..'),OUT=root+'/tv-src/brand-marks.json';
(async()=>{const web=await serve(root+'/design'),c=await launch(),p=await c.page('try{localStorage.setItem("gallery-home-place",JSON.stringify("Yosemite Valley"))}catch(e){}');await p.go(web.url+'?logos');await sleep(1500);
  const m=await p.run('LOGOS.ready.then(function(){return{all:LOGOS.save(),names:APPS.filter(function(a){return a.src&&!/^sample\\./.test(a.id)}).map(function(a){return[a.id,a.name]})}})');c.close();web.close();
  const got=m.names.filter(([id])=>m.all[id]),not=m.names.filter(([id])=>!m.all[id]).map(x=>x[1]);if(!got.length)throw Error('None could be fetched.');
  fs.writeFileSync(OUT,JSON.stringify({apps:got.map(([id,name])=>({id,name,ratio:m.all[id].ratio})),symbols:got.map(([id],i)=>'<symbol id="brand-'+i+'" viewBox="'+m.all[id].box+'">'+m.all[id].body+'</symbol>')}));
  console.log(got.length+' logos are in tv-src/brand-marks.json, for your own TV.'+(not.length?' Not found: '+not.join(', '):''));setTimeout(()=>process.exit(),700)})().catch(e=>{console.error(e.message);process.exit(1)});
