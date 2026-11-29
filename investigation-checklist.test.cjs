const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("./app.js");
const { createState } = require("./concept-state.js");
const { available, build, withCheck } = require("./investigation-checklist.js");

function contract(...ids) {
  const state = createState();
  for (const id of ids) state.evidenceStates[id] = "confirmed";
  return state;
}
const ids = ghosts => ghosts.map(g => g.id).sort();
const results = state => engine.analyze(state).filter(r => r.ok).map(r => r.ghost);

test("a two-evidence contract needs two confirmed observations", () => {
  assert.equal(build(contract("dots")), null);
  const state = contract("dots", "emf");
  assert.equal(available(state), true);
  state.difficulty = "professional";
  assert.equal(build(state), null);
  state.difficulty = "custom";
  state.customEvidenceCount = 2;
  assert.ok(build(state));
  state.customEvidenceCount = 1;
  assert.equal(build(state), null);
});

test("all 21 evidence pairs offer a first check and match the engine for every predicted result", () => {
  engine.EVIDENCE.forEach((a, i) => {
    for (const b of engine.EVIDENCE.slice(i + 1)) {
      const state = contract(a.id, b.id);
      const snapshot = structuredClone(state);
      const plan = build(state);
      assert.ok(plan.steps.length > 0, a.id + "+" + b.id);
      assert.deepEqual(ids(plan.candidates), ids(results(state)));
      for (const step of plan.steps) {
        assert.deepEqual(ids(step.after), ids(results(withCheck(state, step))));
        if (step.kind === "hint") assert.deepEqual(ids(step.after), ids(plan.candidates));
        else assert.ok(step.after.length > 0 && step.after.length < plan.candidates.length);
        if (step.kind === "evidence") assert.deepEqual(ids(step.after), ["mimic"]);
      }
      assert.deepEqual(state, snapshot);
    }
  });
});

test("Mimic checks distinguish an unobserved orb from other valid third evidence", () => {
  const state = contract("freezing", "ultraviolet");
  assert.equal(build(state).steps[0].id, "orb");
  const done = withCheck(state, build(state).steps[0]);
  assert.deepEqual(ids(build(done).candidates), ["mimic"]);
  assert.equal(build(done).steps.length, 0);
  state.evidenceStates.orb = "denied";
  assert.ok(!build(state).steps.some(s => s.kind === "evidence"));
  const orbState = contract("orb", "freezing");
  assert.deepEqual(build(orbState).steps.filter(s => s.kind === "evidence").map(s => s.id).sort(), ["spiritBox", "ultraviolet"]);
});

test("deferrals preserve candidates and the next available observations are recomputed", () => {
  const state = contract("dots", "spiritBox");
  const first = build(state);
  assert.equal(first.steps[0].id, "phantomPhoto");
  const deferred = build(state, [first.steps[0].id]);
  assert.equal(deferred.deferredCount, 1);
  assert.notEqual(deferred.steps[0].id, first.steps[0].id);
  assert.deepEqual(ids(deferred.candidates), ids(first.candidates));
  assert.ok(deferred.steps.every(step => step.id !== first.steps[0].id));
  assert.deepEqual(ids(build(withCheck(state, first.steps[0])).candidates), ["phantom"]);
});

test("the checklist leaves no misleading steps for a conflicting observation", () => {
  const plan = build(contract("dots", "emf", "writing"));
  assert.equal(plan.candidates.length, 0);
  assert.deepEqual(plan.steps, []);
});
