/* =========================================================
   ABUSE PRE-MORTEM: REPORT
   ========================================================= */
const OWNER_TIPS = {product:"Product: user-facing design, defaults and flows, usually led by the product manager.", eng:"Engineering: detection systems, integrations and infrastructure.", ops:"T&S Ops: review queues, escalations and day-to-day enforcement.", policy:"Policy: the written rules and how edge cases are decided.", legal:"Legal & Compliance: regulatory duties, mandatory reporting and law-enforcement requests."};
const EFFORT_TIPS = {S:"Days of work: often configuration, copy or a policy update.", M:"A few weeks: new tooling, a vendor setup, or a process with training.", L:"A quarter or more: vendor integrations, machine-learning systems or new teams."};
const htag = (cls, label, t) => `<span class="tag hastip ${cls}" tabindex="0" data-tip="${esc(t)}">${label}</span>`;
const ownerTag = o => htag("", OWNERS[o], OWNER_TIPS[o]);
const effortTag = e => htag("", EFFORT[e], EFFORT_TIPS[e]);
const LEGAL_TIP = "Likely required by law where you operate, based on your answers. The Legal obligations tab names the law.";
const MAYLEGAL_TIP = "Could be legally required depending on details such as user thresholds, licensing or how your service is classified.";
const catIcon = k => `<svg class="ci" aria-hidden="true"><use href="#c-${k}"/></svg>`;
const GLOSS = {
  "csam":"Child sexual abuse material: any sexual imagery of a minor. Illegal everywhere, and many countries require providers to report it.",
  "ncmec":"The US National Center for Missing & Exploited Children. US providers must report CSAM to its CyberTipline.",
  "kyc":"Know your customer: verifying someone's identity, usually with ID documents, before providing financial services.",
  "aml":"Anti-money laundering: controls and reporting that stop criminal money moving through your service.",
  "sextortion":"Blackmail using intimate images, often after tricking the victim into sending them. Teenagers are frequent targets.",
  "grooming":"When an adult builds a child's trust in order to sexually abuse or exploit them.",
  "doxxing":"Publishing someone's private details, such as a home address, to target or intimidate them.",
  "hash-match":"Comparing a file's digital fingerprint with lists of known illegal images, without anyone having to view it.",
  "age assurance":"Checking or estimating a user's age, from self-declaration up to ID checks or facial age estimation.",
  "money-mule":"Someone who receives and passes on stolen money, often recruited with offers of easy money.",
  "money mules":"People who receive and pass on stolen money, often recruited with offers of easy money.",
  "chargebacks":"Card payments reversed by the bank after fraud or a dispute. You lose the money plus a fee.",
  "chargeback":"A card payment reversed by the bank after fraud or a dispute. You lose the money plus a fee.",
  "red-team":"Attacking your own system the way an adversary would, to find weaknesses before others do.",
  "c2pa":"An open standard for attaching tamper-evident information about where media came from and how it was edited.",
  "statement of reasons":"The explanation EU law requires you to give a user when you restrict their content or account.",
  "trusted flaggers":"Organizations officially recognized in the EU whose reports of illegal content must be handled with priority.",
  "3-d secure":"An extra check at card checkout, such as approval in a banking app, that shifts fraud liability away from you.",
  "gifct":"The Global Internet Forum to Counter Terrorism, which runs a shared database of fingerprints of terrorist content.",
  "photodna":"Microsoft's widely used tool for fingerprinting images to detect known CSAM.",
  "stopncii":"A free service that lets adults fingerprint their intimate images so platforms can block them without seeing them.",
  "credential-stuffing":"Trying large lists of leaked passwords against your login page to break into accounts.",
  "ofac":"The US Treasury office that maintains the main US sanctions lists."
};
const GLOSS_RE = new RegExp("\\b(" + Object.keys(GLOSS).sort((a,b)=>b.length-a.length).join("|") + ")\\b", "gi");
function gloss(text){
  const seen = new Set();
  return esc(text).replace(GLOSS_RE, m => { const k = m.toLowerCase(); if(seen.has(k)) return m; seen.add(k);
    return `<span class="gl" tabindex="0" data-tip="${esc(GLOSS[k])}">${m}</span>`; });
}
const optLabel = k => { const Q = QS.find(q=>q.k===k); return ((Q&&Q.opts||[]).find(o=>o.k===pm[k])||{}).n || "Not answered"; };
function answerChips(){
  const items = [
    ["type","Product",labelOf(PLATFORMS,pm.type)||"Not answered"],
    ["features","Capabilities",pm.features.length+" selected"],
    ["youth","Under-18s",optLabel("youth")],
    ["aud","Groups",pm.aud.length?pm.aud.map(k=>QS[3].opts.find(o=>o.k===k).n).join(", "):pm.answered.aud?"None":"Not answered"],
    ["adult","Sexual content",optLabel("adult")],
    ["contact","Strangers can make contact",optLabel("contact")],
    ["identity","To sign up",optLabel("identity")],
    ["money","Money",pm.money.length?pm.money.map(k=>QS[7].opts.find(o=>o.k===k).n).join(", "):pm.answered.money?"None":"Not answered"],
    ["regions","Where",pm.regions.map(k=>labelOf(REGIONS,k)).join(", ")||"Not answered"],
    ["scale","Size",optLabel("scale")],
    ["team","Safety team",optLabel("team")]
  ].filter(x=>visibleQs().some(q=>q.k===x[0]));
  return `<div class="achips">${items.map(([k,l,v])=>`<button type="button" class="achip" data-goq="${k}" title="Change this answer"><span>${l}</span><b>${esc(v)}</b></button>`).join("")}</div>`;
}
// The three open actions that cover the most serious risks. The first come from the harms typical of this kind of
// product (a marketplace: fraud, scams, prohibited goods), then the actions every platform needs. Within each group the
// order is the usual one: priority, then reach.
function pmTodo(r){
  const sgOwnTop = s => sgOwn(s, pm.type) && s.rank >= 2;
  const todo = r.safeguards.filter(s=>!pm.done[s.id]).sort((a,b)=>(sgOwnTop(b)?1:0)-(sgOwnTop(a)?1:0) || b.rank-a.rank || b.critCovers-a.critCovers || b.covers.length-a.covers.length).slice(0,3);
  return {todo, ownTyp:PLATFORMS.find(x=>x.k===pm.type), ownTop:todo.some(sgOwnTop)};
}
// The top of the report: one verdict sentence with the grade, the three actions as rows, one link to all of them
function startHere(r){
  const catScore = {}; r.risks.forEach(x=>catScore[x.cat]=(catScore[x.cat]||0)+x.score);
  const topCats = Object.keys(catScore).sort((a,b)=>catScore[b]-catScore[a]).slice(0,2).map(k=>CATS[k].toLowerCase());
  const {todo} = pmTodo(r), pending = !!r.youthPending;
  const verdict = pending
    ? `<strong>Answer the under-18 question to rate child-safety risks.</strong>${r.pendingChild ? ` ${r.pendingChild} child-safety risk${r.pendingChild===1?" waits":"s wait"} for it, and so does the grade.` : ""}`
    : r.posture[0]==="Low"
    ? `<strong>Low risk exposure.</strong> The most useful things to do first are below.`
    : `<strong>${r.posture[0]} risk exposure</strong>: ${r.counts.crit} critical and ${r.counts.high} high risks, mostly in ${topCats.join(" and ")}.${r.rposture[0] !== r.posture[0] ? ` With your safeguards, ${r.rposture[0].toLowerCase()}.` : ""}`;
  const bandPct = pending ? undefined : PM_BAND_PCT[r.posture[0]];
  // Two lines per action at most: the action, then owner · effort · legal requirement. What each one protects
  // against is listed in the full plan, in Details.
  const items = todo.map(s=>({tHTML:gloss(s.t), meta:[OWNERS[s.o], EFFORT[s.e], s.legal==="applies" ? "Legal requirement" : ""].filter(Boolean).join(" · ")}));
  return `<div class="card starthere">
    <div class="card-b" style="display:grid;gap:16px">
      <div class="verdict-row" aria-live="polite">${pending ? "" : bandPct !== undefined ? gradeBadge(bandPct, `Derived from the exposure band: Low→92, Moderate→76, High→50, Severe→20, not a literal percentage`) : ""}<p class="lead">${verdict}</p>${pending ? `<button type="button" class="btn sm primary" data-goq="youth">Answer it</button>` : ""}</div>
      ${todo.length ? `<div>${verdictActionsHTML(items, {n:r.safeguards.length, attrs:'data-act="fullplan"'})}</div>`
        : `<div><p class="note">Every priority action is ticked off.</p><button type="button" class="pm-burnlink vact-all" data-act="fullplan">See all ${r.safeguards.length} actions ${icon("arrow")}</button></div>`}
    </div></div>`;
}
// The numbers behind the verdict, said once, at the top of Details: what was counted, the benchmark, how the first
// actions were ordered, and where the launch plan gets you
function pmSummaryHTML(r){
  const {ownTyp, ownTop} = pmTodo(r), pending = !!r.youthPending;
  const blockers = r.safeguards.filter(s=>s.rank===3), bDone = blockers.filter(s=>pm.done[s.id]).length;
  const applies = r.obligations.filter(o=>o.status==="applies").length;
  const bench = !pm.example && !pending ? pmBench(pm) : null;
  const counted = `You've logged <strong>${r.risks.length} risk${r.risks.length===1?"":"s"}</strong>, each scored severity × likelihood. ${bDone} of ${blockers.length} launch blockers are done, and ${applies} of ${r.obligations.length} legal duties apply across ${pm.regions.length} jurisdiction${pm.regions.length===1?"":"s"} you named.`;
  return `<div class="card pm-sum"><div class="card-b" style="display:grid;gap:8px">
    <p class="note">${counted}</p>
    ${bench ? `<p class="bench-line">Typical for ${/^[aeiou]/i.test(bench.label) ? "an" : "a"} ${esc(bench.label)} like the built-in example: ${bench.band} risk exposure</p>` : ""}
    ${ownTyp && ownTop ? `<p class="note">The first actions are ordered by the harms most common for ${esc(ownTyp.n.toLowerCase())}, ahead of the actions every platform needs.</p>` : ""}
    <p class="note">Tick items off in the launch plan as you go. Progress is saved in this browser.${r.risks.length>r.risks.filter(x=>x.band==="crit"||x.band==="high").length?" The risk register shows critical and high risks first; medium and low ones are one click away.":""}</p>
    ${r.safeguards.length?`<button type="button" class="pm-burnlink" data-act="burn">See how far your launch plan gets you ${icon("arrow")}</button>`:""}
  </div></div>`;
}
/* ---------- what changed since the assessment was last saved ---------- */
const BAND_ORDER = {low:0, med:1, high:2, crit:3};
function pmSnap(p){ const r = assess(p), bl = r.safeguards.filter(s => s.rank === 3);
  return {t:p.updated || Date.now(), risks:Object.fromEntries(r.risks.map(x => [x.id, x.band])), bl:bl.length, blDone:bl.filter(s => p.done && p.done[s.id]).length}; }
