const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require(process.argv[2] || "playwright");
const E = require("../app.js"), S = require("../concept-state.js");
const root = path.join(__dirname, "..");
require("node:fs").mkdirSync(path.join(root,"concept-previews"),{recursive:true});

(async () => {
  const browser = await chromium.launch({executablePath:process.argv[3],headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:980},colorScheme:"light"});
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    await page.goto(pathToFileURL(path.join(root, "stride.html")).href);
    const $ = id => page.locator("#" + id);
    const shots = name => page.screenshot({path:path.join(root,"concept-previews","stride-" + name + ".png")});
    assert.equal(await $("count").textContent(), E.GHOSTS.length + "体");
    assert.equal(await $("g-mimic").locator("..").locator("..").locator(".measure").textContent(), "模倣次第");
    assert.equal(await page.locator(".lane").count(), 2);
    await shots("desktop");
    await $("ev-orb").click(); await $("ev-writing").click();
    assert.equal(await $("count").textContent(), "3体");
    await $("g-revenant").click(); assert.equal(await $("g-revenant").getAttribute("aria-expanded"), "true");
    await $("use-B").click(); assert.equal(await $("ghost-B").inputValue(),"revenant");
    assert.equal(await $("g-revenant").locator(".chip").textContent(),"B");
    await $("ghost-A").selectOption("revenant"); await $("ghost-B").selectOption("mare");
    await $("scene-A").selectOption("detected");
    assert.match(await page.locator('[data-lane=A] .time').textContent(), /3 m\/s/);
    const before = await page.locator('[data-lane=B] .scoreline i').count();
    await $("accel-B").check();
    assert.ok(await page.locator('[data-lane=B] .scoreline i').count() > before);
    await $("play").click(); await page.waitForFunction(() => document.querySelector("#audio-status").textContent.includes("A"));
    await $("play").click(); assert.equal(await $("audio-status").textContent(), "");
    await $("theme").selectOption("dark"); await page.reload();
    assert.equal(await $("theme").inputValue(), "dark"); assert.equal(await $("count").textContent(), "3体");
    assert.equal(await $("scene-A").inputValue(), "detected"); assert.ok(await $("accel-B").isChecked());
    await shots("dark");
    for (const width of [320,390,740,768,1024,1440]) {
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow: " + width);
      if (width === 390) {
        await $("theme").selectOption("light"); await shots("mobile");
        await page.locator("nav a[href='#listen']").click(); await shots("mobile-audio");
      }
    }
    await $("ghost-A").selectOption("mare");
    assert.equal(await $("ghost-B").inputValue(), "revenant");
    await $("difficulty").selectOption("custom"); await $("custom").selectOption("0");
    assert.equal(await $("count").textContent(), "0体"); assert.ok(await $("play").isDisabled());
    await $("clear").click(); assert.equal(await $("count").textContent(), E.GHOSTS.length + "体");
    await $("difficulty").selectOption("professional");
    for (const ev of E.GHOSTS.find(g => g.id === "spirit").evidence) await $("ev-" + ev).click();
    const s = S.createState(); s.difficulty = "professional";
    for (const ev of E.GHOSTS.find(g=>g.id==="spirit").evidence) S.setEvidence(s,ev,"confirmed");
    assert.equal(E.analyze(s).filter(r=>r.ok).length, 1);
    assert.equal(await page.locator(".lane").count(),1);
    assert.equal(await $("play").textContent(), "A を再生");
    assert.deepEqual(errors, []);
    console.log("Passed: candidate counts, evidence, playback, scenarios, acceleration, A/B swap, persistence, empty and single candidates, six responsive widths.");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });
