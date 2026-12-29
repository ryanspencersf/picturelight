// Every word the person reads. A screen is a title, what to say, and what can be done. No code words, and nothing blamed on the reader.
(function(){
  'use strict';
  var esc=SCENES.esc,SKETCH='A sketch. The words on your TV may differ a little.';
  function p(s,c){return'<p'+(c?' class="'+c+'"':'')+'>'+s+'</p>'}
  function steps(a){return'<ol>'+a.map(function(s){return'<li>'+s+'</li>'}).join('')+'</ol>'}
  function worked(s){return p(s,'worked')}
  function link(label,act,value){return'<button class="link" data-act="'+act+'" data-value="'+(value||'')+'">'+label+'</button>'}
  function name(l){return l.tv?esc(l.tv.name+(l.tv.model&&l.tv.name.indexOf(l.tv.model)<0?', '+l.tv.model:'')):'your TV'}
  var OTHERS={'com.gathin.tvhome':'Clean Your TV','com.cleanyourtv.root':'Clean Your TV','app.couchtv.helper':'Couch TV’s Home button helper','org.webosbrew.inputhook':'LG Input Hook'};

  window.WORDS={
    welcome:function(l){
      if(l.busy)return{title:'Saying hello to '+name(l),wait:true,scene:['painting','monet',14]};
      if(l.known)return{title:'Welcome back',body:p('Last time, this Mac was connected to '+name(l)+'.')+p('Checking it again also puts the newest Picturelight on it, and starts it again if it has stopped.')+
        p('This Mac keeps the key to your TV in a folder only you can open, so that you can come back like this. '+link('Forget this TV','forget')+' deletes it.','small'),
        main:['Check it again','start'],more:[['Take Picturelight off','undo'],['Use a different TV','other-tv'],['Something is wrong','report']],scene:['painting','monet']};
      return{title:'Paintings on your LG TV, whenever you press Home',body:p('This puts Picturelight on your television, one step at a time. Most of it is done with the TV’s remote.')+
        p('You need an LG TV with webOS 5 or later, which began in 2020. Turn it on, and check that it is on the same home network as this Mac.')+
        p('You can stop at any step. Nothing on the TV changes until you say so, and this app can take it all off again.'),
        main:['Start','start'],more:[['Take Picturelight off a TV','undo'],['Credits','credits']],scene:['painting','monet']}},

    find:function(l){
      if(l.busy&&l.doing==='knocking')return{title:'Saying hello to '+name(l),wait:true,scene:['off']};
      if(l.busy)return{title:'Looking for your TV',body:p('This takes a few seconds.')+p('If your Mac asks whether this app may find devices on your local network, choose Allow. It is how it reaches the TV.','soft'),wait:true,more:[['Type its address instead','stop-looking']],scene:['off']};
      if(l.found.length)return{title:l.found.length>1?'Which one is your TV?':'Is this your TV?',
        body:'<div class="tvs">'+l.found.map(function(t){return'<button data-act="choose" data-value="'+esc(t.address)+'"><b>'+esc(t.name)+'</b><span>'+(t.model?esc(t.model)+', ':'')+'at '+esc(t.address)+'</span></button>'}).join('')+'</div>',
        more:[['Look again','find'],['Type its address instead','go','address']],scene:['lg']};
      return{title:'Looking stopped',main:['Look again','find'],more:[['Type its address','go','address']],scene:['lg']}},

    address:function(l){return{title:l.busy?'Saying hello to your TV':'Type the TV’s address',wait:l.busy,body:l.busy?'':p('On the TV, open Settings, then Network, then the connection you use. The address is four numbers with dots between them.'),
      input:l.busy?null:{act:'address',label:'Address',hint:'192.168.1.20'},main:l.busy?null:['Continue'],more:l.busy?[]:[['Look for it again','find'],['Back to the start','home']],scene:['network'],note:SKETCH}},

    account:function(){return{title:'First, a free LG account',body:p('LG lets people add their own apps with a feature it calls Developer Mode. It is LG’s own and free, and you do not need to be a developer.')+
      steps(['Open '+link('LG’s developer site','link','account')+' and choose Sign In, then Create Account.','Pick your country, agree to the terms, and choose a password.','LG sends you an email. Open the link in it.'])+
      worked('It worked if the site lets you sign in.')+p('An account works on one TV at a time.','small'),
      main:['I have an account','go','app'],more:[['Developer Mode is already on','mode-on']],scene:['site'],note:'On this Mac, not on the TV'}},

    app:function(){return{title:'Add LG’s Developer Mode app',body:steps(['On the TV, open LG’s app store and search for “Developer Mode”.','Install it and open it.','Sign in with the account you just made.'])+
      worked('It worked if you see a line that says Dev Mode Status.'),main:['I see it','go','mode'],more:[['Back','go','account']],scene:['store'],note:SKETCH}},

    mode:function(l){
      if(l.busy)return{title:'Waiting for the TV to come back',body:p('It is restarting with Developer Mode on. This can take a minute.'),wait:true,scene:['off']};
      return{title:'Turn on Developer Mode',body:steps(['In the Developer Mode app, choose Dev Mode Status, so that it says ON.','The TV restarts by itself. Wait until you see a picture again.'])+
        worked('It worked if Dev Mode Status still says ON when you open the app again.'),main:['The TV has restarted','mode-on'],more:[['Back','go','app']],scene:['devmode','mode'],note:SKETCH}},

    passphrase:function(l){
      if(l.busy)return{title:'Connecting',wait:true,scene:['devmode','key'],note:SKETCH};
      return{title:'Type the passphrase',body:steps(['Open the Developer Mode app on the TV again.','Choose Key Server, so that it says ON.','Type the six characters at the bottom left. Capitals matter.']),
        input:{act:'passphrase',label:'Passphrase',phrase:true},after:p('The passphrase is used once, here on this Mac, and is not saved. The key it opens is kept in a folder only you can open, so that you can update Picturelight or remove it later.','small'),
        main:['Connect'],more:[['Back to the start','home']],scene:['devmode','key'],note:SKETCH}},

    check:function(l){
      if(l.busy||!l.facts)return{title:'Looking at your TV',body:p('This only reads. Nothing is changed.'),wait:true,scene:['painting','bierstadt',26]};
      var f=l.facts,r=[['Model',f.model||'It did not say'],['Version',f.webOS?'webOS '+esc(f.webOS):'It did not say'],['Free space',f.freeKB==null?'It did not say':Math.round(f.freeKB/1024)+' MB, and this needs '+l.needMB+' MB'],
        ['Already there',f.home==='none'&&f.helper==='none'&&!f.others.length?'Nothing like this':f.home==='ours'&&f.helper==='ours'?'This Picturelight':f.home!=='none'?'Another version of Picturelight':'Another replacement for Home']];
      var s={'made-on':'Picturelight was made on this model.','same-version':'Picturelight was made on this version of webOS, but nobody has tried this model yet. It should behave the same. If it does not, this app takes it off again.',
        older:'Picturelight was made on a newer TV, from 2021. It has been written with webOS 5 in mind too, but nobody has seen it run there yet, so you may be the first. If something is wrong, this app writes down what happened and takes Picturelight off again.',
        untested:'Nobody has tried Picturelight on this version of webOS yet. It may work well, partly, or not at all. If it does not, this app takes it off again.',unknown:'The TV did not say which version it has, so nobody can say whether this works on it. If it does not, this app takes it off again.'}[l.standing]||'';
      // What other projects have met on the newest sets. See COMPATIBILITY.md.
      if(l.standing==='untested'&&f.webOS==='25')s+=' Some TVs with this version do not allow installing at all; you would see that at the next step, and nothing changes.';
      if(l.standing==='untested'&&f.webOS==='26')s+=' This version may keep LG’s own screensaver, and the live picture from other devices may be missing.';
      var n=f.others.map(function(x){return OTHERS[x]}).filter(function(x,i,a){return x&&a.indexOf(x)===i}).join(' and ');
      var old=f.helper==='other'?p('This TV already has a Home button helper'+(n?', from '+n:'')+'. This one takes its place, and taking Picturelight off later does not bring the old one back.'):n?p('This TV also has '+n+'. Two of these cannot share the Home button, so turn that one off first.'):'';
      return{title:'Here is your TV',body:'<dl>'+r.map(function(x){return'<dt>'+x[0]+'</dt><dd>'+x[1]+'</dd>'}).join('')+'</dl>'+p(s)+old+p('Nothing has been changed yet.','soft'),main:[f.home==='ours'&&f.helper==='ours'?'Start it again':'Put Picturelight on this TV','install'],more:[['Not now','home']],scene:['painting','bierstadt',26]}},

    installing:function(l){
      var d={stopping:'Getting ready','sending-home':'Sending Picturelight','sending-helper':'Sending the Home button helper','home-pressed':'Someone pressed Home, so trying that part again',starting:'Nearly there'}[l.doing]||'Getting ready';
      return{title:'Putting Picturelight on your TV',body:p('Keep the TV on. If someone presses Home meanwhile, LG’s own Home opens as usual and no harm is done.'),progress:l.progress,line:d,scene:['painting','bierstadt','progress']}},

    pair:function(l){
      if(l.pairing==='unavailable')return{title:'This TV cannot be asked',body:p('The TV did not let the helper keep a permission. The Home button can work without it.')+p('Picturelight then cannot tell which app is open, so it may not come back by itself when you close one.'),main:['Go on without it','pair-skip'],more:[['Try once more','pair']],scene:['pairing']};
      if(l.pairing==='declined')return{title:'The TV was told no',body:p('That is fine if it was a slip. Press OK on the remote to be asked again, and choose the answer that allows it.'),more:[['Show it on the TV again','pair'],['Go on without it','pair-skip']],scene:['asking'],remote:'ok',note:SKETCH};
      if(l.pairing==='closed')return{title:'Is the question still on the TV?',body:p('If the TV shows something else, perhaps because Home was pressed, bring the question back. If you still see it, just answer it there.'),main:['Show it again','pair'],more:[['Go on without it','pair-skip']],scene:['pairing'],remote:'ok',note:SKETCH};
      return{title:'Answer two questions on the TV',body:steps(['The TV shows “Pair with this TV”. Press OK on the remote.','LG then asks whether to allow it. Choose the answer that allows it.'])+
        p('This lets the helper see which app is open, so that Picturelight knows when to step aside. It stays inside the TV.','soft')+worked('This page moves on by itself once you have answered.'),more:[['I don’t see a question','pair']],scene:['pairing'],remote:'ok',note:SKETCH}},

    starting:function(){return{title:'Starting it',body:p('The TV may show Picturelight for a moment.'),wait:true,scene:['painting','bierstadt']}},

    press:function(l){
      if(l.heard)return{title:'The TV heard you',body:p('Is a picture on the screen, with your apps? The first time can take ten seconds.'),main:['Yes, it is there','home-yes'],more:[['No, something else','home-no','other']],scene:['painting','friedrich'],remote:'home'};
      return{title:'Now press Home',body:p('Open any app or channel on the TV first. Then press the Home button once, on the LG remote that has a pointer, and wait ten seconds.')+p('What do you see?'),
        main:['Picturelight','home-yes'],more:[['LG’s own Home','home-no','lg'],['Nothing new','home-no','nothing']],scene:['off'],remote:'home'}},

    reminder:function(l){
      if(l.reminded)return{title:'Check your calendar',body:p('Your calendar app should have opened with the reminder: every four weeks, at seven in the evening. Save it there.'),main:['Continue','town'],more:[['Open it again','remind']],scene:['devmode','extend'],note:SKETCH};
      return{title:'One thing to do every few weeks',body:p('Developer Mode has a time limit. When it runs out, LG takes Picturelight off the TV and its own Home comes back.')+steps(['Open the Developer Mode app on the TV.','Choose Extend, next to Remain Session.'])+
        p('That line also shows how long is left. People report about 1,000 hours, or six weeks, though LG does not promise a number. If it ever runs out, just open this app again.','soft'),main:['Remind me every four weeks','remind'],more:[['No, thanks','town']],scene:['devmode','extend'],note:SKETCH}},

    town:function(l){
      var who=p('Your town goes to Open-Meteo, which finds it and gives the TV its weather and the height of its hills, and to Norway’s weather institute if Open-Meteo does not answer. It goes to nobody else.','small');
      if(l.busy)return{title:l.doing==='handing'?'Saving it':'Looking for it',wait:true,scene:['painting','aivazovsky']};
      if(l.town)return{title:esc(l.town.name)+' it is',body:l.townSent?p('Sent to your TV, where Picturelight is opening. Plain Air and Almanac should now show your sky, your weather and your sunrise. The hills take a few minutes to arrive.')+p('If the place looks wrong, choose your town on the TV: in Picturelight’s settings, under Place.','soft'):p('This Mac has saved it, but could not pass it to the TV. Check that the TV is on, then choose the town once more. Or choose it on the TV: in Picturelight’s settings, under Place.'),
        main:['Continue','done'],more:[['Choose another','town']],scene:['painting','aivazovsky']};
      if(l.towns.length)return{title:l.towns.length>1?'Which one is yours?':'Is this it?',body:'<div class="tvs">'+l.towns.map(function(t,i){return'<button data-act="town-pick" data-value="'+i+'"><b>'+esc(t.name)+'</b><span>'+esc(t.region)+'</span></button>'}).join('')+'</div>',
        more:[['Search again','town'],['Skip this','done']],scene:['painting','aivazovsky']};
      return{title:'Where is your TV?',body:p('Two themes paint the sky outside your window, with its weather and its sunrise. For that they need your town.'),
        input:{act:'town-search',label:'Town or postal code',hint:''},after:who+p('If you skip this, the TV guesses from its internet connection, by way of geojs.io, and may be tens of miles off. You can change it on the TV at any time.','small'),
        main:['Search'],more:[['Skip this','done']],scene:['painting','aivazovsky']}},

    report:function(l){
      if(l.busy||!l.report)return{title:'Writing down what happened',body:p('It also asks the TV, if the TV answers.'),wait:true,scene:['lg']};
      return{title:'Read it, then send it',body:p('This is all of it. Your name, town, addresses, the key, the passphrase, the serial number and the names of your apps are left out.')+'<pre tabindex="0">'+esc(l.report)+'</pre>'+
        p(l.saved?'Saved. Send that file to whoever gave you this app. This app never sends it.':'Save it as a file, then send the file to whoever gave you this app. This app never sends it.'),
        main:[l.saved?'Go back':'Save the file',l.saved?'report-close':'report-save'],more:l.saved?[['Save it again','report-save']]:[['Go back','report-close']],scene:['lg']}},

    done:function(){return{title:'Picturelight is on your TV',body:p('Press Home whenever you like. Themes and pictures are in its settings.')+p('To get LG’s Home back at once, press Home three times quickly. Picturelight comes back the next time you turn the TV on.')+
      p('This app can also take everything off the TV.'),main:['Close','quit'],more:[['Take it off','undo'],['Something is wrong','report'],['Credits','credits']],scene:['painting','friedrich']}},

    undo:function(){return{title:'Take Picturelight off this TV?',body:p('This removes Picturelight and its helper, and LG’s Home has the button again. Your other apps, inputs and settings are not touched.')+p('Developer Mode stays as it is. You can turn it off in LG’s Developer Mode app, or let it run out.','soft'),
      main:['Take it off','undo-go'],more:[['Keep it','home']],scene:['painting','aivazovsky']}},

    undoing:function(l){return{title:'Taking it off',body:p('Keep the TV on for a moment.'),progress:l.progress,line:{stopping:'Letting go of the Home button','removing-helper':'Removing the helper','removing-home':'Removing Picturelight',checking:'Making sure nothing is left'}[l.doing]||'',scene:['painting','aivazovsky','fading']}},

    'undo-release':function(){return{title:'Press Home three times, quickly',body:p('The helper is not answering this Mac. Three quick presses make it let go of the Home button. That works without this Mac.')+p('Then press Home once more. LG’s own Home should open.')+p('Nothing has been removed yet.','soft'),main:['LG’s Home opened','released'],more:[['Try the usual way again','undo-go']],scene:['lg'],remote:'home'}},

    'undo-press':function(){return{title:'Press Home once more',body:p('Both apps are gone from the TV. Did LG’s own Home open?'),main:['Yes, it opened','lg-back'],more:[['No','lg-not-back']],scene:['lg'],remote:'home'}},

    undone:function(){return{title:'LG’s Home is back',body:p('Picturelight is off the TV, and this Mac has deleted its key.')+p('If you added a calendar reminder, delete it too.'),main:['Close','quit'],more:[['Start over','home']],scene:['lg']}},

    credits:function(){return{title:'Credits',body:p('The Home button works thanks to '+link('Clean Your TV','link','clean-your-tv')+' by Razdva122 and contributors. The helper is a changed copy of theirs. They have not endorsed this one.')+
      '<p class="legal">MIT License. Copyright (c) 2026 Gathin. Copyright (c) 2026 OmkarK97. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.</p>'+
      p('What other people’s LG TVs did, written down by '+link('Couch TV','link','couch-tv')+' and its users, shaped this app’s checks. The paintings are by Monet, Bierstadt, Friedrich and Aivazovsky, and are in the public domain. The type is Hanken Grotesk and Newsreader, under the SIL Open Font License.','small')+
      p('Picturelight is not made or approved by LG. LG and webOS are its trademarks.','small'),main:['Back','close-credits'],scene:['painting','monet']}}
  };

  /* The last check failed. The first time, what to do in order. After that the same again helps nobody: restart the TV once,
     and then stop, with LG's Home as it was and the facts for someone who can help. */
  var STUCK=[['Tell someone what happened','report'],['Take everything off','undo']];
  function home(what,todo){return function(l){
    if(l.tries<2)return p(what)+steps(todo);
    if(l.tries===2)return p(what)+steps(['Restart the TV: unplug it, wait a minute, and plug it in.','When you see a picture, start the helper with the button below.','Press Home once, and wait ten seconds.']);
    return p(what)+p('Trying again is not likely to help, and it is not something you did. Two things are left:')+steps(['Tell the person who gave you this app what happened. The app writes it down for you to read first.','Take everything off. LG’s Home then works as it did before.'])}}

  // What went wrong: what is true now, then what to do. again is the label of the button that tries once more.
  window.TROUBLES={
    'local-network-blocked':{title:'Your Mac is keeping this app off your network',body:p('In System Settings, open Privacy & Security, then Local Network, and turn on Picturelight Setup. Then try again.'),again:'Try again',more:[['Open System Settings','link','local-network']]},
    'no-network':{title:'This Mac is not on a home network',body:p('Connect it to the same Wi-Fi or router as the TV, then try again. If you use a VPN, turn it off for now.'),again:'Try again'},
    'none-found':{title:'No LG TV answered',body:p('Check three things: the TV is on and showing a picture, it is on the same network as this Mac, and neither is on a guest network.')+p('Some home networks hide devices from each other’s searches. The TV’s address still works then.'),again:'Look again',more:[['Type its address','go','address']]},
    'bad-address':{title:'That is not a home address',body:p('It should be four numbers with dots between them, and start with 192.168, 10, or 172.')},
    'not-a-tv':{title:'Something answered, but not like an LG TV',body:p('The address may belong to another device now, because home networks hand them out again. Look for the TV once more.'),again:'Try again',more:[['Look for the TV','find']]},
    asleep:{title:'Your TV is not answering',body:p('It is probably off or asleep. Turn it on with the remote, wait until you see a picture, then try again.')+p('If it is on, check that it is still on the same network as this Mac.','soft'),again:'Try again',more:[['Look for the TV','find']],scene:['off']},
    'developer-mode-off':{title:'Developer Mode is off',body:function(l){return p('The TV is on, but Developer Mode is not. It may have run out, or not been turned on yet.')+steps(['Open the Developer Mode app on the TV, and sign in if it asks.','Choose Dev Mode Status, so that it says ON.','Wait for the TV to restart.'])+p(l.goal==='undo'?'If it ran out, LG takes Picturelight off by itself when the TV restarts, and there is nothing left to do here.':'If it ran out, LG has removed Picturelight, or will at the next restart. This app puts it back.','soft')},main:['The TV has restarted','mode-on'],more:[['I don’t have an account','go','account']],scene:['devmode','mode'],note:SKETCH},
    'key-server-off':{title:'Key Server is off',body:p('The TV answered, but it is not handing out its key. In the Developer Mode app, choose Key Server so that it says ON. It turns itself off whenever the TV restarts.')},
    'wrong-passphrase':{title:'That passphrase did not fit',body:p('Compare it with the TV, one character at a time. Capitals matter, and these are easy to mix up: O and 0, I and l and 1.')},
    'passphrase-length':{title:'The passphrase has six characters',body:p('It is at the bottom left of the Developer Mode app on the TV.')},
    'key-damaged':{title:'The TV’s key did not arrive whole',body:p('Turn Key Server off and on again on the TV, then type the passphrase once more.')},
    'key-refused':{title:'The TV has a new key',body:p('This happens when Developer Mode was turned off and on again. Turn on Key Server and type the passphrase the TV shows now.')},
    'different-tv':{title:'This may not be the same TV',body:p('Something else answers at that address, or the TV was reset. If the TV in front of you is the right one, turn on Key Server and type the passphrase it shows. If you are not sure, look for the TV again.'),more:[['Look for the TV','find']]},
    'too-old':{title:'This TV is too old for Picturelight',body:function(l){return p('It has webOS '+esc(l.facts&&l.facts.webOS)+'. Picturelight needs webOS 5 or later, because older TVs cannot draw it.')+p('Nothing was changed. You can turn Developer Mode off again in LG’s app.')},main:['Close','quit'],more:[['Use a different TV','other-tv']],scene:['lg']},
    'no-space':{title:'The TV is too full',body:function(l){return p('Picturelight needs '+(l.needMB||20)+' MB free'+(l.facts&&l.facts.freeKB!=null?', and the TV has '+Math.round(l.facts.freeKB/1024)+' MB':'')+'.')+p('Remove an app you no longer use, on the TV, then check again.')},again:'Check again',scene:['lg']},
    dropped:{title:'The connection was lost',body:function(l){return l.screen==='installing'?p('Nothing is broken. LG’s Home still works, and what already arrived stays.')+p('Check that the TV is on, then carry on. Only the rest is sent.'):p('Nothing is broken. Check that the TV is on and on the same network as this Mac, then carry on from here.')},again:'Carry on',scene:['off']},
    'upload-damaged':{title:'Something was lost on the way',body:p('The TV did not receive the whole file, so it was thrown away. Moving the TV or this Mac closer to the router can help.'),again:'Try again'},
    'home-in-use':{title:'Home is being used',body:p('The TV cannot replace Picturelight while someone is opening it. Open any other app on the TV, leave the remote alone for a minute, then try again.'),again:'Try again',scene:['lg']},
    'cannot-talk':{title:'This Mac and this TV do not understand each other',body:p('The TV offers a kind of connection that this version of macOS no longer speaks. Nothing was changed on the TV.')+p('Please tell the person who gave you this app. This can be put right in the app.'),main:['Tell someone what happened','report'],more:[]},
    'install-refused':{title:'The TV did not accept it',body:p('Restart the TV: hold its power button on the remote until it turns off, then turn it on. After that, try again.')+p('If it happens twice, someone can help you faster with the details.','soft'),again:'Try again',details:true},
    'helper-not-stopped':{title:'The old helper is holding the Home button',body:p('Press Home three times quickly on the remote. That makes it let go. Then try again.')+p('Nothing has been changed yet.','soft'),again:'Try again',scene:['lg'],remote:'home'},
    'helper-not-started':{title:'The helper did not start',body:p('Picturelight is on the TV, but the Home button still opens LG’s Home. Try once more. If it does not help, restart the TV and choose Check it again.'),again:'Start it once more',more:[['Take everything off','undo']],details:true,scene:['lg']},
    'helper-stopped':{title:'The helper stopped',body:p('Home opens LG’s Home for now. Three quick presses of Home also do this on purpose. It comes back the next time the TV is turned on, or you can start it now.'),again:'Start it again',more:[['Take everything off','undo']],details:true,scene:['lg'],remote:'home'},
    'home-is-lgs':{title:'LG’s Home opened instead',body:home('The helper did not catch the button. Your TV works as it always did, and nothing is broken.',['Use the LG remote that has a pointer. A plain remote, or a phone app, always opens LG’s Home.','Start the helper again with the button below, then press Home once and wait ten seconds.']),again:'Start it again',more:STUCK,scene:['lg'],remote:'home'},
    'home-not-heard':{title:'Nothing happened',body:home('The helper did not hear the button.',['Check that the remote works at all: press the volume keys.','If nothing on the remote works, press Home three times quickly. That makes the helper let go. If that does not help, unplug the TV for a minute.','Otherwise start the helper again with the button below, then press Home once and wait ten seconds.']),again:'Start it again',more:STUCK,scene:['off'],remote:'home'},
    'home-not-ours':{title:'Home was heard, but Picturelight is not there',body:home('The helper caught the button, but the TV did not show Picturelight.',['Wait ten seconds more. The first time is the slowest.','If it is still not there, start it again with the button below, then press Home once and wait.','To get LG’s Home back right now, press Home three times quickly.']),again:'Start it again',more:STUCK,scene:['lg'],remote:'home'},
    'not-ours':{title:'Picturelight is not on this TV',body:p('There is a Home button helper on it, but it belongs to another project, perhaps Clean Your TV. This app leaves it alone.'),main:['Close','quit'],more:[['Use a different TV','other-tv']],scene:['lg']},
    'remove-refused':{title:'The TV did not let go of it',body:p('Restart the TV, then try again. LG’s Home has the button meanwhile.'),again:'Try again',details:true},
    'still-there':{title:'Something is left',body:p('The TV still lists one of the two apps. Restart the TV, then try again.'),again:'Try again',details:true},
    'lg-not-back':{title:'LG’s Home did not open',body:p('Unplug the TV for a minute, plug it in, and press Home again. Nothing of Picturelight is left on it, so LG’s Home is the only one there is.'),again:'I did that',scene:['lg'],remote:'home'},
    'packages-missing':{title:'This copy of the app is incomplete',body:p('A file it should put on the TV is missing or damaged. Nothing was sent. Download the app again.'),main:['Close','quit']},
    'cannot-save':{title:'This Mac could not save a file',body:p('The disk may be full. Make some room, then try again.'),again:'Try again'},
    'no-ssh':{title:'This Mac is missing a part of macOS',body:p('The app talks to the TV with a tool that comes with every Mac, called ssh, and it is not there. A work Mac may have it turned off.'),main:['Close','quit']},
    'town-short':{title:'Type a little more',body:p('Two letters at least, or a postal code.')},
    'town-not-found':{title:'No town by that name',body:p('Check the spelling, or try the postal code. A larger town nearby works just as well for the sky.')},
    'town-no-answer':{title:'The place search did not answer',body:p('This Mac may be offline, or the search may be busy. Try again, or skip this and choose your town on the TV later.')},
    unknown:{title:'That did not work',body:p('Nothing more was done. Try again, and if it happens twice, pass the details to someone who can help.'),again:'Try again',details:true}
  };
})();
