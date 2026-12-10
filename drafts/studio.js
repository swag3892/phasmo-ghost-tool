(() => {
  "use strict";
  const E = window.PhasmoTool, S = window.PhasmoConceptState, W = window.PhasmoKnowledge;
  const F = window.PhasmoFootsteps, pairs = window.DraftPairNotes;
  const checks = window.PhasmoChecklist;
  window.removeEventListener("DOMContentLoaded", E.init);
  const main = document.querySelector("main"), status = document.querySelector("#status");
  const published = document.body.dataset.app === "field";
  const preview = document.body.dataset.app === "workbench";
  let workbench = preview || (published && document.documentElement.dataset.design === "workbench");
  const key = published ? S.DOSSIER_KEY : preview ? "phasmo-workbench-preview-v1" : "phasmo-design-drafts-v1";
  let storage;
  try { storage = window.localStorage; } catch { /* Storage is optional for file previews. */ }
  const restore = () => S.readStorage(storage, key, published ? [S.LEGACY_KEY, S.STORAGE_KEY] : []);
  let s = restore();
  let selected = published || workbench ? s.selectedGhost : "revenant", other = published || workbench ? "" : "deogen", query = "", inputTab = "evidence";
  let filtersOpen = false, scenarios = {}, playing = false;
  if (published && location.hash === "#compare") {
    const params = new URLSearchParams(location.search);
    for (const lane of ["A","B"]) {
      const id = params.get(lane);
      if (!E.GHOSTS.some(g=>g.id===id)) continue;
      if (lane==="A") selected=id; else other=id;
      scenarios[id]=F.scenario(id,params.get("scene"+lane)).id;
    }
    if (params.has("A") && location.protocol.startsWith("http")) history.replaceState(null,"",location.pathname+location.hash);
  }
  let checkLog = [];
  const audio = window.PhasmoFootstepAudio.createPlayer({
    createContext: () => new AudioContext(),
    onStatus: (p) => { if (!p && playing) setPlaying(false); },
  });
  const esc = v => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const ghost = id => E.GHOSTS.find(g => g.id === id);
  const ev = id => E.EVIDENCE.find(e => e.id === id);
  const fileNo = g => String(E.GHOSTS.indexOf(g) + 1).padStart(2, "0");
  const icon = (id) => `<img class="icon" src="./assets/${id}.svg" alt="">`;
  const view = () => (published || workbench ? ["board","compare"] : ["board","compare","atlas"]).includes(location.hash.slice(1)) ? location.hash.slice(1) : "board";
  const titles = { board:["A","FIELD BOARD","現場ボード"],compare:["B","COMPARISON LAB","候補比較台"],atlas:["C","FIELD ATLAS","ゴースト調査図鑑"] };
  const options = (list, val) => list.map(([id, label]) => `<option value="${esc(id)}"${id === val ? " selected" : ""}>${esc(label)}</option>`).join("");
  const activeCount = () => Object.values(s.evidenceStates).filter(v => v !== "unknown").length + s.activeBehaviors.length;
  const modes = [["nightmare","ナイトメア · 証拠2"],["professional","証拠3種類"],["insanity","インサニティ · 証拠1"],["zero","証拠なし"],["custom","カスタム"]];
  const names = {unknown:"未確認",confirmed:"確認",denied:"否定"};
  const evidenceIcons = {dots:"scan-line",emf:"radio",freezing:"thermometer-snowflake",orb:"circle-dot",spiritBox:"audio-lines",ultraviolet:"fingerprint",writing:"notebook-pen"};
  const difficulty = () => `<label class="mode">難易度<select id="difficulty">${options(modes,s.difficulty)}</select></label>${s.difficulty==="custom" ? `<label class="mode">通常証拠数<select id="custom-count">${options([0,1,2,3].map(n=>[String(n),n+"種類"]),String(s.customEvidenceCount))}</select></label>` : ""}`;
  const chips = g => `<div class="chips">${g.evidence.map(id=>`<span>${ev(id).short}${id === g.forced ? "＊" : ""}</span>`).join("")}${g.extraEvidence ? '<span class="extra">＋追加オーブ</span>' : ""}</div>${g.forced ? '<small>＊通常証拠が1種類以上なら必ず出現</small>' : ""}`;
  const summary = (id, label) => `<div class="section-title">${icon(id)}<h2>${label}</h2></div>`;
  const empty = msg => `<p class="empty">${msg}</p>`;
  const bullets = arr => `<ul>${arr.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`;
  function fieldFilters(afterClear = "") {
    const items = inputTab === "evidence" ? E.EVIDENCE.map(e => `<div class="ev-row"${workbench ? ` data-observed="${s.evidenceStates[e.id]}"` : ""}><b>${workbench ? icon(evidenceIcons[e.id]) : ""}${e.label}</b><div class="states" role="group" aria-label="${e.label}">${Object.entries(names).map(([v,label])=>`<button data-e="${e.id}" data-v="${v}" aria-label="${e.label}：${label}" aria-pressed="${s.evidenceStates[e.id]===v}">${label}</button>`).join("")}</div></div>`).join("") : E.BEHAVIOR_FILTERS.map(b=>`<div class="behavior"><label><input type="checkbox" data-behavior="${b.id}" ${s.activeBehaviors.includes(b.id)?"checked":""}>${b.label}</label><details data-fold="b-${b.id}"><summary>判定条件</summary><p>${b.help}</p></details></div>`).join("");
    return `<div class="filters"><div class="tabs">${[["evidence","証拠"],["behavior","行動"]].map(([v,t])=>`<button data-tab="${v}" aria-pressed="${inputTab===v}">${t}</button>`).join("")}</div>${inputTab==="evidence"?'<p class="input-hint">まだ見つからない証拠は「未確認」のまま。</p>':""}<div class="observations">${items}</div><button class="quiet" id="clear" ${activeCount()?"":"disabled"}>${icon("rotate-ccw")}観測をクリア</button>${afterClear}</div>`;
  }
  function lead(kind, remaining) {
    const [letter,en,title] = titles[kind];
    if (workbench) return `<div class="lead"><h1>${title}</h1><div class="lead-side">${kind === "compare" ? `<div class="count"><strong>${remaining}</strong><span>候補</span></div>` : ""}${difficulty()}</div></div>`;
    return `<div class="lead"><div><div class="eyebrow">${published?"":`<b>${letter}</b> `}${en}</div><h1>${title}</h1></div><div class="lead-side">${kind === "atlas" ? '<div class="count"><strong>30</strong><span>収録種</span></div>' : `<div class="count"><strong>${remaining}</strong><span>/ 30 候補</span></div>${difficulty()}`}</div></div>`;
  }
  function stats(g) {
    const f = F.profile(g.id), [lo,hi] = F.range(g.id);
    const val = g.id === "mimic" ? "模倣次第" : [Number(lo.toFixed(3)),Number(hi.toFixed(3))].filter((v,i,a)=>!i || v!==a[0]).join("–");
    return `<dl class="stats"><div><dt>基礎速度の目安</dt><dd>${val} ${g.id !== "mimic" ? "<small>m/s</small>":""}</dd></div><div><dt>継続視認による加速</dt><dd>${F.LOS_LABELS[f.los]}</dd></div></dl>`;
  }
  function pair(g) {
    const [id, cue, check] = pairs[g.id], peer = ghost(id);
    const canCompare = [g.id,id].every(wanted=>current.gs.some(x=>x.id===wanted));
    return `<section class="pair-note"><div class="eyebrow">${icon("arrow-left-right")} 見分け方</div><h3>${g.name}と${peer.name}</h3><p><strong>${esc(cue)}</strong></p><p>${esc(check)}</p><div class="pair-actions">${canCompare?`<button class="command" data-pair="${g.id}">${icon("columns-3")}2体を比較する</button>`:""}<a href="${W.source(id)}" target="_blank" rel="noopener">比較相手のWiki：${peer.name} ↗</a></div></section>`;
  }
  function article(g, atlas) {
    if (!g) return empty("候補がありません。観測条件を見直してください。");
    const w = W.GHOSTS[g.id], d = W.DETAILS[g.id];
    return `<article class="record" id="record" tabindex="-1"><header class="record-head">${workbench ? '<p class="record-label">選択中の記録</p>' : `<div class="eyebrow">GHOST FILE <b>${fileNo(g)} / 30</b></div>`}<h2>${g.name}</h2><div class="en">${g.english}</div><p class="dek">${esc(g.summary)}。</p>${chips(g)}</header>${stats(g)}
    <section class="focus-note"><h3>${icon("scan-line")}まず確かめること</h3><p>${esc(W.focusFor(g,E.getEvidenceCount(s)))}</p></section>${pair(g)}
    <div class="entries">${W.DETAIL_SECTIONS.map(sec=>atlas ? `<section><h3>${sec.label}</h3>${bullets(d[sec.id])}</section>` : `<details data-fold="rec-${g.id}-${sec.id}"><summary>${sec.label}</summary>${bullets(d[sec.id])}</details>`).join("")}<section><h3>足音と誤認しやすい点</h3>${bullets([F.profile(g.id).trait,w.caution])}</section></div><a class="source" href="${W.source(g.id)}" target="_blank" rel="noopener">日本語Wiki：${g.name} ↗</a></article>`;
  }
  function searchBox() { return `<label class="search">${icon("search")}<input id="query" type="search" placeholder="和名・英名で検索" aria-label="ゴーストを検索" value="${esc(query)}"></label>`; }
  function list(gs,id) {
    const q = query.trim().toLowerCase();
    const rows = gs.filter(g=>[g.name,g.english].some(n=>n.toLowerCase().includes(q)));
    return rows.length ? rows.map(g=>`<button class="list-item" data-ghost="${g.id}" aria-pressed="${g.id===id}">${workbench ? "" : `<span>${fileNo(g)}</span>`}<b>${g.name}</b>${icon(g.id===id && workbench ? "check" : "chevron-right")}</button>`).join("") : empty(gs.length ? "該当する名前がありません。" : workbench ? "証拠や行動の観測を見直してください。" : "該当する名前がありません。");
  }
  function recommendation() {
    const a = window.PhasmoAdvice.buildAdvice(s), next = a.stage==="evidence" ? a.evidenceChecks[0] : a.behaviorChecks[0];
    const hint = next ? `${next.label}（確認できた場合：${next.count}候補）` : a.steps[0]?.text || a.message;
    return `<aside class="advice"><div class="eyebrow">${icon("radar")} 次の調査</div><strong>${a.heading}</strong><p>${hint}</p></aside>`;
  }
  const checklist = () => checks?.build(s, checkLog.filter(item => item.deferred).map(item => item.step.id));
  const ghostNames = gs => gs.map(g => esc(g.name)).join("・");
  function checklistView() {
    const plan = checklist();
    if (!plan) return recommendation();
    const [step,...next] = plan.steps;
    const count = plan.candidates.length;
    const history = checkLog.length ? `<details class="check-history" data-fold="check-history"><summary>調査履歴（${checkLog.length}件）</summary><ul>${checkLog.map(({step,deferred}) => `<li><b>${deferred?"保留":step.kind==="hint"?"参考":"確認"}</b> ${esc(step.label)}</li>`).join("")}</ul></details>` : "";
    const buttons = `${checkLog.length ? `<button type="button" class="quiet" data-check="undo">${icon("rotate-ccw")}直前を取り消す</button>` : ""}${plan.deferredCount ? `<button type="button" class="quiet" data-check="restore">保留を再表示（${plan.deferredCount}）</button>` : ""}`;
    let content;
    if (step) {
      const type = step.kind==="evidence" ? (step.id === "orb" ? "ミミックの追加オーブ確認" : "ミミックの証拠確認") : step.hunt ? "ハントの観測" : "ハント外の観測";
      const outcome = step.kind==="hint" ? `<b>参考：${ghostNames(step.targets)}</b><br>候補は除外しません。` : `<b>確認できた場合：${count} → ${step.after.length}候補</b><br>${ghostNames(step.after)}`;
      content = `<div class="check-current"><span class="check-type">${type}${step.kind==="hint"?"・参考":""}</span><h3>${esc(step.label)}</h3><p>${esc(step.method)}</p>${step.hunt ? "<p>すでに起きたハントの記録を使えます。確認だけのためにハントを起こす必要はありません。</p>" : ""}<p class="check-outcome">${outcome}</p><div class="check-actions"><button type="button" class="command" data-check="record">${icon("check")}${step.kind==="hint"?"参考として記録":"確認できた"}</button><button type="button" class="command" data-check="defer">${icon("arrow-right")}未確認・次へ</button></div></div>`;
      if (next.length) content += `<details data-fold="check-upcoming"><summary>ほかの確認項目（${next.length}件）</summary><ol>${next.map(item=>`<li>${esc(item.label)}</li>`).join("")}</ol></details>`;
    } else if (count === 1) {
      content = `<p><strong>入力条件に一致：${ghostNames(plan.candidates)}</strong></p><p>候補は1種類です。選択した証拠と観測の取り違えがないかを確認してください。</p>`;
    } else if (count === 0) {
      content = `<p><strong>入力条件に一致する候補がありません。</strong></p><p>証拠や行動を見直し、不確かな項目は未確認に戻してください。</p>`;
    } else {
      content = `<p><strong>${plan.deferredCount ? "すべての確認項目を保留中" : "これ以上、自動で絞り込める確認項目はありません。"}</strong></p><p>未確認の項目だけでは候補を除外できません。残った候補の特徴を比較してください。</p>`;
    }
    return `<section class="checklist" aria-labelledby="hunt-checks"><div class="section-title">${icon("list-ordered")}<h2 id="hunt-checks" tabindex="-1">調査チェックシート</h2></div>${workbench ? "" : `<p class="check-evidence">${plan.confirmed.map(id=>ev(id).short).join(" ＋ ")} <span>／ 残り${count}候補</span></p>`}${content}${history}<div class="check-tools">${buttons}${count>1 ? '<a href="#compare">候補を比較する</a>' : ""}</div></section>`;
  }
  function board(gs, g) {
    if (workbench) return workbenchBoard(gs,g);
    return `${lead("board",gs.length)}<div class="shortcuts"><button class="command" data-jump="roster">${icon("list-ordered")}候補一覧へ</button>${g?`<button class="command" data-jump="record">${icon("book-open")}${g.name}の詳細へ</button>`:""}</div><div class="board-grid"><section class="inputs">${summary("notebook-pen","観測ログ")}${fieldFilters()}${checklistView()}</section><section class="roster" id="roster" tabindex="-1">${summary("list-ordered","残りの候補")}${searchBox()}<div class="list" id="list">${list(gs,g?.id)}</div></section><div class="reading">${article(g,false)}</div></div>`;
  }
  function workbenchBoard(gs, g) {
    const confirmed = E.EVIDENCE.filter(e=>s.evidenceStates[e.id]==="confirmed");
    const signals = confirmed.map(e=>`<li>${icon(evidenceIcons[e.id])}${e.label}</li>`).join("");
    const shortcut = (target, label) => `<button class="command" data-jump="${target}">${label}</button>`;
    const next = checks?.available(s) ? `<button class="command bench-next" data-jump="hunt-checks">チェックシートへ${icon("chevron-right")}</button>` : "";
    return `${lead("board",gs.length)}<div class="shortcuts">${shortcut("roster","候補一覧へ")}${g?shortcut("record","選択中の記録へ"):""}</div>
      <div class="bench-grid routing">
        <section class="inputs"><div class="input-heading">${summary("notebook-pen","観測入力")}<div class="bench-signals" aria-labelledby="signals-title"><h2 id="signals-title">確定した証拠</h2>${signals ? `<ul>${signals}</ul>` : '<p>なし</p>'}</div></div>${fieldFilters(next)}</section>
          <section class="roster" id="roster" tabindex="-1">
            <div class="bench-roster-head">${summary("list-ordered","残りの候補")}<span class="count"><strong>${gs.length}</strong><span>種類</span></span></div>
            ${searchBox()}<div class="list" id="list">${list(gs,g?.id)}</div>
          </section>
        <div class="bench-center"><div class="bench-action">${checklistView()}</div><div class="reading">${article(g,false)}</div></div>
      </div>`;
  }
  function atlas() {
    const g = ghost(selected);
    return `${lead("atlas")}<div class="atlas-grid"><aside class="atlas-index">${summary("book-open","収録ゴースト")}${searchBox()}<div class="list" id="list">${list(E.GHOSTS,g.id)}</div></aside>${article(g,true)}</div>`;
  }
  const row = (label, cells) => `<tr><th scope="row">${label}</th>${cells.map(c=>`<td>${c}</td>`).join("")}</tr>`;
  function cadence(g) {
    const f = F.profile(g.id), scene = F.scenario(g.id,scenarios[g.id]);
    const marks = F.steps(scene,{seconds:6}).map(t=>`<line x1="${(t*50).toFixed(2)}" x2="${(t*50).toFixed(2)}" y1="3" y2="20"/>`).join("");
    return `<label class="scene">速度条件<select data-scene="${g.id}">${options(f.scenarios.map(i=>[i.id,i.label]),scene.id)}</select></label><svg class="cadence" viewBox="0 0 300 24" preserveAspectRatio="none" role="img" aria-label="6秒間の足音間隔の目安">${marks}</svg><small>${scene.base.toFixed(2)} m/s · 視認加速なしの試聴例</small>`;
  }
  function compare(gs, a, b) {
    const toggle = `<button id="toggle-filters" class="command" aria-expanded="${filtersOpen}">${icon("notebook-pen")}観測条件（${activeCount()}）</button>`;
    const drawer = `<div class="compare-tools">${toggle}<span>速度設定100% ／ イベント補正なし</span></div>${filtersOpen ? fieldFilters() : ""}`;
    if (!gs.length) return lead("compare",0)+drawer+recommendation();
    const group = [a,b].filter(Boolean);
    const chooser = (g,i) => `<div><label><span class="eyebrow">候補 ${i?"B":"A"}</span><select id="pick-${i}" aria-label="比較する候補${i?"B":"A"}">${options(gs.filter(x=>i===0 || x.id!==a.id).map(x=>[x.id,x.name]),g.id)}</select></label><div class="en">${g.english}</div></div>`;
    const legacyRows = () => [
      row("主な特徴",group.map(g=>`<strong>${g.summary}</strong>`)),
      row("証拠構成",group.map(chips)),row("足音・視認加速",group.map(g=>stats(g)+`<p>${F.profile(g.id).trait}</p>`)),
      row("足音の試聴",group.map(cadence)),
      row("最初に見る点",group.map(g=>esc(W.focusFor(g,E.getEvidenceCount(s))))),
      ...W.DETAIL_SECTIONS.map(sec=>row(sec.label,group.map(g=>bullets(W.DETAILS[g.id][sec.id])))),
      row("誤認に注意",group.map(g=>W.GHOSTS[g.id].caution)),
      row("個別資料",group.map(g=>`<a href="${W.source(g.id)}" target="_blank" rel="noopener">${g.name}のWiki ↗</a>`)),
    ].join("");
    const pairText = b && (pairs[a.id][0]===b.id ? pairs[a.id][2] : pairs[b.id][0]===a.id ? pairs[b.id][2] : "");
    if (workbench) {
      const header = `<thead><tr><th scope="col">観察項目</th>${group.map((g,i)=>`<th scope="col"><b class="channel">${i?"B":"A"}</b>${g.name}</th>`).join("")}</tr></thead>`;
      const primary = [
        row("最初に見る点",group.map(g=>`<strong>${esc(W.focusFor(g,E.getEvidenceCount(s)))}</strong>`)),
        row("主な特徴",group.map(g=>esc(g.summary))),
        row("足音・視認加速",group.map(g=>stats(g)+`<p>${esc(F.profile(g.id).trait)}</p>`)),
        row("足音の試聴",group.map(cadence)),row("証拠構成",group.map(chips))
      ].join("");
      const extra = W.DETAIL_SECTIONS.map(sec=>row(sec.label,group.map(g=>bullets(W.DETAILS[g.id][sec.id])))).join("")+
        row("誤認に注意",group.map(g=>esc(W.GHOSTS[g.id].caution)))+
        row("個別資料",group.map(g=>`<a href="${W.source(g.id)}" target="_blank" rel="noopener">${g.name}のWiki</a>`));
      return lead("compare",gs.length)+drawer+`<section class="bench-compare" aria-label="候補の対照表"><div class="picks">${group.map(chooser).join("")}</div>${b?"":empty("候補は1体です。単独で表示しています。")}${pairText?`<p class="pair-strip"><b>見分け方</b>${esc(pairText)}</p>`:""}<table>${header}<tbody>${primary}</tbody></table><div class="listen"><div><b>${icon("headphones")} 足音の聴き比べ</b><small>合成音・各6秒</small></div><div class="listen-tools"><button class="command" id="play">${icon("play")}${b?"A → B で試聴":"A を試聴"}</button>${published?'<a data-stride href="./stride.html">足音比較譜を開く</a>':""}</div></div><details class="compare-more" data-fold="compare-details"><summary>詳細な特徴・誤認しやすい点</summary><table>${header}<tbody>${extra}</tbody></table></details></section>`;
    }
    return lead("compare",gs.length)+drawer+`<div class="picks">${group.map(chooser).join("")}</div><div class="listen"><div><b>${icon("headphones")} 足音の聴き比べ</b><small>合成音・各6秒</small></div><button class="command" id="play">${icon("play")}${b?"A → B で試聴":"A を試聴"}</button></div>${b?"":empty("残り1候補のため、単独で表示しています。")}${pairText ? `<p class="pair-strip"><b>見分け方</b> ${pairText}</p>` : ""}<table><thead><tr><th scope="col">比較項目</th>${group.map(g=>`<th scope="col">${g.name}</th>`).join("")}</tr></thead><tbody>${legacyRows()}</tbody></table>`;
  }
  function setPlaying(on) {
    playing = on;
    const btn = document.querySelector("#play");
    if (btn) btn.innerHTML = on ? icon("square")+"停止" : icon("play")+(current.b?"A → B で試聴":"A を試聴");
  }
  let current = {};
  function render() {
    audio.stop();
    const focus = document.activeElement;
    const fold = new Set([...main.querySelectorAll("details[open]")].map(el=>el.dataset.fold));
    const oldScroll = main.querySelector("#list")?.scrollTop || 0;
    const obsScroll = main.querySelector(".observations")?.scrollTop || 0;
    const k = view(), gs = E.analyze(s).filter(r=>r.ok).map(r=>r.ghost);
    const a = gs.find(g=>g.id===selected) || gs[0];
    const b = gs.find(g=>g.id===other && g!==a) || gs.find(g=>g.id===pairs[a?.id]?.[0]) || gs.find(g=>g!==a);
    current = {gs,a,b};
    document.body.dataset.view = k;
    document.title = titles[k][2]+" | Phasmophobia 調査室";
    document.querySelectorAll("nav a").forEach(link=>{ if(link.hash==="#"+k) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current"); });
    main.innerHTML = k==="board" ? board(gs,a) : k==="compare" ? compare(gs,a,b) : atlas();
    if (published) {
      const params = new URLSearchParams();
      [a,b].forEach((g,i)=>{if(!g)return;const lane=i?"B":"A";params.set(lane,g.id);if(k==="compare")params.set("scene"+lane,F.scenario(g.id,scenarios[g.id]).id);});
      document.querySelectorAll("[data-stride]").forEach(link=>link.href="./stride.html"+(params.size?"?"+params:""));
    }
    main.querySelectorAll("details").forEach(el=>{ if(fold.has(el.dataset.fold)) el.open=true; });
    const roster = main.querySelector("#list"); if(roster) roster.scrollTop=oldScroll;
    const obs=main.querySelector(".observations"); if(obs) obs.scrollTop=obsScroll;
    if(focus && focus!==document.body && !focus.isConnected){
      const match = [...main.querySelectorAll("button,input,select")].find(el=>focus.id ? el.id===focus.id : Object.keys(focus.dataset).length && Object.keys(focus.dataset).every(key=>el.dataset[key]===focus.dataset[key]));
      match?.focus({preventScroll:true});
    }
  }
  function save(keepChecks = false) {
    if (!keepChecks) checkLog = [];
    S.writeStorage(storage,s,key); render(); status.textContent=`残り${current.gs.length}候補`;
  }
  function checklistAction(action) {
    const plan = checklist();
    if (!plan) return;
    if (action === "restore") {
      checkLog = checkLog.filter(item => !item.deferred);
      render();
    } else if (action === "undo") {
      const last = checkLog.pop();
      if (!last) return;
      if (last.deferred) render();
      else {
        if (last.step.kind === "evidence") s.evidenceStates[last.step.id] = "unknown";
        else s.activeBehaviors = s.activeBehaviors.filter(id => id !== last.step.id);
        save(true);
      }
    } else if (plan.steps.length) {
      const step = plan.steps[0];
      const deferred = action === "defer";
      checkLog.push({step,deferred});
      if (deferred) {
        render();
        status.textContent = "保留しました。候補は変わりません。";
      } else {
        s = checks.withCheck(s,step);
        save(true);
      }
    }
    document.querySelector("#hunt-checks")?.focus();
  }
  function select(id) {
    selected=id;
    if(published || workbench){s.selectedGhost=id;S.writeStorage(storage,s,key);}
  }
  main.addEventListener("input", e=>{
    if(e.target.id!=="query")return;
    query=e.target.value;
    const atlasView=view()==="atlas";
    main.querySelector("#list").innerHTML=list(atlasView?E.GHOSTS:current.gs,atlasView?selected:current.a?.id);
  });
  main.addEventListener("change",e=>{
    const el=e.target;
    if(el.id==="difficulty"){s.difficulty=el.value;save();}
    else if(el.id==="custom-count"){s.customEvidenceCount=Number(el.value);save();}
    else if(el.dataset.behavior){s.activeBehaviors=el.checked?[...s.activeBehaviors,el.dataset.behavior]:s.activeBehaviors.filter(v=>v!==el.dataset.behavior);save();}
    else if(el.id==="pick-0"){if(el.value===current.b?.id)other=current.a.id;select(el.value);render();}
    else if(el.id==="pick-1"){other=el.value;render();}
    else if(el.dataset.scene){scenarios[el.dataset.scene]=el.value;render();}
  });
  main.addEventListener("click",async e=>{
    const el=e.target.closest("button");if(!el)return;
    if(el.dataset.check){checklistAction(el.dataset.check);}
    else if(el.dataset.e){if(s.evidenceStates[el.dataset.e]!==el.dataset.v){S.setEvidence(s,el.dataset.e,el.dataset.v);save();}}
    else if(el.dataset.tab){inputTab=el.dataset.tab;render();}
    else if(el.dataset.ghost){select(el.dataset.ghost);render();if(matchMedia(workbench ? "(max-width: 1050px)" : "(max-width: 850px)").matches){const record=document.querySelector("#record");record?.focus({preventScroll:true});record?.scrollIntoView({block:"start"});}}
    else if(el.dataset.pair){select(el.dataset.pair);other=pairs[selected][0];location.hash="compare";}
    else if(el.dataset.jump){const target=document.getElementById(el.dataset.jump);target.focus({preventScroll:true});target.scrollIntoView({block:"start"});}
    else if(el.id==="toggle-filters"){filtersOpen=!filtersOpen;render();}
    else if(el.id==="clear"){s.evidenceStates=S.createState().evidenceStates;s.activeBehaviors=[];save();}
    else if(el.id==="play"){
      if(playing){audio.stop();return;}
      try{const ok=await audio.play([current.a,current.b].filter(Boolean).map((g,i)=>({lane:i?"B":"A",scenario:F.scenario(g.id,scenarios[g.id]),seconds:6,scale:1,accelerate:false})));if(ok)setPlaying(true);}
      catch{status.textContent="音声を再生できません。速度条件と足音の間隔図で比較できます。";el.textContent="再生できません：再試行";}
    }
  });
  function jumpToChecklist() {
    if (location.hash !== "#hunt-checks") return;
    document.querySelector("#hunt-checks")?.focus();
  }
  window.addEventListener("hashchange",()=>{query="";render();window.scrollTo(0,0);jumpToChecklist();});
  document.querySelector(".skip").addEventListener("click",e=>{e.preventDefault();main.focus();});
  function syncSaved() { s=restore(); checkLog=[]; if(published || workbench)selected=s.selectedGhost; render(); }
  window.addEventListener("pageshow",e=>{if(e.persisted)syncSaved();jumpToChecklist();});
  window.addEventListener("storage",e=>{if(e.key===key || e.key===null)syncSaved();});
  window.addEventListener("pagehide",()=>audio.stop());
  if (published) window.addEventListener("phasmo-design-change",()=>{
    workbench = document.documentElement.dataset.design === "workbench";
    render();
  });
  render();
})();