function pmChanges(r){
  const b = pm.base; if(!b || pm.example) return null;
  const now = Object.fromEntries(r.risks.map(x => [x.id, x.band])), name = id => (r.risks.find(x => x.id === id) || HARMS.find(h => h.id === id) || {n:id}).n;
  const added = Object.keys(now).filter(id => !(id in b.risks)), gone = Object.keys(b.risks).filter(id => !(id in now));
  const up = Object.keys(now).filter(id => id in b.risks && BAND_ORDER[now[id]] > BAND_ORDER[b.risks[id]]), down = Object.keys(now).filter(id => id in b.risks && BAND_ORDER[now[id]] < BAND_ORDER[b.risks[id]]);
  const bl = r.safeguards.filter(s => s.rank === 3), blDone = bl.filter(s => pm.done[s.id]).length;
  if(!added.length && !gone.length && !up.length && !down.length && blDone === b.blDone && bl.length === b.bl) return null;
  const lines = [];
  if(added.length) lines.push(`<b>${added.length} new risk${added.length === 1 ? "" : "s"}:</b> ${added.slice(0, 3).map(id => esc(name(id))).join(", ")}${added.length > 3 ? " and more" : ""}`);
  up.slice(0, 3).forEach(id => lines.push(`<b>${esc(name(id))}</b> rose from ${BANDS[b.risks[id]][0].toLowerCase()} to ${BANDS[now[id]][0].toLowerCase()}`));
  down.slice(0, 2).forEach(id => lines.push(`<b>${esc(name(id))}</b> fell from ${BANDS[b.risks[id]][0].toLowerCase()} to ${BANDS[now[id]][0].toLowerCase()}`));
  if(gone.length) lines.push(`${gone.length} risk${gone.length === 1 ? " no longer applies" : "s no longer apply"}: ${gone.slice(0, 3).map(id => esc(name(id))).join(", ")}`);
  if(blDone !== b.blDone || bl.length !== b.bl) lines.push(`Launch blockers: <b>${blDone} of ${bl.length} done</b>, from ${b.blDone} of ${b.bl}`);
  return lines;
}
function renderReport(r){
  if(!r.risks.length) return `<div class="card"><div class="empty">${emptyMark("inbox")}<strong style="color:var(--ink)">Nothing to assess yet</strong><span>Tell us what people can do in your product to see its risks.</span><button type="button" class="btn primary" data-goq="features">Choose capabilities</button></div></div>`;
  const blockers = r.safeguards.filter(s=>s.rank===3), bDone = blockers.filter(s=>pm.done[s.id]).length;
  const allDone = r.safeguards.filter(s=>pm.done[s.id]).length;
  const applies = r.obligations.filter(o=>o.status==="applies").length;
  const total = r.risks.length;
  // matrix
  const resView = pm.mview === "res", likOf = x => resView ? x.rlik : x.lik;
  const cellCount = {}; r.risks.forEach(x=>{ const k=x.sev+"-"+likOf(x); cellCount[k]=(cellCount[k]||0)+1; });
  let matrix = "";
  for(let s=4;s>=1;s--){
    matrix += `<div class="ylab">${SEVL[s]}</div>`;
    for(let l=1;l<=4;l++){ const k=s+"-"+l, n=cellCount[k]||0, b=bandOf(s*l);
      matrix += `<button type="button" class="mcell b-${b} ${n?"":"zero"} ${pm.filter.cell===k?"sel":""}" data-cell="${k}" aria-label="${SEVL[s]} severity, ${LIKL[l]} likelihood: ${n} risks">${n||"·"}</button>`; }
  }
  matrix += `<div></div>${[1,2,3,4].map(l=>`<div class="xlab">${LIKL[l]}</div>`).join("")}`;
  // categories
  const cats = Object.keys(CATS).map(k=>({k, rs:r.risks.filter(x=>x.cat===k)})).filter(x=>x.rs.length).sort((a,b)=>b.rs.reduce((s,x)=>s+x.score,0)-a.rs.reduce((s,x)=>s+x.score,0));
  const maxC = Math.max(...cats.map(x=>x.rs.length));
  const catbars = cats.map(x=>`<button type="button" class="catrow ${pm.filter.cat===x.k?"sel":""}" data-cat="${x.k}"><span class="catl">${catIcon(x.k)}${CATS[x.k]}</span><span class="stack" style="width:${x.rs.length/maxC*100}%">${["crit","high","med","low"].map(b=>{const n=x.rs.filter(y=>y.band===b).length; return n?`<i style="flex:${n};background:var(--${b==="low"?"line-strong":b})"></i>`:"";}).join("")}</span><span class="mono">${x.rs.length}</span></button>`).join("");

  const tabs = [["plan","Launch plan",r.safeguards.length],["register","Risk register",total],["obligations","Legal obligations",r.obligations.length],["decisions","Decisions to make",r.decisions.length]];
  const body = pm.tab==="register" ? tabRegister(r) : pm.tab==="obligations" ? tabObligations(r) : pm.tab==="decisions" ? tabDecisions(r) : tabPlan(r);
  return `
    ${pm.shared ? shareBannerHTML('data-act="unshare"') : ""}
    ${pm.example?`<div class="banner"><span>You're looking at an example with pre-filled answers.</span><span class="row" style="gap:8px"><button type="button" class="btn sm" data-act="save">Save a copy</button><button type="button" class="btn sm primary" data-act="new">Assess your own product</button></span></div>`:""}
    <div class="rephead"><h2 class="rep-title">${esc(pmTitle())}</h2>${(() => { const open = visibleQs().filter(q=>q.kind!=="name" && q.kind!=="features" && !pm.answered[q.k] && !qHasValue(q));
      return open.length ? `<p class="note rep-open">${open.length} question${open.length===1?" is":"s are"} still unanswered. <button type="button" class="ov-link" data-goq="${open[0].k}">Answer ${open.length===1?"it":"them"}</button></p>` : ""; })()}</div>
    ${startHere(r)}
    <details class="ev-details pm-details" style="margin-top:20px"${typeof detailsOpenAttr === "function" ? detailsOpenAttr() : ""}><summary>Details <span class="note">Your answers, the full plan, the risk matrix and burn-down</span></summary>
    <div class="card pm-answers"><div class="card-b" style="display:grid;gap:10px">
      <div class="row" style="justify-content:space-between"><div><h3 style="margin:0">Your answers</h3><span class="note">${pm.id?`<span class="mono">${esc(pm.id)}</span> · `:""}${pm.created?`Created ${fmtDate(pm.created)} · Updated ${fmtDate(pm.updated)}`:(pm.example?"Example":"Not saved yet")}</span></div><span class="note">Click any answer to change it</span></div>
      ${answerChips()}
    </div></div>
    ${pmSummaryHTML(r)}
    ${(() => { const ch = pmChanges(r); return ch ? `<div class="card pm-changes"><span class="eyebrow">What changed since you saved it on ${fmtDate(pm.base.t)}</span><ul>${ch.map(x => `<li>${x}</li>`).join("")}</ul></div>` : ""; })()}
    <div class="card" style="margin-top:16px;scroll-margin-top:16px" id="pm-tabs">
      <div class="card-h"><div class="segs" role="group" aria-label="Report sections">${tabs.map(([k,n,c])=>`<button type="button" data-tab="${k}" aria-pressed="${pm.tab===k}">${n} <span class="mono" style="opacity:.6">${c}</span></button>`).join("")}</div></div>
      <div class="card-b">${body}</div>
    </div>
    <div class="section-title rep-detail"><h2>The detail</h2><span class="note">Top-right of the matrix is most urgent</span></div>
    <details class="card pm-kpis-d"><summary>See the numbers<span class="note">Overall exposure, risk count, launch blockers and legal obligations</span></summary>
    <div class="kpis">
      <div class="card kpi"><span class="eyebrow">Overall exposure ${tip("Severe: four or more critical risks. High: at least one critical, or five or more high. Moderate: at least one high. Low: everything else.")}</span><span class="v" style="color:${r.posture[1]?`var(--${r.posture[1]})`:"inherit"}">${r.posture[0]}</span><span class="s">${r.counts.crit} critical and ${r.counts.high} high-rated risks</span><span class="s pm-resid">After safeguards: <b style="color:${r.rposture[1]?`var(--${r.rposture[1]})`:"inherit"}">${r.rposture[0]}</b>${allDone ? ` · ${r.rcounts.crit} critical` : " · tick safeguards to lower it"}</span></div>
      <div class="card kpi"><span class="eyebrow">Risks identified ${tip("Each risk is scored severity (1–4) × likelihood (1–4). 12 or more is critical, 8–11 high, 4–7 medium and below 4 low.")}</span><span class="v">${total}</span>
        <div class="sevstrip">${["crit","high","med","low"].map(b=>`<i style="width:${r.counts[b]/total*100}%;background:var(--${b==="low"?"line-strong":b})"></i>`).join("")}</div>
        <span class="s">${r.counts.crit} critical · ${r.counts.high} high · ${r.counts.med} medium · ${r.counts.low} low</span></div>
      <div class="card kpi"><span class="eyebrow">Launch blockers done ${tip("The core controls for critical risks, plus anything the law likely requires where you operate. Don't ship without these.","tip-r")}</span><span class="v">${bDone}<small> / ${blockers.length}</small></span><div class="bar"><i style="width:${blockers.length?bDone/blockers.length*100:0}%;background:${blockers.length&&bDone===blockers.length?"var(--good)":"var(--crit)"}"></i></div><span class="s">${allDone} of ${r.safeguards.length} safeguards in place overall</span></div>
      <div class="card kpi"><span class="eyebrow">Legal obligations ${tip("Laws matched to your answers and jurisdictions. A starting map for your legal team, not legal advice.","tip-r")}</span><span class="v">${applies}<small> apply</small></span><span class="s">${r.obligations.length-applies} more may apply across ${pm.regions.length} jurisdiction${pm.regions.length===1?"":"s"}</span></div>
    </div></details>
    <div class="viz">
      <div class="card"><div class="card-h"><h3>Risk matrix ${tip("Severity is how bad the harm is if it happens. Likelihood is how probable it is on your product, given your answers. The top right is most urgent. After safeguards counts the safeguards you've ticked in the launch plan.")}</h3>
          <div class="segs" role="group" aria-label="Which ratings to show"><button type="button" data-mview="inh" aria-pressed="${!resView}">Before safeguards</button><button type="button" data-mview="res" aria-pressed="${resView}">After safeguards</button></div></div>
        <div class="card-b"><div class="axis" style="margin-bottom:6px">Severity ↓ · Likelihood →</div><div class="matrix">${matrix}</div>
          <p class="note pm-mcap">${!resView ? "Click a cell to filter the register." : !allDone ? "Nothing is ticked yet, so these match the ratings before safeguards. Tick off the launch plan to watch risks move down." : r.counts.crit > r.rcounts.crit ? `With ${allDone} safeguard${allDone === 1 ? "" : "s"} in place, ${r.counts.crit - r.rcounts.crit} of ${r.counts.crit} critical risk${r.counts.crit === 1 ? "" : "s"} ${r.counts.crit - r.rcounts.crit === 1 ? "is" : "are"} no longer critical. Safeguards lower likelihood, not severity.` : "Safeguards lower likelihood, not severity, so the most severe harms stay high even when they're rarer."}</p></div></div>
      <div class="card"><div class="card-h"><h3>Risks by harm area ${tip("Sorted by total risk score. Click an area to see its risks.")}</h3>
        <div class="legend">${["crit","high","med","low"].map(b=>`<span><i style="background:var(--${b==="low"?"line-strong":b})"></i>${BANDS[b][0]}</span>`).join("")}</div></div>
        <div class="card-b catbars">${catbars}</div></div>
    </div>
    ${pmBurnHTML(r)}
    ${chapterLinkHTML("premortem")}
    </details>
    ${pmNextStepsHTML(r)}`;
}
// The starter files, the cards that put the assessment to work and the assessment's next step, folded under Details
// in their own disclosure, so the report ends at Details and the work after it is one click away
function pmNextStepsHTML(r){
  const jn = pm.example || typeof journeyNextHTML !== "function" ? "" : journeyNextHTML("premortem");
  const inner = (typeof rxBuildHTML === "function" ? rxBuildHTML(r) : "") + (typeof loopCardHTML === "function" ? loopCardHTML(r) : "") + jn;
  if(!inner.trim()) return "";
  return `<details class="ev-details ev-next pm-next"${typeof detailsOpenAttr === "function" ? detailsOpenAttr("next") : ""}><summary>Next steps <span class="note">${jn ? "Starter files, drills, metrics and your next assessment step" : "Starter files, drills and metrics for these risks"}</span></summary>${inner}</details>`;
}
/* ---------- Risk burn-down: risk before safeguards, what's left now, and the path through the launch plan ---------- */
// Total risk if the given safeguards were in place, by the same rule as assess()
function pmResidualTotal(risks, has){
  return risks.reduce((a, x) => { const n = x.sgs.filter(id => has(id)).length, cut = x.sgs.length ? Math.min(x.lik - 1, Math.floor(2 * n / x.sgs.length + 1e-9)) : 0; return a + x.sev * (x.lik - cut); }, 0);
}
function pmBurnHTML(r){
  if(!r.risks.length || !r.safeguards.length || !r.total) return "";
  const order = r.safeguards.slice().sort((a, b) => b.rank - a.rank || b.critCovers - a.critCovers || b.covers.length - a.covers.length);
  const on = new Set(), pts = [r.total];
  order.forEach(s => { on.add(s.id); pts.push(pmResidualTotal(r.risks, id => on.has(id))); });
  const N = order.length, done = r.safeguards.filter(s => pm.done[s.id]).length, pct = v => Math.round((r.total - v) / r.total * 100);
  const bl = order.filter(s => s.rank === 3).length, floor = pts[N];
  const W = 560, H = 200, L = 40, R = 14, T = 16, B = 34, f = v => v.toFixed(1);
  const X = i => L + i * (W - L - R) / N, Y = v => T + (1 - v / r.total) * (H - T - B);
  const line = pts.map((v, i) => `${i ? "L" : "M"}${f(X(i))},${f(Y(v))}`).join("");
  const grid = [0, .5, 1].map(q => `<line class="bd-grid" x1="${L}" x2="${W - R}" y1="${f(Y(r.total * q))}" y2="${f(Y(r.total * q))}"/><text class="bd-ax" x="${L - 6}" y="${f(Y(r.total * q) + 4)}" text-anchor="end">${Math.round(r.total * q)}</text>`).join("");
  const blMark = bl && bl < N ? `<line class="bd-bl" x1="${f(X(bl))}" x2="${f(X(bl))}" y1="${T}" y2="${H - B}"/><text class="bd-bll" x="${f(X(bl) + 6)}" y="${T + 10}">Launch blockers done: −${pct(pts[bl])}%</text>` : "";
  const hits = pts.map((v, i) => `<circle class="bd-hit" cx="${f(X(i))}" cy="${f(Y(v))}" r="7"><title>${esc(i ? `After ${i} safeguard${i === 1 ? "" : "s"} (latest: ${order[i - 1].t.split(",")[0].slice(0, 80)})` : "Before any safeguards")}: risk ${v}, down ${pct(v)}%</title></circle>`).join("");
  const right = done > N * .65, you = `<circle class="bd-you" cx="${f(X(done))}" cy="${f(Y(r.rtotal))}" r="6"/><text class="bd-youl" x="${f(X(done) + (right ? -11 : 11))}" y="${f(Y(r.rtotal) + (Y(r.rtotal) < T + 24 ? 18 : -10))}" text-anchor="${right ? "end" : "start"}">You are here: ${r.rtotal}</text>`;
  const strip = c => `<div class="sevstrip">${["crit","high","med","low"].map(b => `<i style="width:${c[b] / r.risks.length * 100}%;background:var(--${b === "low" ? "line-strong" : b})"></i>`).join("")}</div>`;
  return `<div class="card pm-burn" id="pm-burn" style="scroll-margin-top:16px">
    <div class="pm-bl"><h3>Risk burn-down ${tip("Total risk adds up every risk's severity × likelihood. Each safeguard you tick lowers the likelihood of the risks it covers: one step once half of a risk's safeguards are done, two steps when all are. Severity never changes.")}</h3>
      <div class="pm-bnums"><b class="mono">${r.rtotal}</b>${r.rtotal < r.total ? `<s class="mono">${r.total}</s><span class="pill good">−${pct(r.rtotal)}%</span>` : `<span class="note">total risk, before any safeguards</span>`}</div>
      <p class="note">${r.total} of ${r.risks.length * 16} possible (${r.risks.length} risk${r.risks.length === 1 ? "" : "s"}, each scored severity × likelihood out of 16).</p>
      <p class="note">${done ? `The ${done} safeguard${done === 1 ? "" : "s"} you've ticked cut total risk by ${pct(r.rtotal)}%.` : "Nothing is ticked yet."}${bl ? ` The ${bl} launch blocker${bl === 1 ? "" : "s"} alone would cut it by ${pct(pts[bl])}%.` : ""}</p>
      <div class="pm-bbars"><div class="pm-bbar"><span>Before</span>${strip(r.counts)}</div><div class="pm-bbar"><span>Now</span>${strip(r.rcounts)}</div></div>
      <p class="note">With all ${N} safeguards in place, ${floor} of ${r.total} remains. Safeguards make severe harms rarer, not impossible, so detection and response still matter.</p></div>
    <figure class="pm-bchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Risk burn-down. Total risk is ${r.total} before safeguards and ${r.rtotal} now, with ${done} of ${N} safeguards done. The ${bl} launch blockers bring it to ${pts[bl]}; all ${N} safeguards bring it to ${floor}.`)}">
      ${grid}<path class="bd-area" d="${line}L${f(X(N))},${f(Y(0))}L${f(X(0))},${f(Y(0))}Z"/><path class="bd-line" d="${line}"/>${blMark}${hits}${you}
      <text class="bd-ax" x="${L}" y="${H - 10}">0</text><text class="bd-ax" x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle">Safeguards done, in the launch plan's order</text><text class="bd-ax" x="${W - R}" y="${H - 10}" text-anchor="end">${N}</text></svg>
      <figcaption class="note">The line is the path through your launch plan, most urgent first. The dot is where you are now.</figcaption></figure>
  </div>`;
}
function sgItem(s){
  return `<label class="citem ${pm.done[s.id]?"done":""}">
    <input type="checkbox" data-sg="${s.id}" ${pm.done[s.id]?"checked":""}>
    <span><span class="t">${gloss(s.t)}</span>
      <span class="meta">${ownerTag(s.o)}${effortTag(s.e)}${s.legal==="applies"?`${htag("legal","Legal requirement",LEGAL_TIP)}`:s.legal==="may"?`${htag("maylegal","May be legally required",MAYLEGAL_TIP)}`:""}</span>
      ${s.covers.length?`<span class="covers" style="display:block">Covers: ${s.covers.map(esc).join(" · ")}</span>`:""}
      ${s.lite&&pmSmall()?`<span class="lite" style="display:block">Start small: ${esc(s.lite)}</span>`:""}
    </span></label>`;
}
const pmSmall = () => pm.scale==="prelaunch"||pm.scale==="small"||pm.team==="none"||pm.team==="parttime";
const isOpen = (key, dflt) => (pm.open && key in pm.open) ? pm.open[key] : dflt;
const bandCounts = list => ["crit","high","med","low"].map(b=>[b, list.filter(x=>x.band===b).length]).filter(x=>x[1]);
const miniPills = list => bandCounts(list).map(([b,n])=>`<span class="pill ${BANDS[b][1]}">${n} ${BANDS[b][0].toLowerCase()}</span>`).join("");
function tabPlan(r){
  const byOwner = pm.group==="owner";
  const order = (a,b) => (pm.done[a.id]?1:0)-(pm.done[b.id]?1:0) || b.rank-a.rank || (sgOwn(b, pm.type)?1:0)-(sgOwn(a, pm.type)?1:0) || b.critCovers-a.critCovers || b.covers.length-a.covers.length;
  const groups = byOwner
    ? Object.keys(OWNERS).map(o=>{ const items = r.safeguards.filter(s=>s.o===o).sort(order); return {key:"own-"+o, title:`<b>${OWNERS[o]}</b>`, sub:`${items.filter(s=>s.rank===3).length} launch blockers`, items, dflt:items.some(s=>s.rank===3)}; })
    : TIERS.map(t=>{ const items = r.safeguards.filter(s=>s.rank===t.r).sort(order); return {key:"tier-"+t.r, title:pill(["low","med","high","crit"][t.r], t.n), sub:t.h, items, dflt:t.r>=2}; });
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
      <div class="row" style="gap:8px"><div class="segs" role="group" aria-label="Group by"><button type="button" data-group="tier" aria-pressed="${!byOwner}">By priority</button><button type="button" data-group="owner" aria-pressed="${byOwner}">By owner</button></div>
        <button type="button" class="btn sm" data-act="tasks"><svg><use href="#i-send"/></svg>Send to tracker</button></div>
      <span class="note">Priority comes from the most serious risk each action covers. Legal requirements are always launch blockers.</span></div>` +
    groups.filter(g=>g.items.length).map(g=>{ const d = g.items.filter(s=>pm.done[s.id]).length;
      return `<details class="area" data-open="${g.key}" ${isOpen(g.key, g.dflt)?"open":""}>
        <summary><span class="area-t">${g.title}<span class="note">${g.sub}</span></span>
          <span class="area-prog"><span class="mono">${d}/${g.items.length}</span><span class="bar"><i style="width:${d/g.items.length*100}%;background:var(--good)"></i></span></span></summary>
        <div class="area-body">${g.items.map(sgItem).join("")}</div></details>`; }).join("");
}
function tabRegister(r){
  const mode = pm.rview || "priority";
  const qs = (pm.search||"").trim().toLowerCase();
  let rs = r.risks;
  if(pm.filter.cell){ const [s,l]=pm.filter.cell.split("-").map(Number); rs = rs.filter(x=>x.sev===s&&(pm.mview==="res"?x.rlik:x.lik)===l); }
  if(pm.filter.cat) rs = rs.filter(x=>x.cat===pm.filter.cat);
  if(qs) rs = rs.filter(x=>(x.n+" "+x.d+" "+CATS[x.cat]).toLowerCase().includes(qs));
  const explicit = !!(pm.filter.cell||pm.filter.cat||qs);
  const priority = mode==="priority" && !explicit;
  const shown = priority ? rs.filter(x=>x.band==="crit"||x.band==="high") : rs;
  const hidden = rs.length - shown.length;
  const pri = r.risks.filter(x=>x.band==="crit"||x.band==="high").length;
  const areas = Object.keys(CATS).map(k=>({k, rs:shown.filter(x=>x.cat===k)})).filter(a=>a.rs.length)
    .sort((a,b)=>Math.max(...b.rs.map(x=>x.score))-Math.max(...a.rs.map(x=>x.score)) || b.rs.length-a.rs.length);
  const row = x => { const done = x.sgs.filter(id=>pm.done[id]).length; return `<details class="riskd" data-open="risk-${x.id}" ${isOpen("risk-"+x.id,false)?"open":""}>
      <summary>${pill(x.band)}<span class="n">${esc(x.n)}${x.rband !== x.band ? `<span class="pm-rnow" title="After the safeguards you've ticked">now ${esc(BANDS[x.rband][0].toLowerCase())}</span>` : ""}</span><span class="sl">${SEVL[x.sev]} × ${LIKL[x.lik]} · <span class="mono">${done}/${x.sgs.length}</span> safeguards</span></summary>
      <div class="riskbody">
        <p>${gloss(x.d)}</p>
        <div><div class="eyebrow" style="margin-bottom:6px">Why it's rated this way</div>
          <ul class="why">${x.ups.map(u=>`<li><span class="w up">SEV↑</span><span>${esc(u[1])}</span></li>`).join("")}${x.drivers.map(u=>`<li><span class="w up">+${u[1]}</span><span>${esc(u[2])}</span></li>`).join("")}${x.reducers.map(u=>`<li><span class="w dn">−${u[1]}</span><span>${esc(u[2])}</span></li>`).join("")}${x.cut?`<li><span class="w dn">−${x.cut}</span><span>${x.sgDone} of ${x.sgs.length} safeguards in place lower the likelihood to ${LIKL[x.rlik].toLowerCase()}, so it's now rated ${BANDS[x.rband][0].toLowerCase()}</span></li>`:""}${!x.ups.length&&!x.drivers.length&&!x.reducers.length?`<li><span class="w">·</span><span>Baseline rating for any product with these capabilities</span></li>`:""}</ul></div>
        <div><div class="eyebrow" style="margin-bottom:6px">Safeguards</div>
          <ul class="sglist">${x.sgs.map(id=>`<li><span class="${pm.done[id]?"ok":"no"}">${pm.done[id]?"✓":"○"}</span><span>${gloss(SG[id].t)} ${ownerTag(SG[id].o)}</span></li>`).join("")}</ul></div>
      </div></details>`; };
  return `<div class="filters">
      <div class="segs" role="group" aria-label="Which risks"><button type="button" data-rview="priority" aria-pressed="${mode==="priority"}">Critical and high <span class="mono" style="opacity:.6">${pri}</span></button><button type="button" data-rview="all" aria-pressed="${mode==="all"}">All <span class="mono" style="opacity:.6">${r.risks.length}</span></button></div>
      <input class="input search" id="rg-search" type="search" placeholder="Search risks" value="${esc(pm.search||"")}" aria-label="Search risks">
      ${pm.filter.cat?`<span class="pill accent">${CATS[pm.filter.cat]}</span>`:""}${pm.filter.cell?`<span class="pill accent">${SEVL[+pm.filter.cell[0]]} severity · ${LIKL[+pm.filter.cell[2]]}${pm.mview==="res"?" after safeguards":""}</span>`:""}
      ${explicit?`<button type="button" class="btn sm" data-act="clearfilter">Clear</button>`:""}</div>` +
    (areas.length ? areas.map(a=>`<details class="area" data-open="area-${a.k}" ${isOpen("area-"+a.k, explicit || a.rs.some(x=>x.band==="crit"))?"open":""}>
        <summary><span class="area-t">${catIcon(a.k)}<b>${CATS[a.k]}</b><span class="note">${a.rs.length} risk${a.rs.length===1?"":"s"}</span></span><span class="area-pills">${miniPills(a.rs)}</span></summary>
        <div class="area-body">${a.rs.map(row).join("")}</div></details>`).join("")
      : `<div class="empty">No risks match. <button type="button" class="btn sm" data-act="clearfilter">Clear filters</button></div>`) +
    (hidden>0 ? `<div class="more"><span>${hidden} medium and low risks are hidden to keep the focus on what matters most.</span><button type="button" class="btn sm" data-rview="all">Show all ${rs.length}</button></div>` : "");
}
function tabObligations(r){
  if(!pm.regions.length) return `<div class="empty">Select at least one jurisdiction in step 3 to map obligations.</div>`;
  return `<p class="disclaimer">A starting map to take to your legal team, not legal advice. Last reviewed ${LAW_REVIEWED}. Thresholds, exemptions and dates vary, and laws change, so check each source.</p>` +
    REGIONS.filter(g=>pm.regions.includes(g.k)).map(g=>{ const os = r.obligations.filter(o=>o.r===g.k).sort((a,b)=>(a.status==="applies"?0:1)-(b.status==="applies"?0:1));
      return `<div class="region"><h4>${g.n} <span class="note" style="font-family:var(--body);font-weight:400">${os.length} item${os.length===1?"":"s"}</span></h4>
        ${os.length ? os.map(o=>`<div class="obl"><div class="lh">${o.status==="applies"?`<span class="pill crit hastip" tabindex="0" data-tip="Your answers meet this law&#39;s usual trigger.">Likely applies</span>`:`<span class="pill high hastip" tabindex="0" data-tip="Depends on details we don&#39;t ask about, such as user thresholds, licensing or how regulators classify your service.">May apply</span>`}<b>${esc(o.law)}</b></div><p>${gloss(o.t)}</p>${lawSrcLink(o.law)}${/COPPA/.test(o.law) ? `<a class="ma-tool" href="#coppa">Check your COPPA readiness<svg><use href="#i-arrow"/></svg></a>` : ""}
          ${o.sg.length?`<div class="chipset">${o.sg.map(id=>`<span class="tag">${pm.done[id]?"✓ ":""}${esc(SG[id].t.split(",")[0].split("(")[0].trim())}</span>`).join("")}</div>`:""}</div>`).join("")
        : `<p class="note">Nothing specific flagged for this profile. General consumer-protection and privacy law still applies.</p>`}</div>`;}).join("");
}
function tabDecisions(r){
  return `<p class="note" style="margin-bottom:6px">Policy calls your team has to make before launch. Your notes are saved in this browser and included in the copied report.</p>` +
    r.decisions.map(d=>`<div class="dq"><label for="dq-${esc(d.id)}">${esc(d.q)} <span class="dsrc">${esc(d.src)}</span></label><textarea id="dq-${esc(d.id)}" data-note="${esc(d.id)}" placeholder="Decision, owner and date">${esc(pm.notes[d.id]||"")}</textarea></div>`).join("");
}
function reportMarkdown(r){
  const L = [];
  L.push(`# Abuse pre-mortem: ${pm.name||"Untitled assessment"}`, "");
  L.push(`**Profile:** ${labelOf(PLATFORMS,pm.type)}; ${labelOf(YOUTH,pm.youth)}; ${labelOf(IDENTITY,pm.identity)}; ${labelOf(CONTACT,pm.contact)}; adult content: ${labelOf(ADULT,pm.adult).toLowerCase()}; money: ${pm.money.map(k=>labelOf(MONEY,k)).join(", ")||"none"}; regions: ${pm.regions.map(k=>k.toUpperCase()).join(", ")||"none"}; scale: ${labelOf(SCALE,pm.scale)}; T&S: ${labelOf(TEAM,pm.team)}.`);
  L.push(`**Capabilities:** ${pm.features.map(k=>FEATURES[k][0]).join(", ")}`, "");
  L.push(r.youthPending ? `**Overall exposure:** not graded yet. The under-18 question is unanswered, so ${r.pendingChild} child-safety risk${r.pendingChild===1?" is":"s are"} not rated. The ${r.risks.length} others: ${r.counts.crit} critical, ${r.counts.high} high, ${r.counts.med} medium, ${r.counts.low} low` : `**Overall exposure:** ${r.posture[0]} (${r.counts.crit} critical, ${r.counts.high} high, ${r.counts.med} medium, ${r.counts.low} low)`);
  L.push(`**After safeguards in place:** ${r.rposture[0]} (${r.rcounts.crit} critical, ${r.rcounts.high} high, ${r.rcounts.med} medium, ${r.rcounts.low} low). Total risk ${r.rtotal} of ${r.total}${r.total && r.rtotal < r.total ? `, down ${Math.round((r.total - r.rtotal) / r.total * 100)}%` : ""}.`, "");
  L.push("## Launch plan");
  TIERS.forEach(t=>{ const items = r.safeguards.filter(s=>s.rank===t.r); if(!items.length) return;
    L.push(`### ${t.n}`); items.forEach(s=>L.push(`- [${pm.done[s.id]?"x":" "}] ${s.t} (Owner: ${OWNERS[s.o]}; ${EFFORT[s.e].toLowerCase()}${s.legal==="applies"?"; legal requirement":s.legal==="may"?"; may be legally required":""})`)); L.push(""); });
  L.push("## Risk register", "", "| Rating | After safeguards | Risk | Area | Severity | Likelihood | Main drivers |", "|---|---|---|---|---|---|---|");
  r.risks.forEach(x=>L.push(`| ${BANDS[x.band][0]} | ${BANDS[x.rband][0]} | ${x.n} | ${CATS[x.cat]} | ${SEVL[x.sev]} | ${LIKL[x.lik]} | ${x.ups.map(u=>u[1]).concat(x.drivers.map(u=>u[2])).join("; ")||"Baseline"} |`));
  L.push("", "## Legal and regulatory obligations (not legal advice)", "", `_Law notes last reviewed ${LAW_REVIEWED}. Check each source; laws change._`, "");
  r.obligations.forEach(o=>L.push(`- **${o.law}** (${labelOf(REGIONS,o.r)}, ${o.status==="applies"?"likely applies":"may apply"}): ${o.t}${LAW_SRC[o.law] ? ` [Source](${LAW_SRC[o.law][0]})` : ""}`));
  L.push("", "## Decisions to make");
  r.decisions.forEach(d=>{ L.push(`- ${d.q}`); if(pm.notes[d.id]) L.push(`  - Decision: ${pm.notes[d.id]}`); });
  L.push("", "_Generated with T&S Workbench._");
  return L.join("\n");
}
