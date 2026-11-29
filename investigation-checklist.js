(function register(factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory(require("./app.js"));
  else window.PhasmoChecklist = factory(window.PhasmoTool);
})(function checklistFactory(engine) {
  "use strict";
  const huntRelated = new Set(["aswangHide", "dayanMotion", "kormosAudio", "obakePrint", "mylingQuiet", "onryoFlame", "obamboPhase", "demonEarly", "incenseBefore180", "spiritSmudge", "oniVisible", "raijuElectronics", "hantuCold"]);
  const setup = ["maleName", "obakeUv", "goryoDots", "phantomPhoto", "polterThrow", "bansheeScream", "saltStepped", "breakerOn", "breakerOff", "lightOn", "wraithSalt", "galluProtect"];
  const extraMethods = {
    orb: "活動部屋をビデオカメラのナイトビジョンで複数の角度から確認します。雪や反射と区別し、先に確定した2種類とは別のオーブを確認してください。",
    freezing: "温度計で確認します。Tier Iは0°C未満、Tier II・IIIは1°C未満が目安です。白い息だけでは確定にしません。",
    spiritBox: "部屋の照明を消し、活動地点の近くで質問します。一人での応答条件と音声認識の設定にも注意してください。",
    ultraviolet: "ゴーストが触れたドアやスイッチを直後にUVライトで照らし、指紋を確認します。触れていない場所の跡とは区別します。",
  };
  const confirmedIds = state => engine.EVIDENCE.filter(e => state.evidenceStates[e.id] === "confirmed").map(e => e.id);
  const available = state => engine.getEvidenceCount(state) === 2 && confirmedIds(state).length >= 2;
  const names = results => results.map(r => r.ghost);
  const survivors = state => engine.analyze(state).filter(r => r.ok);
  const withCheck = (state, check) => check.kind === "evidence"
    ? { ...state, evidenceStates: { ...state.evidenceStates, [check.id]: "confirmed" } }
    : { ...state, activeBehaviors: [...state.activeBehaviors, check.id] };

  function build(state, deferred = []) {
    if (!available(state)) return null;
    const confirmed = confirmedIds(state);
    const current = survivors(state);
    const candidates = names(current);
    const ids = new Set(candidates.map(g => g.id));
    const steps = [];
    if (candidates.length < 2) return { confirmed, candidates, steps, deferredCount: 0 };

    // Only an engine-valid third evidence can be recommended in a two-evidence contract.
    if (confirmed.length === 2 && ids.has("mimic")) {
      for (const item of engine.EVIDENCE) {
        if (state.evidenceStates[item.id] !== "unknown" || !Object.hasOwn(extraMethods, item.id)) continue;
        const check = { id: item.id, kind: "evidence" };
        const after = names(survivors(withCheck(state, check)));
        if (!after.some(g => g.id === "mimic") || after.length >= candidates.length) continue;
        steps.push({ ...check, label: `3つ目の証拠：${item.label}`, method: extraMethods[item.id], after, priority: 0, order: 0 });
      }
    }

    for (const filter of engine.BEHAVIOR_FILTERS) {
      if (filter.id === "mimicOrb" || state.activeBehaviors.includes(filter.id)) continue;
      const hint = filter.mode === "hint";
      const targets = candidates.filter(g => filter.ghosts.includes(g.id));
      if (!targets.length) continue;
      const check = { id: filter.id, kind: hint ? "hint" : "behavior" };
      const after = names(survivors(withCheck(state, check)));
      if (!after.length || (!hint && after.length >= candidates.length)) continue;
      const hunt = huntRelated.has(filter.id);
      const order = setup.indexOf(filter.id);
      steps.push({ ...check, label: filter.label, method: filter.help, after, targets, hunt, order: order < 0 ? setup.length : order, priority: hunt ? (hint ? 4 : 3) : (hint ? 2 : 1) });
    }
    steps.sort((a, b) => a.priority - b.priority || a.after.length - b.after.length || a.order - b.order);
    const held = new Set(deferred);
    const ready = steps.filter(step => !held.has(step.id));
    return { confirmed, candidates, steps: ready, deferredCount: steps.length - ready.length };
  }

  return { available, build, withCheck };
});
