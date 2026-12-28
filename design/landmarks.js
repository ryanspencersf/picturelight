// What makes a place itself: real buildings and bridges at their true positions and heights, in meters.
// Seen from far off and drawn in one hazy tone, so a place is only just recognizable under its sky.
var LANDMARKS=(function(){
  'use strict';
  var NY=[ // latitude, longitude, height to the roof, width, top, height of the spire
    [40.7127,-74.0134,417,62,'taper',541],[40.7109,-74.0116,329,60,'flat'],[40.7104,-74.0119,298,56,'slant'],[40.7133,-74.0120,226,50,'flat'],[40.7124,-74.0083,200,40,'point',241],[40.7108,-74.0056,265,42,'flat'],[40.7065,-74.0078,240,36,'point',290],[40.7069,-74.0097,230,38,'point',283],[40.7079,-74.0088,248,52,'flat'],[40.7053,-74.0108,199,40,'flat'],[40.7060,-74.0055,206,46,'flat'],[40.7048,-74.0093,195,48,'flat'],[40.7036,-74.0133,165,52,'flat'],[40.7074,-74.0043,163,50,'flat'],[40.7146,-74.0061,240,30,'flat'],[40.7179,-74.0063,250,28,'jenga'],[40.7106,-73.9912,258,44,'flat'],
    [40.7484,-73.9857,320,57,'steps',443],[40.7516,-73.9755,246,38,'crown',319],[40.7530,-73.9785,370,52,'taper',427],[40.7555,-73.9849,288,54,'slant',366],[40.7616,-73.9718,426,28,'flat'],[40.7663,-73.9810,472,34,'flat'],[40.7648,-73.9775,400,18,'point',435],[40.7655,-73.9791,306,32,'flat'],[40.7584,-73.9703,279,48,'slant'],[40.7587,-73.9787,259,34,'steps'],[40.7539,-74.0008,372,54,'slant',387],[40.7531,-74.0003,308,50,'slant'],[40.7497,-73.9870,200,40,'flat'],[40.7437,-73.9880,190,24,'flat'],[40.7527,-73.9680,262,30,'flat'],[40.7489,-73.9680,154,72,'flat'],[40.7560,-73.9780,215,44,'flat'],[40.7411,-73.9874,213,26,'point']];
  // The lower city between them, as a scatter of plain blocks where Manhattan really is.
  function rand(n){var v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)}
  [[40.7035,40.7165,-74.0150,-73.9995,70,50,120],[40.7170,40.7440,-74.0060,-73.9790,60,18,50],[40.7450,40.7670,-73.9990,-73.9690,90,50,160]].forEach(function(z,k){for(var i=0;i<z[4];i++){var s=k*1000+i;NY.push([z[0]+(z[1]-z[0])*rand(s),z[2]+(z[3]-z[2])*rand(s+.3),z[5]+(z[6]-z[5])*Math.pow(rand(s+.6),2),40+40*rand(s+.8),'flat'])}});
  return{
    ny:{towers:NY,bridges:[]},
    sf:{towers:[],bridges:[{ends:[[37.8141,-122.4777],[37.8255,-122.4792]],tower:227,deck:67,wide:32,side:.27,sag:.9,shore:true,paint:'#b8402c'}]}}
})();
