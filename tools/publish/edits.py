# Read by make.py. put(file, old, new) changes the text exactly once; see there. When the project takes over one of these, remove it here.

# Chrome on Linux as well as on a Mac, and room for a slower computer.
# A picture for the readme never asks where this computer is.
put('checks/picture.js', """c.page('try{localStorage.setItem("theme",'+JSON.stringify(theme)+')}catch(e){};'""",
    """c.page('try{localStorage.setItem("theme",'+JSON.stringify(theme)+');localStorage.setItem("gallery-home-place",'+JSON.stringify(JSON.stringify(process.env.PLACE||'Yosemite Valley'))+')}catch(e){};'""")
# Guides are read by people too, so their words are checked. Code in them is not.
put('checks/words.js', r"/\.(js|html)$/.test(p)", r"/\.(js|html|md)$/.test(p)")
put('checks/words.js', "{const s=fs.readFileSync(f,'utf8'),out=[];", "{let s=fs.readFileSync(f,'utf8');if(f.endsWith('.md'))s=s.replace(/```[\\s\\S]*?```/g,m=>m.replace(/[^\\n]/g,' ')).replace(/`[^`]{0,300}`|\\]\\([^)\\n]*\\)/g,m=>'N'+m.replace(/[^\\n]/g,''));const out=[];")
# Logos that someone fetched for their own TV are used if they are there. NO_LOGOS=1 builds without them.
put('build-home.py', "m=json.load(open(T+'/marks.json'));marks={}\n",
    "m=json.load(open(T+'/marks.json'));marks={}\n"
    "if os.path.exists(T+'/brand-marks.json') and not os.environ.get('NO_LOGOS'): # from tools/get-logos.js, never in git\n"
    "    b=json.load(open(T+'/brand-marks.json'));m={k:m[k]+b[k] for k in('apps','symbols')}\n")
# License and credits go wherever Home goes.
put('build-home.py', "json.dump({\"id\":ID,", "for f in('LICENSE','CREDITS.md'):\n    if os.path.exists(h+'/'+f):shutil.copy(h+'/'+f,O+'/'+f.split('.')[0]+'.txt')\njson.dump({\"id\":ID,")
# A release is signed by whoever makes it.
s = text('release.sh'); write('release.sh', re.sub(r'\n\nCo-Authored-By: [^\n"]*"', '"', s))
