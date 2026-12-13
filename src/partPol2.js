/* ---------- policy stress-tester: page ---------- */
const POL_PARTS = [["Definition","Says exactly what counts, in plain words."],["Scope","Says where it applies: posts, messages, profiles, live."],["Examples","Shows one or two clear cases on each side of the line."],["Exceptions","Protects news, education, satire, counter-speech and art."],["Consequences","Says what happens: removal, warning, reach limits, suspension."],["Appeals","Tells people how to challenge a decision."]];
// The meter in the run bar: how much context Claude will have, and the single most useful thing to add
function polStrengthHTML(){
  const s = polStrength(), pct = Math.round(s.got/s.max*100);
  return `<div class="pol-rb-top"><span class="eyebrow">Context strength</span><span class="pill ${s.level[1]}">${s.level[0]}</span></div>
    <div class="pol-meter" role="meter" aria-valuemin="0" aria-valuemax="${s.max}" aria-valuenow="${s.got}" aria-label="Context strength"><i style="width:${pct}%;background:var(--${s.level[1]})"></i></div>
    ${s.missing.length ? `<button type="button" class="pol-add" data-goto="${s.missing[0].field}">+ ${s.level[0] === "Great" ? "Optional: " + esc(s.missing[0].tip.charAt(0).toLowerCase() + s.missing[0].tip.slice(1)) : esc(s.missing[0].tip)}</button>` : `<span class="note">Great context for a sharp, platform-specific review.</span>`}`;
}
function polInfoHTML(){
  const open = store.get("pol:info", false);
  return `<details class="card pol-info" id="pol-info" ${open?"open":""}>
    <summary>${tileHTML("info", "prepare", "sm")}<b>How this tool works</b><span class="note">Purpose, method, privacy and limits</span></summary>
    <div class="pol-info-b">
      <div class="pol-info-lead">
        <h3>Why this exists</h3>
        <p>Most enforcement problems start with the rule itself. When two reviewers read the same rule differently, users get inconsistent decisions, appeals pile up and trust erodes. This tool finds those weak spots before a rule goes live, and shows you how to fix them.</p>
      </div>
      <div class="pol-how">
        <div><span class="pol-step">1</span><h4>Instant checks</h4><p>A transparent rubric runs in your browser the moment you click: vague words, sweeping terms like “any” or “never”, and whether the rule has the six parts of a strong rule. Nothing is sent anywhere.</p></div>
        <div><span class="pol-step">2</span><h4>Claude's review</h4><p>Your rule and context go to Claude on your own Claude account. It returns a structured report: vague terms, gaps, eight edge cases for your platform, enforcement risks, relevant laws, a reviewer checklist and a rewrite.</p></div>
      </div>
      <h4 class="pol-sub">What makes a strong rule</h4>
      <div class="pol-parts">${POL_PARTS.map(([n,d])=>`<div><b>${n}</b><span>${d}</span></div>`).join("")}</div>
      <div class="pol-info-grid">
        <div><h4>How it was created</h4><p>Designed by Steven Macchia, Trust and Safety Leader, from common policy-writing practice in trust and safety teams. The AI review uses a structured prompt with your context, asks Claude for a fixed report format, and the page checks every answer before showing it. Built with AI-assisted development.</p></div>
        <div><h4>Privacy and cost</h4><p>Your rule stays in your browser unless you run Claude's review. That runs only when you click, on your own Claude account, and Claude asks your permission the first time. It's free to offer because each person uses their own account.</p></div>
        <div><h4>Limits</h4><p>Claude can be wrong, and legal notes are a starting point, not legal advice. Treat the output as a structured second opinion to discuss with your Policy, Legal and Operations teams.</p></div>
      </div>
      <details class="pol-prompt"><summary>See the exact prompt Claude receives</summary><pre id="pol-prompt-pre">${esc(polPrompt())}</pre></details>
    </div>
  </details>`;
}
/* ---------- Guided: the rule, then your platform, then what worries you ---------- */
let polView = null;
// A preview of the finished example: the instant checks on the full example rule, computed locally
// (no Claude call, so nothing to show mid-run), with the module's real state swapped back after
function polPreviewHTML(){
  const savedPol = pol, savedRun = polRun;
  try{
    pol = Object.assign(POL_BLANK(), JSON.parse(JSON.stringify(POL_FULL_EXAMPLE)));
    pol.heur = polHeuristics(pol.rule); pol.result = null; pol.filter = "all";
    polRun = {busy:false, ctl:null, stage:0, timer:null, err:"", aiOff:false, looking:false};
    return polReportHTML(false);
  }catch(e){ return ""; }
  finally{ pol = savedPol; polRun = savedRun; }
}
function polSpec(){
  const ai = !!SAMPLER && !polRun.aiOff, setV = (k, v) => { pol[k] = v; savePol(); };
  const multi = (k, list) => ({kind:"multi", opt:true, opts:() => list.map(([v, n]) => ({k:v, n})), get:() => pol[k] || [], toggle:v => setV(k, (pol[k] || []).includes(v) ? pol[k].filter(x => x !== v) : (pol[k] || []).concat(v))});
  const steps = [
    {id:"rule", eb:"Your rule", title:"What's the rule you want to test?", why:"Paste it as users see it, with definitions, examples and exceptions. More of the real rule means a more precise review.", kind:"text", rows:8,
      placeholder:"For example: “Harassment means repeatedly targeting someone with insults, threats or unwanted sexual comments…”", get:() => pol.rule, set:v => setV("rule", v),
      hint:`Start from an example: ${POL_EXAMPLES.map(([n], i) => `<button type="button" class="pol-chip" data-polex="${i}">${esc(n)}</button>`).join(" ")}`},
    {id:"company", eb:"Your platform", title:"What's the company or product called?", why:ai ? "Claude can fill in the details that follow from what it already knows about the company. It can't browse the web, so check them." : "It's named in your report.", kind:"text", opt:true, max:80,
      placeholder:"For example: Twitch, Depop or Discord", get:() => pol.company, set:v => setV("company", v),
      hint:(ai ? `<span class="pol-co-row"><button type="button" class="btn sm" data-pollookup="1" ${polRun.looking ? "disabled" : ""}>${polRun.looking ? "Looking it up…" : `${icon("search")}Look it up with Claude`}</button></span>` : "") + `<div id="pol-look" tabindex="-1">${polLookHTML()}</div>`},
    {id:"type", eb:"Platform type", title:"What kind of platform is it?", why:"The edge cases and the law depend on it.", kind:"single", opts:() => PLATFORMS.map(p => ({k:p.k, n:p.n})), get:() => pol.type, set:v => setV("type", v)},
    {id:"youth", eb:"Who uses it", title:"Can under-18s use it?", kind:"single", opts:() => YOUTH.map(y => ({k:y.k, n:y.n})).concat([{k:"unsure", n:"Not sure"}]), get:() => pol.youth || (pol.youthSet ? "unsure" : ""), set:v => { pol.youthSet = true; setV("youth", v === "unsure" ? "" : v); }},
    {id:"product", eb:"Your product", title:"Describe your product in a sentence or two", why:"What people do on it, who uses it and anything unusual.", kind:"text", rows:4, opt:true,
      placeholder:"For example: “A photo app for 18 to 25-year-olds with public profiles, DMs and group chats. ‘Rate me’ posts are popular.”", get:() => pol.product, set:v => setV("product", v)},
    Object.assign({id:"regions", eb:"Your regions", title:"Where do you operate?", why:"Each region brings its own law to the edge cases."}, multi("regions", REGIONS.map(r => [r.k, r.k.toUpperCase() + " · " + r.n])), {opt:false}),
    Object.assign({id:"enforce", eb:"Who finds violations", title:"Who finds violations today?", why:"Optional. It shapes the cases: a rule enforced by classifiers fails differently from one enforced by people."}, multi("enforce", POL_ENF)),
    Object.assign({id:"actions", eb:"Actions", title:"What can reviewers do when they find one?", why:"Optional. The review checks whether the rule tells reviewers which action fits."}, multi("actions", POL_ACT)),
    {id:"concerns", eb:"What worries you", title:"What worries you about this rule?", why:"Gray areas, recent incidents or cases your team argues about. Claude turns these into edge cases, so describe real situations rather than categories.", kind:"text", rows:4, opt:true,
      placeholder:"For example: “Rival fans' trash talk keeps getting reported as harassment. We're unsure about jokes about someone's appearance.”", get:() => pol.concerns, set:v => setV("concerns", v)}
  ];
  return {k:"policy", tool:{name:"Policy stress-tester", icon:"doc", color:"var(--t-pol)"},
    intro:{title:"Would your reviewers agree on this rule?", lead:"Paste a rule and say what worries you. Get the words reviewers read differently and the cases it forgets.",
      note:"No Claude account? Instant rubric checks here. Open in Claude for the full review.",
      facts:[["About 4 minutes", "Nine short questions. Only the rule is required."], [ai ? "Claude's review" : "Instant checks", ai ? "Runs on your own Claude account, only when you click." : "A transparent rubric runs in your browser. Open in Claude to unlock Claude's review."], ["Nothing leaves your browser", "Except the review you ask Claude for."]], start:"Start"},
    alt:[{n:"Fill everything in on one page", run:() => { polView = "page"; renderPolicy(); window.scrollTo(0, 0); focusQuiet(document.querySelector("#view h1")); }}, {n:"See a finished example", run:() => polShowExample()}],
    steps, finish:ai ? "Run the test" : "Run the instant checks",
    preview:polPreviewHTML,
    bind:() => { $$("[data-polex]").forEach(b => b.onclick = () => { pol.rule = POL_EXAMPLES[+b.dataset.polex][1]; pol.heur = null; pol.result = null; savePol(); renderPolicy(); const t = view.querySelector(".gd-text .input"); if(t) t.focus(); });
      const lk = view.querySelector && view.querySelector("[data-pollookup]"); if(lk) lk.onclick = polLookup; },
    done:() => { gdCur = null; polAnalyze(); }};
}
function renderPolicy(){
  // A fresh test starts from the workspace settings: product type, audience, regions and company name
  if(!pol.orgSet && !pol.rule && !pol.heur && typeof orgGet === "function"){ const o = orgGet(), pr = wsProfile();
    if(o.type && ORG_MAP.pm[o.type]) pol.type = ORG_MAP.pm[o.type]; if(o.youth) pol.youth = o.youth; if(o.regions && o.regions.length) pol.regions = o.regions.slice();
    if(pr && pr.org && !pol.company) pol.company = pr.org;
    if(o.type || o.youth || (o.regions && o.regions.length)){ pol.orgSet = true; savePol(); } }
  const ai = !!SAMPLER && !polRun.aiOff, report = !!pol.heur && pol.view !== "setup";
  if(!report && polView !== "page" && !polRun.busy) return gdRender(polSpec());
  gdCur = null;
  view.innerHTML = (report
    ? headCompact("Policy stress-tester", (pol.company ? esc(pol.company.trim()) + " · " : "") + (pol.result ? "Claude's review" : "Instant checks"),
        // The house header row: Edit answers, Download, and the More menu with the rest
        reportHeaderActions({
          edit:{attrs:'data-poledit="1"', label:EDIT_ANSWERS_LABEL},
          download:DL ? {attrs:'id="pol-dl"', label:DOWNLOAD_LABEL, icon:"download"} : {attrs:'id="pol-copyrep"', label:"Copy as text", icon:"copy"},
          share:{attrs:'id="pol-sharelink"', label:COPY_LINK_LABEL},
          save:{attrs:'id="pol-save"', label:wsSaveLabel("policy"), icon:"save"},
          reset:{attrs:'id="pol-reset"', label:START_OVER_LABEL},
          example:pol.ex ? null : {attrs:'data-polexample="1"', label:SEE_EXAMPLE_LABEL},
          extra:DL ? [{attrs:'id="pol-copyrep"', label:"Copy as text", icon:"copy"}] : []
        }))
    : head("Policy stress-tester", "Find where reviewers would disagree, what your rule forgets, and how it holds up against real edge cases.", "Build safely",
        `${typeof poweredBy === "function" ? poweredBy(ai ? ["claude"] : []) : ""}<span class="pill ${ai?"accent":""}" title="${ai?"Claude's review runs on your own Claude account, only when you click":"Open this page in Claude while signed in to unlock Claude's review"}"><span class="dot"></span>${ai?"Claude review available":"Instant checks only"}</span><button type="button" class="btn sm" id="pol-full">See an example</button>${pol.rule || pol.heur ? `<button type="button" class="btn sm" id="pol-reset">Start over</button>` : ""}`))
    + (report ? polReportHTML(ai) : polSetupHTML(ai));
  polBind();
}

