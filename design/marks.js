// Public-domain paintings from Wikimedia Commons, asked for at 4K width.
// file, title, artist, year, medium, where it hangs, focal point, wall color, accent.
var COMMONS="https://commons.wikimedia.org/wiki/Special:FilePath/";
function commons(file,width){return COMMONS+encodeURIComponent(file)+(width?"?width="+width:"")}
var COVERS=[
 ["Monet - Impression, Sunrise.jpg","Impression, Sunrise","Claude Monet","1872","Oil on canvas","Musée Marmottan Monet, Paris","50% 45%","#28333a"],
 ["The Fighting Temeraire, JMW Turner, National Gallery.jpg","The Fighting Temeraire","J. M. W. Turner","1839","Oil on canvas","National Gallery, London","50% 60%","#3a2c22"],
 ["Pieter Bruegel the Elder - Hunters in the Snow (Winter) - Google Art Project.jpg","Hunters in the Snow","Pieter Bruegel the Elder","1565","Oil on panel","Kunsthistorisches Museum, Vienna","50% 40%","#2b332f"],
 ["Vincent van Gogh - Almond blossom - Google Art Project.jpg","Almond Blossom","Vincent van Gogh","1890","Oil on canvas","Van Gogh Museum, Amsterdam","50% 45%","#1f3a40"],
 ["Albert Bierstadt - Among the Sierra Nevada, California - Google Art Project.jpg","Among the Sierra Nevada, California","Albert Bierstadt","1868","Oil on canvas","Smithsonian American Art Museum, Washington","50% 40%","#2d302a"],
 ["Van Gogh - Starry Night - Google Art Project.jpg","The Starry Night","Vincent van Gogh","1889","Oil on canvas","Museum of Modern Art, New York","50% 30%","#1f2a40"],
 ["A Sunday on La Grande Jatte, Georges Seurat, 1884.jpg","A Sunday on La Grande Jatte","Georges Seurat","1884–86","Oil on canvas","Art Institute of Chicago","50% 55%","#2d3a26"],
 ["Tsunami by hokusai 19th century.jpg","Under the Wave off Kanagawa","Katsushika Hokusai","c. 1831","Color woodblock print","From Thirty-Six Views of Mount Fuji","50% 50%","#24323f"],
 ["Caspar David Friedrich - Der Mönch am Meer - Google Art Project.jpg","The Monk by the Sea","Caspar David Friedrich","1808–10","Oil on canvas","Alte Nationalgalerie, Berlin","50% 60%","#232f33"],
 ["Frederic Edwin Church - Twilight in the Wilderness.jpg","Twilight in the Wilderness","Frederic Edwin Church","1860","Oil on canvas","Cleveland Museum of Art","50% 45%","#3a2323"],
 ["Aivazovsky, Ivan - The Ninth Wave.jpg","The Ninth Wave","Ivan Aivazovsky","1850","Oil on canvas","State Russian Museum, Saint Petersburg","50% 50%","#243a35"]
].map(function(a){return{file:a[0],src:commons(a[0],3840),title:a[1],artist:a[2],year:a[3],medium:a[4],place:a[5],at:a[6],wall:a[7]}});

/* Sample music for Encore: public-domain works, with the paintings above as their covers. */
var TRACKS=[
 {title:"Clair de lune",by:"Claude Debussy",art:5,length:302,at:121,tint:"#16264a"},
 {title:"La mer",by:"Claude Debussy",art:7,length:544,at:338,tint:"#1c3444"},
 {title:"Gymnopédie No. 1",by:"Erik Satie",art:8,length:186,at:44,tint:"#1a3034"},
 {title:"The Lark Ascending",by:"Ralph Vaughan Williams",art:3,length:910,at:402,tint:"#173c42"}
];
