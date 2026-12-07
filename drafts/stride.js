(() => {
  "use strict";
  const E = window.PhasmoTool, S = window.PhasmoConceptState, F = window.PhasmoFootsteps;
  window.removeEventListener("DOMContentLoaded", E.init);
  const $ = (id) => document.getElementById(id);
  let storage;
  try { storage = window.localStorage; } catch { /* Storage is optional. */ }
  const key = "phasmo-stride-listening-v1", themeKey = "phasmo-workbench-theme";
  const readCase = () => S.readStorage(storage, S.DOSSIER_KEY, [S.LEGACY_KEY,S.STORAGE_KEY]);
  const state = readCase();
  const laneKeys = ["footA","footB","footScenarioA","footScenarioB","footAccelerateA","footAccelerateB"];
  const prefs = S.readStorage(storage,key);
  for (const k of laneKeys) state[k] = prefs[k];
  function syncObservations(saved) {
    for (const k of ["difficulty","customEvidenceCount","evidenceStates","activeBehaviors"]) state[k] = saved[k];
  }
  function editCase(edit) {
    player.stop();
    const fresh = readCase();
    edit(fresh);
    if (S.writeStorage(storage, fresh, S.DOSSIER_KEY)) syncObservations(fresh);
    else edit(state);
    render();
  }
  const num = (n) => Number(n.toFixed(3));
  const pct = (n) => num(n / 3 * 100) + "%";
  const icon = (id) => '<img alt="" src="./assets/' + id + '.svg">';
  const option = (id, label) => '<option value="' + id + '">' + label + '</option>';
  const evIcons = ["scan-line", "radio", "thermometer-snowflake", "circle-dot", "audio-lines", "fingerprint", "notebook-pen"];
  let candidates = [], expanded = "", playing = false;
  const lanes = ["A", "B"];
  const laneId = (lane) => state["foot" + lane];
  const setLane = (lane, id) => {
    if (laneId(lane) !== id) {
      state["foot" + lane] = id;
      state["footScenario" + lane] = "";
      state["footAccelerate" + lane] = false;
    }
  };
  function assign(lane, id) {
    const other = lane === "A" ? "B" : "A";
    if (id === laneId(other)) setLane(other, laneId(lane));
    setLane(lane, id);
  }
  const scene = (lane) => F.scenario(laneId(lane), state["footScenario" + lane]);
  const player = window.PhasmoFootstepAudio.createPlayer({
    createContext: () => new (window.AudioContext || window.webkitAudioContext)(),
    onStatus(status) {
      playing = Boolean(status);
      const message = status && status.lane !== "gap" ? status.lane + " を再生中" : "";
      if ($("audio-status").textContent !== message) $("audio-status").textContent = message;
      for (const el of $("lanes").children) {
        el.classList.toggle("playing", el.dataset.lane === status?.lane);
      }
      updatePlay();
    }
  });
  function updatePlay() {
    const n = Math.min(2, candidates.length);
    const label = playing ? "停止" : n === 2 ? "A → B の順に再生" : "A を再生";
    if ($("play").textContent !== label) $("play").innerHTML = icon(playing ? "square" : "play") + label;
    $("play").disabled = !n;
  }
  function reconcile() {
    const ids = candidates.map(g => g.id);
    for (const lane of lanes) {
      if (ids.includes(laneId(lane))) continue;
      const other = laneId(lane === "A" ? "B" : "A");
      const next = ids.find(id => id !== other) || (lane === "A" ? ids[0] : "") || "";
      setLane(lane, next);
    }
    if (laneId("A") === laneId("B")) setLane("B", ids.find(id => id !== laneId("A")) || "");
  }
  function drawEvidence() {
    $("custom-wrap").hidden = state.difficulty !== "custom";
    $("custom").value = state.customEvidenceCount;
    $("difficulty").value = state.difficulty;
    $("evidences").innerHTML = E.EVIDENCE.map((e, i) => {
      const yes = state.evidenceStates[e.id] === "confirmed";
      return '<button id="ev-' + e.id + '" data-ev="' + e.id + '" aria-pressed="' + yes + '" aria-label="' + e.label + '">' + icon(evIcons[i]) + '<span>' + e.short + '</span><i aria-hidden="true">' + (yes ? "✓" : "+") + '</i></button>';
    }).join("");
    const denied = E.EVIDENCE.filter(e=>state.evidenceStates[e.id]==="denied").map(e=>e.short);
    const constraints = [denied.length ? "否定した証拠：" + denied.join("、") : "", state.activeBehaviors.length ? "行動の記録：" + state.activeBehaviors.length + "件" : ""].filter(Boolean);
    $("constraints").textContent = constraints.join(" ／ ");
    $("constraints").hidden = !constraints.length;
    for (const e of E.EVIDENCE.filter(e=>state.evidenceStates[e.id]==="denied")) {
      const btn = $("ev-" + e.id); btn.dataset.denied = "true"; btn.setAttribute("aria-label",e.label + "：否定。押すと確認に変更"); btn.lastElementChild.textContent = "×";
    }
  }
  function drawRows() {
    const sorted = [...candidates];
    const span = (g) => F.range(g.id)[1] - F.range(g.id)[0];
    sorted.sort((a, b) => ($("sort").value === "range" ? Number(a.id === "mimic") - Number(b.id === "mimic") || span(b) - span(a) : 0) || a.name.localeCompare(b.name, "ja"));
    $("count").textContent = sorted.length + "体";
    $("empty").hidden = Boolean(sorted.length);
    $("rows").innerHTML = sorted.map(g => {
      const [lo, hi] = F.range(g.id), p = F.profile(g.id), mimic = g.id === "mimic";
      const value = mimic ? "模倣次第" : lo === hi ? num(lo) : num(lo) + " – " + num(hi);
      const plot = mimic ? "" : '<i class="' + (lo === hi ? "mark" : "range") + '" style="--left:' + pct(lo) + ';--width:' + pct(hi-lo) + '"></i>';
      const open = expanded === g.id;
      const current = lanes.find(l => laneId(l) === g.id);
      const tag = current ? '<span class="chip" aria-label="試聴 ' + current + '">' + current + '</span>' : "";
      const choices = open ? lanes.filter(l => laneId(l)).map(l => '<button id="use-' + l + '" data-use="' + l + '" aria-pressed="' + (current === l) + '">試聴 ' + l + ' に設定</button>').join("") : "";
      return '<tr><th scope="row"><button class="ghost" id="g-' + g.id + '" data-open="' + g.id + '" aria-expanded="' + open + '">' + icon("chevron-right") + '<span>' + g.name + '</span>' + tag + '</button></th><td><div class="track" aria-hidden="true">' + plot + '</div><span class="measure">' + value + '</span></td><td>' + F.LOS_LABELS[p.los] + '</td></tr>' +
        (open ? '<tr class="detail"><td colspan="3"><p>' + p.trait + '</p><div class="assign">' + choices + '<a href="#listen">聴き比べへ</a></div></td></tr>' : "");
    }).join("");
  }
  function drawLanes() {
    $("lanes").innerHTML = lanes.filter(l => laneId(l)).map(l => {
      const id = laneId(l), p = F.profile(id), sample = scene(l);
      const accel = sample.bonus > 0 && state["footAccelerate" + l];
      const beats = F.steps(sample, {seconds: 6, accelerate: accel}).map(t => '<i style="left:' + num(t / 6 * 100) + '%"></i>').join("");
      return '<section class="lane" data-lane="' + l + '" aria-label="試聴 ' + l + '"><div class="lane-head"><b>' + l + '</b><select id="ghost-' + l + '" aria-label="' + l + ' のゴースト">' + candidates.map(x => option(x.id, x.name)).join("") + '</select></div>' +
        '<div class="scoreline" aria-hidden="true">' + beats + '</div><div class="time"><span>0秒</span><strong>' + num(sample.base) + (accel ? ' → ' + num(F.speedAt(sample, 6, true)) : '') + ' m/s</strong><span>6秒</span></div>' +
        '<label class="scene">条件 <select id="scene-' + l + '" aria-label="' + l + ' の条件">' + p.scenarios.map(x => option(x.id, x.label)).join("") + '</select></label>' +
        (sample.bonus > 0 ? '<label class="accel"><input id="accel-' + l + '" type="checkbox"' + (accel ? ' checked' : '') + '>継続視認で加速</label>' : '') +
        '<p class="trait">' + p.trait + '</p>' + (p.note ? '<details><summary>試聴の補足</summary><p>' + p.note + '</p></details>' : '') + '</section>';
    }).join("") || '<p class="no-lane">試聴できる候補がありません。</p>';
    for (const l of lanes.filter(l => laneId(l))) {
      $("ghost-" + l).value = laneId(l);
      $("scene-" + l).value = scene(l).id;
    }
    updatePlay();
  }
  function render() {
    const focus = document.activeElement?.id;
    candidates = E.analyze(state).filter(r => r.ok).map(r => r.ghost);
    reconcile(); drawEvidence(); drawRows(); drawLanes();
    try { storage?.setItem(key,JSON.stringify(Object.fromEntries(laneKeys.map(k=>[k,state[k]])))); } catch { /* Optional. */ }
    const params = new URLSearchParams();
    for (const l of lanes.filter(l=>laneId(l))) { params.set(l,laneId(l)); params.set("scene"+l,scene(l).id); }
    document.querySelectorAll("[data-return]").forEach(a=>a.href="./index.html"+(params.size?"?"+params:"")+"#compare");
    if (focus && document.activeElement === document.body) $(focus)?.focus({preventScroll:true});
  }
  function theme(value) {
    document.documentElement.dataset.theme = value;
    document.documentElement.style.colorScheme = value === "system" ? "light dark" : value;
    $("theme").value = value;
  }
  let savedTheme;
  try { savedTheme = storage?.getItem(themeKey); } catch { /* Private session. */ }
  theme(["light", "dark"].includes(savedTheme) ? savedTheme : "system");
  $("theme").onchange = e => {
    theme(e.target.value);
    try { storage?.setItem(themeKey, e.target.value); } catch { /* Private session. */ }
  };
  $("difficulty").innerHTML = Object.entries(S.difficultyLabels).map(([id, label]) => option(id, label)).join("");
  $("difficulty").onchange = e => editCase(s=>{s.difficulty=e.target.value;});
  $("custom").onchange = e => editCase(s=>{s.customEvidenceCount=Number(e.target.value);});
  $("sort").onchange = drawRows;
  $("evidences").onclick = e => {
    const id = e.target.closest("[data-ev]")?.dataset.ev;
    if (!id) return;
    editCase(s=>S.setEvidence(s,id,s.evidenceStates[id]==="confirmed"?"unknown":"confirmed"));
  };
  $("clear").onclick = () => {
    editCase(s=>{s.evidenceStates=S.createState().evidenceStates;}); $("ev-dots").focus();
  };
  $("rows").onclick = e => {
    const lane = e.target.closest("[data-use]")?.dataset.use;
    if (lane && expanded) { player.stop(); assign(lane, expanded); render(); return; }
    const id = e.target.closest("[data-open]")?.dataset.open;
    if (id) { expanded = expanded === id ? "" : id; drawRows(); $("g-" + id).focus({preventScroll:true}); }
  };
  $("lanes").onchange = e => {
    const [cmd, l] = e.target.id.split("-");
    if (!lanes.includes(l)) return;
    player.stop();
    if (cmd === "ghost") {
      assign(l, e.target.value);
    } else if (cmd === "scene") state["footScenario" + l] = e.target.value;
    else if (cmd === "accel") state["footAccelerate" + l] = e.target.checked;
    render();
  };
  $("play").onclick = async () => {
    if (playing) { player.stop(); return; }
    const plans = lanes.filter(l => laneId(l)).map(l => ({lane:l, scenario:scene(l), seconds:6, accelerate:scene(l).bonus > 0 && state["footAccelerate" + l]}));
    try { await player.play(plans); } catch { $("audio-status").textContent = "音声を再生できません。ブラウザの音声設定を確認してください。"; }
  };
  window.addEventListener("pagehide", () => player.stop());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)player.stop();});
  function refresh() { player.stop(); syncObservations(readCase()); render(); }
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
  window.addEventListener("storage",e=>{if(e.key===S.DOSSIER_KEY || e.key===null)refresh();});
  if (!storage || !storageKeyExists()) { setLane("A", "revenant"); setLane("B", "spirit"); }
  function storageKeyExists() { try { return Boolean(storage.getItem(key)); } catch { return false; } }
  const params = new URLSearchParams(location.search);
  for (const l of lanes) {
    const id=params.get(l);
    if (E.GHOSTS.some(g=>g.id===id)) {
      setLane(l,id);
      if (params.has("scene"+l)) state["footScenario"+l]=F.scenario(id,params.get("scene"+l)).id;
    }
  }
  if (params.has("A") && location.protocol.startsWith("http")) history.replaceState(null,"",location.pathname+location.hash);
  render();
})();
