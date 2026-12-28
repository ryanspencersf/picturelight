/* Marks for the apps that come with the television. LG gives these only as small coloured pictures, which cannot be
   recoloured and fall apart without a box behind them, so they are drawn here in the same solid, single-colour hand
   as the picture frame and the compass in logos.js. Our own drawings, not LG's or Amazon's logos. All on a 48 grid. */
(function(){
  'use strict';
  var L='<g fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">',E='</g>',HOUSE='M24 4.500 5 20.500V43h14V30h10v13h14V20.500z';
  var MORE=[
    ['com.webos.app.livetv','Live TV','#33505c',L+'<rect x="5" y="14" width="38" height="28" rx="5"/><path d="M15 5l9 9 9-9"/>'+E+'<path d="M20 21.500v13l11-6.500z"/>'],
    ['com.webos.app.lgchannels','LG Channels','#b3202c',L+'<rect x="5" y="7" width="38" height="26" rx="5"/><path d="M15 41h18"/>'+E+'<path d="M12.500 14h6v5h-6zM21 14h14.500v5H21zM12.500 21.500H27v5H12.500zM29.500 21.500h6v5h-6z"/>'],
    ['com.webos.app.discovery','Apps','#2f7a4b','<rect x="5" y="5" width="17" height="17" rx="5"/><rect x="26" y="5" width="17" height="17" rx="5"/><rect x="5" y="26" width="17" height="17" rx="5"/><rect x="26" y="26" width="17" height="17" rx="5"/>'],
    ['amazon.alexa.view','Amazon Alexa','#12708c',L+'<circle cx="24" cy="24" r="17.500"/><path d="M16 21.500v5M24 16v16M32 21.500v5"/>'+E],
    ['com.webos.app.homeconnect','Home Dashboard','#1c6f73','<path d="'+HOUSE+'"/>'],
    ['com.webos.app.livepick-full','Who.Where.What?','#5a3f93',L+'<path d="M5.500 14V9.500a4 4 0 0 1 4-4H14M34 5.500h4.500a4 4 0 0 1 4 4V14M42.500 34v4.500a4 4 0 0 1-4 4H34M14 42.500H9.500a4 4 0 0 1-4-4V34"/><circle cx="22.500" cy="22.500" r="7.500"/><path d="M28.500 28.500l5 5"/>'+E],
    ['com.webos.app.mediadiscovery','Media Player','#6a3a86','<path fill-rule="evenodd" d="M11 7h26a7 7 0 0 1 7 7v20a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7V14a7 7 0 0 1 7-7zm8 8.500v17L33.500 24z"/>'],
    ['com.webos.app.sportsteamsettings','Sports Alert','#3b4a9c','<path d="M13 5h22v13.500a11 11 0 0 1-22 0zM21.800 28h4.400v9h-4.400zM14 37h20v6H14z"/>'+L+'<path d="M13 10H6.500v3a8 8 0 0 0 7.500 8M35 10h6.500v3a8 8 0 0 1-7.500 8"/>'+E],
    ['com.webos.app.roomconnect','Room to Room Share','#2d5b96',L+'<path d="M16 12V9.500a4 4 0 0 1 4-4h18.500a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H37"/>'+E+'<rect x="4" y="17" width="28" height="20" rx="5"/><rect x="11" y="39.500" width="14" height="4" rx="2"/>'],
    ['com.twin.app.audiochannel','LG Radio+','#a8482a',L+'<path d="M15.500 15.500a12 12 0 0 0 0 17M32.500 15.500a12 12 0 0 1 0 17M9 9a21.200 21.200 0 0 0 0 30M39 9a21.200 21.200 0 0 1 0 30"/>'+E+'<circle cx="24" cy="24" r="5"/>'],
    ['com.palmdts.devmode','Developer Mode','#9c3434',L+'<path d="M14 13 4.500 24 14 35M34 13l9.500 11L34 35M27.500 9l-7 30"/>'+E],
    ['com.local.nativehome','Home Helper','#4a3a30','<path fill-rule="evenodd" d="M19 3.500h10a6 6 0 0 1 6 6v29a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6v-29a6 6 0 0 1 6-6zm5 6.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-4.500 17v4h9v-4zm0 7v4h9v-4z"/>']];
  var NS='http://www.w3.org/2000/svg',sheet=document.createElementNS(NS,'svg');sheet.setAttribute('aria-hidden','true');sheet.style.cssText='position:absolute;width:0;height:0;overflow:hidden';document.body.appendChild(sheet);
  MORE.forEach(function(m){if(APPS.some(function(a){return a.id===m[0]}))return;
    var s=document.createElementNS(NS,'symbol');s.id='logo-'+APPS.length;s.setAttribute('viewBox','2 2 44 44');s.innerHTML=m[3];sheet.appendChild(s);
    APPS.push({id:m[0],name:m[1],plate:m[2],ink:'#fff',ratio:1,optical:.98,ready:true})})
})();