/* ---------- step one: set up the test, top to bottom, ending with the run button ---------- */
// A sticky dot per section of the one-page setup, filled in as each is answered, since there's no guided crumb trail here
function polProgressDotsHTML(){
  const secs = [["pol-s1", "Your rule", !!polWords(pol.rule)], ["pol-s2", "Your platform", !!(pol.company || "").trim() || !!polWords(pol.product)],
    ["pol-s3", "How it's enforced", pol.enforce.length > 0 || pol.actions.length > 0], ["pol-s4", "What worries you", !!polWords(pol.concerns)]];
  return `<div class="pol-dots" role="navigation" aria-label="Jump to a section">${secs.map(([id, n, done], i) =>
    `<button type="button" class="pol-dot ${done ? "on" : ""}" data-poldot="${id}" title="${esc(n)}" aria-label="${esc(n)}${done ? ", filled in" : ""}"><i></i><span>${i + 1}</span></button>`).join("")}</div>`;
}
function polSetupHTML(ai){
  const chips = (list, key) => list.map(([k,n])=>`<button type="button" class="pol-chip" data-multi="${key}" data-v="${k}" aria-pressed="${pol[key].includes(k)}">${esc(n)}</button>`).join("");
  const lookedUp = pol.look && pol.look.known;
  return `<div class="pol-setup">
    <div class="banner cvt-b"><span><strong>Prefer one question at a time?</strong> The guided version asks the same things, one per screen.</span><button type="button" class="btn sm" data-polguide="1">Switch to guided</button></div>
    ${polInfoHTML()}
    <div id="pol-dots-wrap">${polProgressDotsHTML()}</div>
    <section class="card pol-card" id="pol-s1">
      <div class="pol-h"><span class="pol-num">1</span><div><label for="pol-rule">Your rule</label><span class="note">Required</span></div><span class="note mono pol-wc" id="pol-wc">${polWords(pol.rule)} words</span></div>
      <textarea id="pol-rule" rows="6" placeholder="Paste the rule exactly as users would see it. For example: “Harassment means repeatedly targeting someone with insults, threats or unwanted sexual comments…”">${esc(pol.rule)}</textarea>
      <p class="pol-tip">Include any definitions, examples and exceptions you already have. The more of the real rule you paste, the more precise the review.</p>
      <div class="pol-ex"><span class="note">Start from an example:</span>${POL_EXAMPLES.map(([n],i)=>`<button type="button" class="pol-chip" data-ex="${i}">${n}</button>`).join("")}</div>
    </section>

    <section class="card pol-card" id="pol-s2">
      <div class="pol-h"><span class="pol-num">2</span><div><label for="pol-company">Your platform</label><span class="note">Recommended</span></div>${typeof orgFromTag === "function" ? orgFromTag(!!pol.orgSet && ORG_MAP.pm[orgGet().type] === pol.type) : ""}</div>
      <div class="pol-co">
        <div class="field"><label for="pol-company">Company or product name</label>
          <div class="pol-co-row"><input class="input" id="pol-company" value="${esc(pol.company || "")}" placeholder="For example: Twitch, Depop or Discord" autocomplete="off" maxlength="80">
            ${ai ? `<button type="button" class="btn" id="pol-lookup" ${polRun.looking ? "disabled" : ""}>${polRun.looking ? "Looking it up…" : `${icon("search")}Look it up with Claude`}</button>` : ""}</div>
          <span class="note">${ai ? "Claude fills in the details below from what it already knows about the company. It can't browse the web, so check them." : "Optional. It's named in your report."}</span></div>
        <div id="pol-look" tabindex="-1">${polLookHTML()}</div>
      </div>
      <div class="pol-ctx">
        <div class="field"><label for="pol-type">Platform type</label><select class="select" id="pol-type">${PLATFORMS.map(p=>`<option value="${p.k}" ${p.k===pol.type?"selected":""}>${esc(p.n)}</option>`).join("")}</select>${lookedUp ? `<span class="note pol-fromai">From Claude's knowledge, which can't browse the web. Check it.</span>` : ""}</div>
        <div class="field"><label for="pol-youth">Can under-18s use it?</label><select class="select" id="pol-youth"><option value="">Not sure</option>${YOUTH.map(y=>`<option value="${y.k}" ${y.k===pol.youth?"selected":""}>${esc(y.n)}</option>`).join("")}</select></div>
      </div>
      <div class="field"><label for="pol-product">Describe your product</label>
        <textarea id="pol-product" rows="${(pol.product || "").length > 160 ? 6 : 3}" placeholder="What people do on it, who uses it and anything unusual. For example: “A photo app for 18 to 25-year-olds with public profiles, DMs and group chats. ‘Rate me’ posts are popular.”">${esc(pol.product)}</textarea>
        ${lookedUp ? `<span class="note pol-fromai">From Claude's knowledge of ${esc(pol.look.name)}, which can't browse the web. Check it, and add anything recent.</span>` : ""}</div>
      <div class="field"><span class="lbl">Regions you operate in</span><div class="pol-regions" id="pol-regions">${chips(REGIONS.map(g=>[g.k,g.k.toUpperCase()]), "regions")}</div>${lookedUp ? `<span class="note pol-fromai">From Claude's knowledge, which can't browse the web. Check it.</span>` : ""}</div>
    </section>

    <section class="card pol-card" id="pol-s3">
      <div class="pol-h"><span class="pol-num">3</span><div><span class="pol-lbl">How it's enforced</span><span class="note">Optional</span></div></div>
      <div class="pol-two">
        <div class="field"><span class="lbl">Who finds violations</span><div class="pol-chips" id="pol-enforce">${chips(POL_ENF, "enforce")}</div></div>
        <div class="field"><span class="lbl">Actions reviewers can take</span><div class="pol-chips" id="pol-actions">${chips(POL_ACT, "actions")}</div></div>
      </div>
    </section>

    <section class="card pol-card" id="pol-s4">
      <div class="pol-h"><span class="pol-num">4</span><div><label for="pol-concerns">What worries you</label><span class="note">Recommended</span></div></div>
      <textarea id="pol-concerns" rows="4" placeholder="Gray areas, recent incidents or cases your team argues about. For example: “Rival fans' trash talk keeps getting reported as harassment. We're unsure about jokes about someone's appearance.”">${esc(pol.concerns)}</textarea>
      <p class="pol-tip">Claude turns these into edge cases, so describe real situations rather than categories.</p>
    </section>

    ${polRun.err ? `<p class="pol-err" role="alert">${esc(polRun.err)}</p>` : ""}
    <div class="card pol-runbar">
      <div class="pol-rb-meter" id="pol-strength">${polStrengthHTML()}</div>
      <div class="pol-rb-act">
        ${ai ? `<div class="segs" role="group" aria-label="Analysis depth"><button type="button" data-depth="default" aria-pressed="${pol.depth!=="deep"}">Standard</button><button type="button" data-depth="deep" aria-pressed="${pol.depth==="deep"}">Deep</button></div>` : ""}
        ${pol.heur ? `<button type="button" class="btn" data-polreport="1">Back to report</button>` : ""}
        <button type="button" class="btn primary" id="pol-run">${ai ? "Stress-test with Claude" : "Run instant checks"} ${icon("arrow")}</button>
      </div>
    </div>
    <p class="note pol-rb-note">${ai ? "Runs on your own Claude account, and Claude asks your permission the first time. Ctrl+Enter in any box runs it too." : "Instant checks run in your browser and nothing is sent anywhere. Open this page in Claude while signed in to add Claude's review."}</p>
  </div>`;
}

