// Renders the redesigned overview, shell update and command palette data without a browser.
const fs = require("fs"), path = require("path");
const D = path.dirname(__filename), rd = f => fs.readFileSync(path.join(D, f), "utf8");
const stub = `
const mem = {}; const store = {get:(k,d)=> k in mem ? JSON.parse(mem[k]) : d, set(k,v){ mem[k] = JSON.stringify(v); }};
const fake = () => ({ addEventListener(){}, setAttribute(){}, removeAttribute(){}, querySelectorAll(){ return []; }, querySelector(){ return null; }, classList:{ add(){}, remove(){}, toggle(){} }, style:{}, dataset:{}, hidden:true, textContent:"", innerHTML:"", value:"", focus(){} });
const els = {}; const $ = s => (els[s] = els[s] || fake()); const $$ = () => [];
const document = {addEventListener(){}, activeElement:null, getElementById(){ return null; }, documentElement:{ setAttribute(){}, removeAttribute(){} }};
const location = {hash:"#overview"}; const window = {scrollTo(){}};
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const icon = id => '<svg><use href="#i-'+id+'"/></svg>'; const view = {querySelectorAll(){ return []; }}; const copyText = () => {};
const head = (t,d,c,m) => "<h1>"+t+"</h1><p>"+d+"</p>"+(m||"");
const headCompact = (t,c,m) => "<h1>"+t+"</h1><p>"+c+"</p>"+(m||"");
`;
const src = stub + [rd("partT.js"), rd("partD.js"), rd("partE1.js"), rd("partE2.js"), rd("partF1.js"), rd("_F2.js"), rd("partW1.js"), rd("_L.js"), rd("_F3_9.js"), rd("_G.js"), rd("_W9.js"), rd("partNav.js"), rd("partH4.js"), rd("partH2.js"), rd("partAbout.js"), rd("partMAd.js"), rd("partMA.js"), rd("partCV.js"), rd("partOV.js")].join("\n") + `
const out = [];
const bad = h => /undefined|NaN|\\[object/.test(h);
pm = blankPM(); renderOverview(); if(bad(view.innerHTML)) throw new Error("blank overview has bad values");
out.push("blank overview: " + (view.innerHTML.includes("before it launches") ? "intro hero" : "?") + ", " + view.innerHTML.length + " chars");
Object.keys(PRESETS).forEach(k => { pm = fromPreset(k); renderOverview(); if(bad(view.innerHTML)) throw new Error("bad overview for " + k); });
out.push("overview renders for all " + Object.keys(PRESETS).length + " examples");
store.set("ws:profile", {name:"Alex Rivera", role:"Head of T&S", org:"Acme"});
pm = fromPreset("marketplace"); pm.example = false; pm.name = "Resale chat"; saveToLib();
tt = {s:3, v:"marketplace", step:4, scores:{safety:70,trust:60,reg:65,team:55}, picks:[1,1,1,1], first:[1,0,1,1], retried:[], answered:false}; wsSaveTabletop();
mx = {platform:"market", stage:"2", reg:true}; wsSaveTool("metrics", mx, metricsTitle(mx));
vx = JSON.parse(JSON.stringify(DEFAULT_V)); wsSaveTool("vendors", vx, vendorsTitle(vx));
renderOverview(); if(bad(view.innerHTML)) throw new Error("bad overview with saved work");
out.push("overview with saved work: greeting " + (view.innerHTML.includes("Alex") ? "personalised" : "missing name") + ", rows " + (view.innerHTML.match(/class="ov-row"/g)||[]).length);
shellUpdate("overview"); out.push("sidebar recent: " + ((els["#sb-pins"].innerHTML.match(/sb-pin/g)||[]).length) + " items; profile: " + (els["#sb-me"].innerHTML.includes("Alex Rivera") ? "shown" : "missing"));
const items = cmdkItems(); const groups = [...new Set(items.map(x=>x.g))];
out.push("command palette: " + items.length + " items in groups " + groups.join(", "));
renderAbout(); if(bad(view.innerHTML)) throw new Error("bad about page");
if(!/About the content in this tool, not about your program/.test(view.innerHTML)) throw new Error("about page: stat tiles aren't captioned as the tool's own content");
out.push("about page: " + (view.innerHTML.match(/class="ab-sec/g)||[]).length + " sections, stats " + (view.innerHTML.match(/<b class="mono">\\d+/g)||[]).map(s=>s.replace(/\\D/g,"")).join("/") + ", captioned as the tool's content");
pm = fromPreset("dating"); const rep = renderReport(assess(pm)); if(!rep.includes("rep-title") || !rep.includes("rep-detail") || bad(rep)) throw new Error("report header patch missing");
out.push("report header: document title and detail section present");
// pre-mortem report: it opens on the title, the verdict and three actions; the counts, the answers and the tiles sit in Details
if(!rep.includes("pm-kpis-d")) throw new Error("the kpis dashboard is no longer behind a disclosure");
if(!rep.includes("launch blockers are done")) throw new Error("the Details summary doesn't say what the numbers count");
const dIdx = rep.indexOf('class="ev-details pm-details"');
if(!(rep.indexOf("rep-title") < rep.indexOf('class="card starthere"') && rep.indexOf('class="card starthere"') < dIdx)) throw new Error("the report should open on the title, then the verdict card, then Details");
["launch blockers are done", "achips", "Click any answer to change it", 'id="pm-tabs"', "pm-kpis-d", "Read the chapter"].forEach(x => { if(rep.indexOf(x) < dIdx) throw new Error(x + " should sit inside Details, below the verdict"); });
if(rep.includes(" (draft)") || rep.includes(" (example)</h2>")) throw new Error("the title carries a (draft) or (example) tag");
out.push("pre-mortem report: title, verdict and three actions on top; the counts, your answers, the plan tabs, the numbers and the chapter link inside Details");
// pre-mortem start screen: with something in progress it offers to pick it up, above the saved-work library
pm = Object.assign(fromPreset("marketplace"), {example:false, stage:"start"}); store.set("ws:items", {}); const start = startScreen(); if(bad(start)) throw new Error("start screen has bad values");
if(!/Pick up where you left off/.test(start) || start.indexOf("Pick up where you left off") > start.indexOf("No saved pre-mortems yet")) throw new Error("the work in progress should lead the saved-work library");
if(/Or explore an example|class="card hero/.test(start)) throw new Error("the old hero and example grid are gone from the start screen");
out.push("pre-mortem start: the work in progress leads the saved-work library; no second hero or example grid");
return out.join("\\n");`;
console.log(new Function(src)());