/* ---------- step two: the report, with findings in tabs ---------- */
const POL_TABS = [["cases","Edge cases"],["wording","Wording and gaps"],["rewrite","Suggested rewrite"],["team","For your team"],["laws","Laws"],["checks","Instant checks"]];
// The finished example: the full example rule run through the instant checks, opened on its report, the same as every
// other tool's "See a finished example" (it used to fill in the answers and stop)
function polShowExample(){
  if(polRun.ctl) polRun.ctl.abort();
  pol = Object.assign(POL_BLANK(), JSON.parse(JSON.stringify(POL_FULL_EXAMPLE)), {depth:pol.depth, ex:true});
  pol.heur = polHeuristics(pol.rule); pol.result = null; pol.ts = Date.now(); pol.view = "report"; pol.rtab = "checks";
  polRun.err = ""; polView = null; store.set("ws:cur:policy", null); gdReset("policy"); savePol(); renderPolicy(); window.scrollTo(0, 0);
  if(typeof focusQuiet === "function" && document.querySelector) focusQuiet(document.querySelector("#view h1"));
}
// The three things to fix first, as two-line rows: from Claude's review its gaps then its vague terms, otherwise the
// instant checks' issues then notes. Each finding splits into its point and the rest of the sentence.
function polTopActions(){
  const h = pol.heur, r = pol.result, split = t => { t = String(t || ""); const k = t.search(/: |\. /); return k > 0 ? {t:t.slice(0, k), meta:vactShort(t.slice(k + 2).replace(/\.$/, ""), 14)} : {t:t.replace(/\.$/, ""), meta:""}; };
  if(r){
    const all = (r.gaps || []).map(g => ({t:g.gap, meta:vactShort(g.why, 14)})).concat((r.vague_terms || []).map(v => ({t:`Pin down “${v.term}”`, meta:vactShort(v.suggest || v.why, 14)})));
    return {items:all.slice(0, 3), n:all.length};
  }
  const issues = h.findings.filter(f => f[0] === "warn").concat(h.findings.filter(f => f[0] === "info"));
  return {items:issues.slice(0, 3).map(f => split(f[1])), n:issues.length};
}
function polReportHTML(ai){
  const h = pol.heur, r = pol.result;
  const ctx = [labelOf(PLATFORMS, pol.type), pol.youth ? labelOf(YOUTH, pol.youth) : "", pol.regions.length ? pol.regions.map(k => k.toUpperCase()).join(", ") : ""].filter(Boolean);
  const count = k => !r ? 0 : k === "cases" ? r.edge_cases.length : k === "wording" ? r.vague_terms.length + r.gaps.length : k === "rewrite" ? (r.rewrite ? 1 : 0)
    : k === "team" ? r.reviewer_checklist.length + r.open_questions.length + r.enforcement_risks.length : k === "laws" ? r.legal.length : h.findings.length;
  const tabs = r ? POL_TABS.filter(([k]) => k === "checks" || count(k)) : [];
  const tab = tabs.some(([k]) => k === pol.rtab) ? pol.rtab : tabs.length ? tabs[0][0] : "checks";
  const score = r ? r.score : h.score, bench = polBenchRange(), top = polTopActions();
  // Verdict first: the score ring, one verdict sentence with the grade, three rows, one link to all of them, the chapter
  // link, then Details holding the counts, the rule tested and every check. A running or failed Claude review, and the
  // offer to run one where Claude is available, stay in view above Details.
  return `<div class="pol-report" aria-live="polite">
    ${pol.shared ? shareBannerHTML('data-polunshare="1"') : ""}
    ${pol.ex ? `<div class="banner"><span><strong>This is an example:</strong> the harassment rule of a live-streaming chat app for gamers, through the instant checks. Start over to test your own rule.</span><button type="button" class="btn sm" data-polreset="1">Start over</button></div>` : ""}
    <div class="card pol-sum">
      ${polRing(score, 96)}
      <div><div class="verdict-row" aria-live="polite"><h2 class="pol-verdict">${r ? esc(r.summary) : h.score>=75 ? "Reasonably clear, with a few gaps" : h.score>=50 ? "Workable, but reviewers will disagree on some cases" : "Too vague to enforce consistently"}</h2>${gradeBadge(score, r ? "Claude's clarity score out of 100" : "Instant clarity score out of 100")}</div>
        <span class="toast" id="pol-toast" role="status" aria-live="polite"></span></div>
    </div>
    ${verdictActionsHTML(top.items, top.n > top.items.length ? {n:top.n, attrs:'data-polall="1"'} : null)}
    ${chapterLinkHTML("policy")}
    ${polRun.busy ? `<div class="card pol-sec pol-busy"><div class="pol-spin" aria-hidden="true"></div><div><b id="pol-stage" aria-live="polite">${POL_PHASE[polRun.phase || "thinking"]}…</b><p class="note">${pol.depth==="deep" ? "A deep review usually takes one to two minutes." : "Claude's review usually takes 20 to 60 seconds."} The score above and the instant checks in Details stand while you wait.</p></div><button type="button" class="btn sm" id="pol-stop">Stop</button></div>` : ""}
    ${polRun.err ? `<div class="pol-err" role="alert">${esc(polRun.err)}${ai ? ` <button type="button" class="btn sm" id="pol-run">Try again</button>` : ""}</div>` : ""}
    ${!r && !polRun.busy && !polRun.err && ai ? `<div class="banner pol-more"><span><strong>These are the instant checks.</strong> Claude's review adds edge cases for your platform, a clearer rewrite, a reviewer checklist and matching laws.</span><button type="button" class="btn sm primary" id="pol-run">Stress-test with Claude ${icon("arrow")}</button></div>` : ""}
    <details class="ev-details"${detailsOpenAttr()}><summary>Details <span class="note">${r ? "The score, the rule tested and Claude's review" : "The score, the rule tested and every check"}</span></summary>
    <div class="rep-glance"><span class="eyebrow">${r ? "Claude's clarity score" : "Instant clarity score"}</span>
      <p class="note">${+h.words || 0} words · instant score ${+h.score || 0}/100 on ${h.findings.length} checks${r ? ` · Claude ${+r.score || 0}/100${pol.depth==="deep"?" · deep review":""}` : ""}</p>
      ${bench ? `<p class="bench-line">Typical range among the built-in example rules: ${bench.min}–${bench.max}</p>` : ""}
      ${r && r.strengths.length ? `<div class="pol-strengths">${r.strengths.map(s=>`<span><svg><use href="#i-check"/></svg>${esc(s)}</span>`).join("")}</div>` : ""}
      ${!r && !ai && !polRun.busy && !polRun.err ? `<p class="note pol-more-n">These are the instant checks, and they can't give you edge cases for your platform, a clearer rewrite, a reviewer checklist or matching laws. Open this page in Claude while signed in to add Claude's review.</p>` : ""}</div>
    <div class="pol-tested">
      <div class="pol-tested-r"><span class="eyebrow">Rule tested</span><blockquote>${esc(pol.rule)}</blockquote></div>
      <div class="pol-tested-c"><span class="eyebrow">Context</span><p>${pol.company ? `<b>${esc(pol.company.trim())}</b> · ` : ""}${ctx.map(esc).join(" · ") || "None given"}</p>
        ${r && r.assumptions.length ? `<details class="pol-assume"><summary>Claude made ${r.assumptions.length} assumption${r.assumptions.length === 1 ? "" : "s"}</summary><ul>${r.assumptions.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
        <button type="button" class="pol-add" data-poledit="1">Edit the rule or context</button></div>
    </div>
    ${r ? `<div class="card pol-tabs" id="pol-tabs">
      <div class="card-h"><div class="segs" role="group" aria-label="Report sections">${tabs.map(([k, n]) => `<button type="button" data-poltab="${k}" aria-pressed="${tab === k}">${n} <span class="mono" style="opacity:.6">${k === "rewrite" ? "" : count(k)}</span></button>`).join("")}</div></div>
      <div class="card-b">${polTabHTML(tab)}</div></div>`
    : `<div class="card pol-sec" id="pol-tabs"><h4>Instant checks <span class="note">A transparent rubric, run in your browser</span></h4>${polTabHTML("checks")}</div>`}
    </details>
  </div>`;
}
function polTabHTML(tab){
  const h = pol.heur, r = pol.result;
  if(tab === "checks") return `<p class="note pol-find-legend"><span class="pol-find-lg ok">✓ Good</span><span class="pol-find-lg info">i Note</span><span class="pol-find-lg warn">! Issue</span></p><ul class="pol-find">${h.findings.map(([lv,t])=>`<li class="${esc(lv)}"><span>${lv==="ok"?"✓":lv==="info"?"i":"!"}</span><div>${esc(t)}</div></li>`).join("")}</ul>`;
  if(tab === "cases"){
    const counts = {all:r.edge_cases.length, allow:0, remove:0, escalate:0}; r.edge_cases.forEach(c => counts[c.decision]++);
    const cases = r.edge_cases.filter(c => pol.filter === "all" || c.decision === pol.filter);
    return `<div class="pol-sec-h"><p class="note">How a well-run team should decide each case, and why.</p>
        <div class="segs" role="group" aria-label="Filter edge cases">${["all","allow","remove","escalate"].map(k=>`<button type="button" data-filter="${k}" aria-pressed="${pol.filter===k}">${k==="all"?"All":DEC[k][0]} <span class="mono" style="opacity:.6">${counts[k]}</span></button>`).join("")}</div></div>
      <div class="pol-cases">${cases.length ? cases.map(c=>`<div class="pol-case"><span class="pill ${DEC[c.decision][1]}"><span class="dot"></span>${DEC[c.decision][0]}</span><div><b>${esc(c.case)}</b><p>${esc(c.reasoning)}</p></div></div>`).join("") : `<p class="note">No cases with this decision.</p>`}</div>`;
  }
  if(tab === "wording") return `${r.vague_terms.length ? `<h4 class="pol-sub">Words reviewers will read differently</h4><div class="pol-terms">${r.vague_terms.map(v=>`<div class="pol-term"><b>“${esc(v.term)}”</b><p>${esc(v.why||"")}</p>${v.suggest?`<p class="pol-sug"><span>Try:</span> ${esc(v.suggest)}</p>`:""}</div>`).join("")}</div>` : ""}
    ${r.gaps.length ? `<h4 class="pol-sub">What the rule forgets</h4><ul class="pol-gaps">${r.gaps.map(g=>`<li><b>${esc(g.gap)}</b><span>${esc(g.why||"")}</span></li>`).join("")}</ul>` : ""}`;
  if(tab === "rewrite") return `<div class="pol-diff"><div><span class="eyebrow">Your rule</span><blockquote>${esc(pol.rule)}</blockquote></div><div><span class="eyebrow">Rewrite</span><blockquote class="new">${esc(r.rewrite)}</blockquote></div></div>
    <div class="row" style="gap:8px;margin-top:14px"><button type="button" class="btn sm" id="pol-copy">${icon("copy")}Copy rewrite</button><button type="button" class="btn sm primary" id="pol-retest">Test the rewrite ${icon("arrow")}</button>${typeof rxPolicyBtnHTML === "function" ? rxPolicyBtnHTML() : ""}<span class="toast" id="pol-rwtoast" role="status" aria-live="polite"></span></div>`;
  if(tab === "team") return `${r.reviewer_checklist.length ? `<h4 class="pol-sub">Reviewer checklist <span class="note">Apply in order</span></h4><ol class="pol-check">${r.reviewer_checklist.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>` : ""}
    ${r.open_questions.length ? `<h4 class="pol-sub">Open questions for your team</h4><ul class="pol-qs">${r.open_questions.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${r.enforcement_risks.length ? `<h4 class="pol-sub">Enforcement risks</h4><ul class="pol-risks">${r.enforcement_risks.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : ""}`;
  if(tab === "laws") return `<div class="pol-laws">${r.legal.map(l=>`<div class="lawbox"><span class="eyebrow"><svg><use href="#i-scale"/></svg>${esc(l.law)}</span><p>${esc(l.note||"")}</p></div>`).join("")}</div><p class="note" style="margin-top:10px">Generated by Claude as a starting point for your legal team, not legal advice.</p>`;
  return "";
}
function polBind(){
  const refreshMeter = () => { const m = $("#pol-strength"); if(m){ m.innerHTML = polStrengthHTML(); polBindMeter(); } const pp = $("#pol-prompt-pre"); if(pp) pp.textContent = polPrompt();
    const dw = $("#pol-dots-wrap"); if(dw){ dw.innerHTML = polProgressDotsHTML(); polBindDots(); } };
  const co = $("#pol-company");
  if(co){ co.addEventListener("input", () => { pol.company = co.value; savePol(); });
    co.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); polLookup(); } }); }
  const lk = $("#pol-lookup"); if(lk) lk.onclick = polLookup;
  const lu = $("#pol-lookundo"); if(lu) lu.onclick = polLookUndo;
  ["rule","product","concerns"].forEach(k => { const el = $("#pol-"+k); if(!el || !el.addEventListener) return;
    el.addEventListener("input", () => { pol[k] = el.value; savePol(); if(k==="rule"){ const wc = $("#pol-wc"); if(wc) wc.textContent = polWords(pol.rule) + " words"; } refreshMeter(); });
    el.addEventListener("keydown", e => { if((e.metaKey||e.ctrlKey) && e.key==="Enter"){ e.preventDefault(); if(!polRun.busy) polAnalyze(); } }); });
  const ty = $("#pol-type"); if(ty) ty.onchange = e => { pol.type = e.target.value; savePol(); refreshMeter(); };
  const yo = $("#pol-youth"); if(yo) yo.onchange = e => { pol.youth = e.target.value; savePol(); refreshMeter(); };
  $$("[data-multi]").forEach(b => b.onclick = () => { const k = b.dataset.multi, v = b.dataset.v; pol[k] = pol[k].includes(v) ? pol[k].filter(x=>x!==v) : pol[k].concat(v); savePol(); b.setAttribute("aria-pressed", pol[k].includes(v)); refreshMeter(); });
  $$("[data-ex]").forEach(b => b.onclick = () => { polReadForm(); pol.rule = POL_EXAMPLES[+b.dataset.ex][1]; pol.heur = null; pol.result = null; polRun.err = ""; savePol(); renderPolicy(); $("#pol-rule").focus(); });
  $$("[data-depth]").forEach(b => b.onclick = () => { polReadForm(); pol.depth = b.dataset.depth; savePol(); renderPolicy(); });
  $$("[data-filter]").forEach(b => b.onclick = () => { pol.filter = b.dataset.filter; savePol(); renderPolicy(); const t = document.querySelector(`[data-filter="${b.dataset.filter}"]`); if(t) t.focus(); });
  $$("[data-poltab]").forEach(b => b.onclick = () => { pol.rtab = b.dataset.poltab; savePol(); renderPolicy(); const t = document.querySelector(`[data-poltab="${b.dataset.poltab}"]`); if(t) t.focus(); });
  $$("[data-polguide]").forEach(b => b.onclick = () => { polReadForm(); polView = null; savePol(); renderPolicy(); window.scrollTo(0, 0); });
  $$("[data-poledit]").forEach(b => b.onclick = () => { pol.view = "setup"; polView = "page"; polRun.err = ""; savePol(); renderPolicy(); window.scrollTo(0, 0); focusQuiet(document.querySelector("#view h1")); });
  $$("[data-polreport]").forEach(b => b.onclick = () => { polReadForm(); pol.view = "report"; savePol(); renderPolicy(); window.scrollTo(0, 0); focusQuiet(document.querySelector("#view h1")); });
  const loadFull = () => { pol = Object.assign(POL_BLANK(), JSON.parse(JSON.stringify(POL_FULL_EXAMPLE)), {depth:pol.depth}); polRun.err = ""; store.set("ws:cur:policy", null); savePol(); renderPolicy(); gsay("Complete example loaded. Run the test at the bottom to see the full report."); };
  const full = $("#pol-full"); if(full) full.onclick = loadFull;
  // Start over: a blank test, back at the guided intro. A running Claude review is stopped first.
  const polResetDo = () => { if(polRun.ctl) polRun.ctl.abort(); const snap = JSON.parse(JSON.stringify(pol)); pol = Object.assign(POL_BLANK(), {depth:pol.depth}); polRun.err = ""; polView = null; store.set("ws:cur:policy", null); gdReset("policy"); savePol(); renderPolicy(); window.scrollTo(0, 0); focusQuiet(document.querySelector("#view h1")); withUndo("Cleared", snap, s2 => { pol = s2; savePol(); renderPolicy(); }); };
  const reset = $("#pol-reset"); if(reset) reset.onclick = polResetDo;
  $$("[data-polreset]").forEach(b => b.onclick = polResetDo);
  $$("[data-polexample]").forEach(b => b.onclick = polShowExample);
  // See all N: Details opens on every check (or on Claude's wording notes)
  $$("[data-polall]").forEach(b => b.onclick = () => { pol.rtab = pol.result ? "wording" : "checks"; savePol(); detailsShowPlan(renderPolicy); });
  const shl = $("#pol-sharelink"); if(shl) shl.onclick = () => shareCopy("policy", pol, {rule:pol.rule.slice(0, 120), type:pol.type, score:pol.heur ? pol.heur.score : null}, $("#pol-toast"));
  const uns = $$("[data-polunshare]"); uns.forEach(b => b.onclick = () => { pol.shared = false; savePol(); const msg = wsSaveTool("policy", pol, "Policy: " + pol.rule.slice(0, 48) + (pol.rule.length > 48 ? "…" : "")); renderPolicy(); flashIn($("#pol-toast"), msg); });
  const info = $("#pol-info"); if(info && info.addEventListener) info.addEventListener("toggle", () => store.set("pol:info", info.open));
  const run = $("#pol-run"); if(run) run.onclick = polAnalyze;
  const stop = $("#pol-stop"); if(stop) stop.onclick = () => { if(polRun.ctl) polRun.ctl.abort(); };
  const save = $("#pol-save"); if(save) save.onclick = () => { polReadForm(); const msg = wsSaveTool("policy", pol, "Policy: " + pol.rule.slice(0, 48) + (pol.rule.length>48?"…":"")); gsay(msg); const sp = save.querySelector("span"); if(sp) sp.textContent = "Save changes"; };
  const cr = $("#pol-copyrep"); if(cr) cr.onclick = () => copyText(polMarkdown(), $("#pol-toast"));
  const dl = $("#pol-dl"); if(dl) dl.onclick = () => { const md = polMarkdown(); offerFile("policy-stress-test.md", md, md, $("#pol-toast")); };
  const cp = $("#pol-copy"); if(cp) cp.onclick = () => copyText(pol.result.rewrite, $("#pol-rwtoast"));
  const rt = $("#pol-retest"); if(rt) rt.onclick = () => { pol.rule = pol.result.rewrite; savePol(); window.scrollTo(0,0); polAnalyze(); };
  polBindMeter(); polBindDots();
}
function polBindDots(){
  $$("[data-poldot]").forEach(b => b.onclick = () => { const el = document.getElementById(b.dataset.poldot); if(el && el.scrollIntoView) el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"start"}); });
}
function polBindMeter(){
  $$("[data-goto]").forEach(b => b.onclick = () => {
    const id = {rule:"pol-rule", product:"pol-product", youth:"pol-youth", regions:"pol-regions", enforce:"pol-enforce", actions:"pol-actions", concerns:"pol-concerns"}[b.dataset.goto];
    const el = document.getElementById(id); if(!el) return;
    el.scrollIntoView({behavior:"smooth", block:"center"});
    const f = el.matches && el.matches("textarea,select,input") ? el : el.querySelector("button"); if(f) setTimeout(()=>f.focus({preventScroll:true}), 250);
  });
}
