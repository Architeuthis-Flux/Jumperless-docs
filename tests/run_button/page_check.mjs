/* The Run button on a built docs page, in headless Chrome, against the fake port.
 *
 *     mkdocs build -d /tmp/site
 *     node tests/run_button/page_check.mjs /tmp/site [folder for screenshots]
 *
 * Needs Node 22 or later (for its WebSocket) and Chrome. The fake port behaves the
 * way real Chrome was measured to (README.md), but it is still a fake: the port
 * chooser and opening a real port need a person and a board.
 */
import assert from "node:assert";
import { spawn, execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const site = process.argv[2], shots = process.argv[3];
assert.ok(site && existsSync(path.join(site, "02-simple-projects/index.html")), "give it a built site");
const here = path.dirname(new URL(import.meta.url).pathname);
const inject = readFileSync(path.join(here, "fake_board.js"), "utf8") + "\n" + readFileSync(path.join(here, "fake_serial.js"), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split(/[?#]/)[0]);
  if (url === "/__framed.html") { res.writeHead(200, { "content-type": "text/html" }); res.end('<iframe id="f" src="/02-simple-projects/" width="900" height="700"></iframe>'); return; }
  let file = path.join(site, url);
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!file.startsWith(site) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;

const profile = mkdtempSync(path.join(os.tmpdir(), "jl-run-chrome-"));
const chrome = spawn(process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--no-first-run", "--window-size=1300,1000", "about:blank"],
  { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let err = "";
  chrome.stderr.on("data", (d) => { err += d; const m = err.match(/DevTools listening on (ws:\S+)/); if (m) resolve(m[1]); });
  setTimeout(() => reject(new Error("Chrome didn't start: " + err.slice(0, 300))), 20000);
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 1, session;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
};
const cdp = (method, params = {}, sid = session) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId: sid || undefined }));
});
const { targetId } = await cdp("Target.createTarget", { url: "about:blank" });
session = (await cdp("Target.attachToTarget", { targetId, flatten: true })).sessionId;
await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("Page.addScriptToEvaluateOnNewDocument", { source: inject });

const runnableIn = (page) => (readFileSync(path.join(site, page, "index.html"), "utf8").match(/data-jl-runnable/g) || []).length;
// The n-th jython fence of a page as written, without the fence's own indent.
function fence(file, n) {
  const lines = readFileSync(path.join(here, "../../docs", file), "utf8").split("\n");
  for (let i = 0, seen = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)```jython\s*$/);
    if (!m) continue;
    let end = i + 1;
    while (!/^\s*```\s*$/.test(lines[end])) end++;
    if (seen++ === n) return lines.slice(i + 1, end).map((l) => l.slice(m[1].length)).join("\n").replace(/\s+$/, "");
    i = end;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ev(expression) {
  const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function until(expression, what, ms = 6000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(40)) if (await ev(expression)) return;
  throw new Error("waited " + ms + " ms for: " + (what || expression));
}
async function go(url) {
  await cdp("Page.navigate", { url: base + url });
  await until('document.readyState === "complete"', "page load " + url, 15000);
  await sleep(150);
}
async function shot(name) {
  if (!shots) return;
  const { data } = await cdp("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, name + ".png"), Buffer.from(data, "base64"));
}
// 0, 2, 4, 6: the scripts in the Probe tabs, which are the ones showing
const B = (i) => `document.querySelectorAll(".jl-block")[${i}]`;
const state = (i) => ev(`${B(i)}.dataset.jl`);
const click = (sel) => ev(`${sel}.click()`);
const run = (i) => click(`${B(i)}.querySelector(".jl-run")`);
const setCode = (i, code) => ev(`${B(i)}.querySelector("pre code").textContent = ${JSON.stringify(code)}`);
// What the block's terminal shows, as text (the page waits for it to be drawn).
const outText = (i) => ev(`(async () => { const p = ${B(i)}.querySelector(".jl-out"); return p ? await p.jlText() : ""; })()`);
async function untilOut(i, re, what, ms = 6000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(40)) if (re.test(await outText(i))) return;
  throw new Error("waited " + ms + " ms for " + (what || re) + ", the terminal has: " + JSON.stringify(await outText(i)));
}
// How many rows tall the terminal is showing, and how much taller than it its panel is.
const rows = (i) => ev(`(() => { const h = ${B(i)}.querySelector(".jl-term"), s = h.querySelector(".xterm-screen"); return Math.round(h.offsetHeight / (s.offsetHeight / 16) * 10) / 10; })()`);
const extra = (i) => ev(`${B(i)}.querySelector(".jl-out").offsetHeight - ${B(i)}.querySelector(".jl-term").offsetHeight`);
// Keys into the block's terminal, the way a keyboard sends them.
async function keys(text) {
  for (const ch of text) {
    const enter = ch === "\r", vk = enter ? 13 : /[a-z0-9]/i.test(ch) ? ch.toUpperCase().charCodeAt(0) : 0;
    await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: enter ? "Enter" : ch, code: enter ? "Enter" : "", windowsVirtualKeyCode: vk, text: ch });
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: enter ? "Enter" : ch, code: enter ? "Enter" : "", windowsVirtualKeyCode: vk });
  }
}
async function type(i, text) {
  await ev(`${B(i)}.querySelector(".jl-term textarea").focus()`);
  await keys(text);
}
const press = (key, vk, extra = {}) => cdp("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: vk, ...extra });
// The block's code, for editing: a real click in it, and the caret put at a line and column (-1 is the line's end).
const CODE = (i) => `${B(i)}.querySelector("pre code")`;
async function clickCode(i) {
  await ev(`${CODE(i)}.scrollIntoView({block: "center"})`);
  await sleep(120);
  const r = await ev(`(() => { const b = ${CODE(i)}.getBoundingClientRect(); return { x: b.left + 60, y: b.top + 8 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x: r.x, y: r.y, button: "left", clickCount: 1 });
}
const caret = (i, line, col) => ev(`(() => { const c = ${CODE(i)}, lines = c.textContent.split("\\n"); let off = ${col} < 0 ? lines[${line}].length : ${col};
  for (let k = 0; k < ${line}; k++) off += lines[k].length + 1;
  const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n, at = 0;
  while ((n = w.nextNode())) { if (at + n.data.length >= off) { const r = document.createRange(); r.setStart(n, off - at); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); return lines[${line}]; } at += n.data.length; } })()`);
const codeText = (i) => ev(`${CODE(i)}.textContent`);
// The line numbers beside block i: the numbers themselves, and how far (px) number 1 sits from the code's first line.
const numbers = (i) => ev(`${B(i)}.querySelector(".jl-nums").textContent.trim().split("\\n").join(" ")`);
const numberOffset = (i) => ev(`(() => { const b = ${B(i)}, c = b.querySelector("pre code"), w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !n.data.trim());
  const first = document.createRange(); first.setStart(n, 0); first.setEnd(n, 1);
  const g = b.querySelector(".jl-nums"), one = document.createRange(); one.setStart(g.firstChild, 0); one.setEnd(g.firstChild, 1);
  return { dy: Math.round((one.getBoundingClientRect().top - first.getBoundingClientRect().top) * 10) / 10, gap: Math.round(first.getBoundingClientRect().left - one.getBoundingClientRect().right), x: Math.round(one.getBoundingClientRect().left - b.getBoundingClientRect().left) }; })()`);
const tool = (i, cls) => `${B(i)}.querySelector(".${cls}")`;
// What the page is painting over edited code: for a piece of text, the colour of the highlight that covers it
// (from the page's own ::highlight rules), or null if nothing paints it.
const paintedColour = (text) => ev(`(() => { const rules = {}; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (_) { continue; } for (const r of rs) { const m = /^::highlight\\((jl-\\d+)\\)/.exec(r.selectorText || ""); if (m) rules[m[1]] = r.style.color; } }
  let found = null, best = -1; for (const [name, h] of CSS.highlights) for (const r of h) if (r.toString() === ${JSON.stringify(text)} && h.priority > best) { best = h.priority; found = rules[name]; } return found; })()`);
// The colour the theme gives a Pygments class in a block nobody has edited.
const themeColour = (selector) => ev(`getComputedStyle([...document.querySelectorAll(".jl-block:not(.jl-live) pre code ${selector}")].find((e) => e.offsetParent)).color`);
const status = (i) => ev(`(${B(i)}.querySelector(".jl-out-status") || {}).textContent || ""`);
const chip = () => ev(`document.querySelector(".jl-chip").dataset.state`);
const scroll = (i) => ev(`${B(i)}.scrollIntoView({block: "center"})`);

let failed = null;
try {
  // Nothing is written to a port until something is clicked.
  await go("/02-simple-projects/");
  assert.ok(runnableIn("02-simple-projects") > 20, "the build marked this page's scripts");
  const stamps = readFileSync(path.join(site, "02-simple-projects/index.html"), "utf8").match(/jumperless-run\.(?:js|css)\?v=[0-9a-f]{10}"/g) || [];
  assert.deepEqual([stamps.length, new Set(stamps.map((x) => x.split("=")[1])).size], [2, 1], "the script and the stylesheet carry one version stamp");
  assert.equal(await ev('[...document.scripts].some((x) => /jumperless-run\\.js\\?v=/.test(x.src))'), true);
  assert.equal(await ev('document.querySelectorAll(".jl-run").length'), runnableIn("02-simple-projects"), "a button on each script the build marked");
  assert.equal(await ev('document.querySelector(".jl-run").textContent'), "Run this on your Jumperless");
  assert.equal(await chip(), "none");
  assert.equal(await ev('document.querySelector(".jl-chip-btn").textContent'), "Connect a Jumperless");
  assert.deepEqual(await ev("[__fake.opens, __fake.sent.length, __fake.requests]"), [0, 0, 0], "page load touches no port");
  await shot("1-loaded");

  // Closing the chooser is not an error.
  await ev("__fake.pick = null");
  await run(0);
  await until(`${B(0)}.dataset.jl === "idle"`, "chooser closed");
  assert.equal(await status(0), "");

  // The wrong port: says which one to pick, and the permission is given back.
  await ev('__fake.pick = "main"');
  await run(0);
  await until(`${B(0)}.dataset.jl === "error"`, "wrong port noticed", 8000);
  assert.match(await status(0), /3rd Jumperless port/);
  assert.deepEqual(await ev("[__fake.forgets, JSON.parse(localStorage.getItem('fake-granted')), !!__fake.isOpen.main]"), [["main"], [], false]);
  assert.deepEqual(await ev("[...new Set(__fake.sent)].sort((a, b) => a - b)"), [1, 3], "the wrong port got Ctrl-C and Ctrl-A, nothing else");
  assert.deepEqual(await ev("__fake.filters"), [{ usbVendorId: 0x1d50, usbProductId: 0xacab }]);
  await scroll(0);
  await shot("2-wrong-port");

  // A port picked while another program has it: reported, and not kept either.
  await ev('__fake.pick = "repl"; __fake.busy = "repl"');
  await run(0);
  await until(`${B(0)}.dataset.jl === "error"`, "busy port at first pick", 6000);
  assert.match(await status(0), /in use by something else/);
  assert.deepEqual(await ev("[__fake.forgets, JSON.parse(localStorage.getItem('fake-granted'))]"), [["main", "repl"], []]);
  await ev("__fake.busy = null");
  await go("/02-simple-projects/");
  assert.equal(await chip(), "none", "after a reload nothing is remembered from the failed picks");
  assert.deepEqual(await ev("[__fake.opens, __fake.sent.length, window.name]"), [0, 0, ""]);

  // The right port: output, then Done. While the browser's list is open, the page says which entry to pick.
  await ev('__fake.pick = "repl"; __fake.wait = 400');
  await setCode(0, 'print("hello from the board")');
  await run(0);
  await until(`/port5|3rd Jumperless port/.test(document.querySelector(".jl-chip-note").textContent)`, "the hint beside the port list", 2000);
  await ev("__fake.wait = 0");
  await until(`${B(0)}.dataset.jl === "done"`, "first run done");
  assert.equal(await outText(0), "hello from the board");
  assert.equal(await ev('document.querySelector(".jl-chip-note").textContent'), "", "the hint goes when the list does");
  assert.deepEqual([await rows(0), (await extra(0)) < 20], [1, true], "one line of output is one row tall, and Done takes no row");
  assert.equal(await status(0), "Done");
  assert.equal(await chip(), "ready");
  assert.equal(await ev("__fake.requests"), 1, "one chooser for the click");
  assert.equal(await ev("navigator.serial.getPorts().then((p) => p.length)"), 4, "the browser now lets the page open all four of the board's ports");
  assert.deepEqual(await ev("__fake.opened"), { repl: 1 }, "and the page opened only the one that was picked");
  await shot("3-done");

  // A loop: Stop on the button, output while it runs, Run on another block stops the first.
  await run(2);
  await until(`${B(2)}.dataset.jl === "running"`, "loop running");
  await untilOut(2, /tick 3/, "loop printing");
  assert.equal(await ev("__fake.board.scripts[__fake.board.scripts.length - 1]"), fence("02-simple-projects.md", 2), "the board got the block exactly as written, indentation included");
  assert.equal(await ev(`${B(2)}.querySelector(".jl-run").textContent`), "Stop");
  assert.equal(await chip(), "running");
  assert.equal(await ev("__fake.requests"), 1, "no chooser once the port is known");
  await scroll(2);
  await shot("4-running");
  await run(4);
  await until(`${B(2)}.dataset.jl === "stopped" && ${B(4)}.dataset.jl === "running"`, "second block took over");
  assert.equal(await status(2), "Stopped");
  assert.doesNotMatch(await outText(2), /KeyboardInterrupt/, "a Stop shows no traceback");
  await run(4); // its button is Stop now
  await until(`${B(4)}.dataset.jl === "stopped"`, "stopped from the button");
  assert.equal(await chip(), "ready");

  // An exception is shown as one.
  await setCode(6, "boom");
  await run(6);
  await until(`${B(6)}.dataset.jl === "error"`, "exception shown");
  assert.match(await outText(6), /NameError: name 'boom' isn't defined$/);
  assert.equal(await rows(6), 3, "a three line traceback is three rows");
  await scroll(6);
  await shot("5-error");

  // The terminal: as tall as what was printed, up to 16 rows, then it scrolls.
  await setCode(0, 'print("a")\nprint("b")\nprint("c")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "three lines");
  assert.deepEqual([await outText(0), await rows(0)], ["a\nb\nc", 3]);
  await run(2);
  await untilOut(2, /tick 40/, "more than a terminal of output");
  await run(2);
  await until(`${B(2)}.dataset.jl === "stopped"`, "stopped");
  assert.equal(await rows(2), 16, "sixteen rows at most");
  assert.ok((await outText(2)).split("\n").length > 30, "the rest is kept, and scrolls");
  assert.ok(await ev(`${B(2)}.querySelector(".xterm-viewport").scrollHeight > ${B(2)}.querySelector(".xterm-viewport").clientHeight`), "it scrolls");
  await scroll(2);
  await shot("4b-scrolled");

  // Control sequences are drawn, not printed.
  await setCode(0, 'print("\\x1b[31mred\\x1b[0m and \\x1b[1;32mgreen\\x1b[0m")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "colours");
  assert.equal(await outText(0), "red and green");
  await until(`!!${B(0)}.querySelector(".xterm-rows .xterm-bold")`, "the terminal to draw", 3000).catch(() => {}); // drawn on a later frame
  assert.deepEqual(await ev(`[(${B(0)}.querySelector(".xterm-rows .xterm-fg-1") || {}).textContent, (${B(0)}.querySelector(".xterm-rows .xterm-bold") || {}).textContent]`), ["red", "green"], "drawn as red text and bold text");
  await scroll(0);
  await shot("4c-colours");

  // Typing in the terminal goes to the script that is running.
  await setCode(0, 'name = input("name? ")');
  await run(0);
  await untilOut(0, /name\? $|name\?$/, "the script asks");
  await type(0, "abc\r");
  await until(`${B(0)}.dataset.jl === "done"`, "input() answered");
  assert.equal(await outText(0), "name? abc\ngot abc");

  // After it ends, the first key asks for the normal prompt, in the same terminal.
  await type(0, "1+1\r");
  await untilOut(0, /got abc\n>>> 1\+1\n2\n>>> $/, "typed at the prompt");
  assert.deepEqual(await ev(`[__fake.board.raw, __fake.board.entered, ${B(0)}.dataset.jl, ${B(0)}.querySelector(".jl-out-status").textContent]`), [false, ["1+1"], "idle", ""]);
  assert.equal(await ev("__fake.board.softResets"), 0);
  await shot("4d-prompt");
  // Another block's Run takes the port back from the prompt, and the prompt's terminal hears no more.
  await setCode(4, 'print("after the prompt")');
  await run(4);
  await until(`${B(4)}.dataset.jl === "done"`, "run after a prompt");
  assert.equal(await outText(4), "after the prompt");
  assert.match(await outText(0), />>> 1\+1\n2\n>>> $/);
  // A prompt left open in a tab that goes to the background: the port is let go, the board stays at its prompt.
  await type(4, "2+2\r");
  await untilOut(4, /\n4\n>>> $/, "second prompt");
  const sentAtPrompt = await ev("__fake.sent.length");
  await ev('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"))');
  await until("__fake.isOpen.repl === false", "release with a prompt open");
  await ev('delete document.hidden');
  assert.deepEqual(await ev(`[__fake.board.raw, __fake.sent.length - ${sentAtPrompt}]`), [false, 0], "nothing more was sent");

  // A board that stops answering in the middle of a script: Stop still ends it here.
  await run(2);
  await until(`${B(2)}.dataset.jl === "running"`, "loop before the board goes quiet");
  await ev("__fake.mute = true");
  await run(2);
  await until(`${B(2)}.dataset.jl === "error"`, "Stop with no answer", 6000);
  assert.match(await status(2), /didn't answer/);
  assert.deepEqual(await ev("[__fake.isOpen.repl, document.querySelector('.jl-chip').dataset.state]"), [false, "ready"]);
  await ev("__fake.mute = false");
  await setCode(0, 'print("back")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run after a lost script");
  assert.equal(await outText(0), "back");

  // Tab is the page's unless something in the terminal is listening for it.
  await ev(`${B(0)}.querySelector(".jl-term textarea").focus()`);
  const tab = (shift) => cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 });
  const sentBeforeTab = await ev("__fake.sent.length");
  await tab(false);
  await sleep(150);
  assert.deepEqual(await ev(`[document.activeElement.closest(".jl-term") === null, __fake.sent.length - ${sentBeforeTab}]`), [true, 0], "Tab moved on and sent nothing");
  await type(0, "pri");
  await untilOut(0, />>> pri$/, "a prompt, so Tab is its key now");
  await tab(false);
  await until(`__fake.sent[__fake.sent.length - 1] === 9`, "Tab went to the prompt");
  await tab(true);
  await sleep(150);
  assert.equal(await ev(`document.activeElement.closest(".jl-term") === null`), true, "Shift+Tab always leaves");
  await setCode(0, 'print("back again")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run after the tab keys");

  // ---- Editing a block, saving it to the board, downloading it ----
  await go("/02-simple-projects/");
  const written = fence("02-simple-projects.md", 0);
  const markup = await ev(`${CODE(0)}.innerHTML`);
  assert.deepEqual(await ev(`[${CODE(0)}.isContentEditable, ${tool(0, "jl-reset")}.hidden, ${tool(0, "jl-naming")}.hidden, ${B(0)}.classList.contains("jl-tall"), getComputedStyle(${tool(0, "jl-file")}).display]`), [true, true, true, false, "none"], "a block nobody has touched shows Run and nothing else");

  // Dim line numbers beside the script, the ones a traceback counts. They are not in the code's text.
  const count = written.split("\n").length;
  assert.equal(await numbers(0), Array.from({ length: count }, (_, k) => k + 1).join(" "));
  let off = await numberOffset(0);
  assert.ok(Math.abs(off.dy) <= 1 && off.gap >= 4 && off.gap <= 20, "number 1 is level with line 1, just left of it: " + JSON.stringify(off));
  assert.equal((await codeText(0)).trimEnd(), written, "and the code's text is still only the code");

  // The colours an edited block is painted with are worked out from its text. On every script of this page
  // that has to give each character the same kind of colour Pygments gave it when the site was built.
  const parity = await ev(`(() => {
    const kind = (c) => /^s/.test(c) ? "string" : /^m/.test(c) ? "number" : /^c/.test(c) ? "comment" : (c === "nn" || c === "n" || c === "" || c === "w") ? "name" : c;
    let total = 0, same = 0, first = "";
    for (const b of document.querySelectorAll(".jl-block")) {
      const code = b.querySelector("pre code"), text = code.textContent, built = new Array(text.length).fill(""); let at = 0;
      const walk = (node, cls) => { for (const ch of node.childNodes) { if (ch.nodeType === 3) { built.fill(cls, at, at + ch.data.length); at += ch.data.length; } else if (ch.className !== "linenos") walk(ch, ch.className || cls); } };
      walk(code, "");
      const live = new Array(text.length).fill("");
      for (const [from, to, cls] of Jumperless.tokens(text)) live.fill(cls, from, to);
      for (let i = 0; i < text.length; i++) { if (/\\s/.test(text[i])) continue; total++; if (kind(built[i]) === kind(live[i])) same++; else if (!first) first = built[i] + " became " + live[i] + " in " + JSON.stringify(text.slice(Math.max(0, i - 15), i + 15)); }
    }
    return { total, same, first }; })()`);
  assert.ok(parity.total > 5000 && parity.same === parity.total, "the same colours as the build's: " + JSON.stringify(parity));

  // A keyboard can tab past the code: Tab only indents once someone is working in it.
  await ev(`${CODE(0)}.focus()`);
  await press("Tab", 9);
  await sleep(100);
  assert.deepEqual(await ev(`[document.activeElement === ${CODE(0)}, ${CODE(0)}.textContent.trimEnd() === ${JSON.stringify(written)}]`), [false, true]);

  // A first line long enough to reach the buttons gives them a row of their own. Reset undoes it.
  await clickCode(0);
  assert.equal(await ev(`getComputedStyle(${tool(0, "jl-file")}).display`), "flex", "clicked into: the row with Save and Download is there");
  await caret(0, 0, -1);
  await keys("  # " + "long ".repeat(30));
  assert.deepEqual(await ev(`[${B(0)}.classList.contains("jl-tall"), ${tool(0, "jl-reset")}.hidden]`), [true, false]);
  off = await numberOffset(0);
  assert.ok(Math.abs(off.dy) <= 1, "with the Run button on its own row the numbers moved down with the code: " + JSON.stringify(off));
  await ev(`${CODE(0)}.scrollLeft = 0`);
  const xAtStart = await ev(`Math.round(${B(0)}.querySelector(".jl-nums").getBoundingClientRect().left - ${B(0)}.getBoundingClientRect().left)`);
  await ev(`${CODE(0)}.scrollLeft = 300`); // the code element is what scrolls
  assert.deepEqual(await ev(`[Math.round(${B(0)}.querySelector(".jl-nums").getBoundingClientRect().left - ${B(0)}.getBoundingClientRect().left), ${CODE(0)}.scrollLeft]`), [xAtStart, 300], "the numbers stay put when the code scrolls sideways");
  await scroll(0);
  await shot("9b-long-first-line");
  await click(tool(0, "jl-reset"));
  assert.deepEqual(await ev(`[${CODE(0)}.innerHTML === ${JSON.stringify(markup)}, ${tool(0, "jl-reset")}.hidden, ${B(0)}.classList.contains("jl-tall")]`), [true, true, false]);

  // Read the Docs' own script takes some keys for the whole page (d shows a diff) unless the focus is in
  // an input or a textarea. It isn't on a local build, so this stands in for it: d must still be typed.
  await ev(`document.addEventListener("keydown", (e) => { if (/^[d/]$/i.test(e.key) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) e.preventDefault(); }); 1`);
  await clickCode(0);
  await caret(0, 0, -1);
  await keys("  # Dd/");
  assert.equal((await codeText(0)).split("\n")[0], written.split("\n")[0] + "  # Dd/", "a page-wide key shortcut doesn't eat what is typed in the code");
  await click(tool(0, "jl-reset"));

  // Typing: the text stays exactly what is shown (no <br> or <div>), Enter keeps the indent, undo is the browser's.
  await clickCode(0);
  await caret(0, 2, -1); // the end of "while True:"
  await press("Enter", 13, { text: "\r" });
  await keys('x = "5"  # (new)');
  await press("Tab", 9);
  await keys("y");
  const lines = written.split("\n");
  lines.splice(3, 0, '    x = "5"  # (new)    y');
  assert.equal((await codeText(0)).trimEnd(), lines.join("\n"), "Enter went one deeper after the colon, Tab is four spaces");
  assert.equal(await numbers(0), Array.from({ length: count + 1 }, (_, k) => k + 1).join(" "), "the typed line has a number");

  // What was typed is coloured like the rest of the docs, and so is what was already there.
  assert.equal(await ev(`${B(0)}.classList.contains("jl-live")`), true);
  assert.equal(await paintedColour('"5"'), await themeColour(".s2"), "a typed string has the theme's string colour");
  assert.equal(await paintedColour("# (new)    y"), await themeColour(".c1"), "a typed comment");
  assert.equal(await paintedColour("gpio_set"), await themeColour(".nf-Jumperless"), "a Jumperless function");
  assert.equal(await paintedColour("HIGH"), await themeColour(".no-Jumperless"), "a Jumperless constant");
  assert.equal(await paintedColour("while"), await themeColour(".k"), "a keyword");
  assert.equal(await paintedColour("0.5"), await themeColour(".mf"), "a number");
  assert.equal(await ev(`${CODE(0)}.querySelectorAll("span").length > 5`), true, "and the code's own elements are still the ones Pygments made");
  await caret(0, 0, 8); // in the middle of gpio_set_dir
  await press("Enter", 13, { text: "\r" });
  await press("Backspace", 8);
  assert.equal((await codeText(0)).trimEnd(), lines.join("\n"), "Enter in the middle of a line, and Backspace joins it again");
  const beforeUndo = await codeText(0);
  await caret(0, 3, -1);
  await keys("z");
  assert.notEqual(await codeText(0), beforeUndo);
  await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "z", code: "KeyZ", windowsVirtualKeyCode: 90, modifiers: 4, commands: ["undo"] });
  assert.equal(await codeText(0), beforeUndo, "undo is the browser's own");
  assert.deepEqual(await ev(`[${CODE(0)}.querySelectorAll("br, div").length, ${CODE(0)}.innerText.trimEnd() === ${CODE(0)}.textContent.trimEnd(), ${tool(0, "jl-reset")}.hidden]`), [0, true, false]);
  await scroll(0);
  await shot("9-edited");

  // Run sends what is in the block now.
  await run(0);
  await until(`${B(0)}.dataset.jl === "running"`, "edited script running");
  assert.equal(await ev("__fake.board.scripts[__fake.board.scripts.length - 1]"), lines.join("\n"));

  // Save is refused while a script runs, and nothing is written.
  await click(tool(0, "jl-save"));
  assert.deepEqual(await ev(`[${tool(0, "jl-naming")}.hidden, ${tool(0, "jl-name")}.value, document.activeElement === ${tool(0, "jl-name")}]`), [false, "blink_an_led", true], "first the name, guessed from the heading");
  await click(tool(0, "jl-save"));
  await until(`/is running/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "save refused while running");
  assert.deepEqual(await ev(`[Object.keys(__fake.board.files), ${B(0)}.dataset.jl, ${B(0)}.querySelector(".jl-run").textContent, !!__fake.board.script]`), [[], "running", "Stop", true], "and the script and its Stop are left alone");
  await run(0);
  await until(`${B(0)}.dataset.jl === "stopped"`, "stopped");

  // Saved: the board has the text of the block, and says how to run it.
  await click(tool(0, "jl-save"));
  await until(`/^Saved as \\/python_scripts\\/blink_an_led\\.py/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "saved");
  assert.equal(await ev(`__fake.board.files["/python_scripts/blink_an_led.py"]`), lines.join("\n") + "\n");
  assert.match(await status(0), /Type \/blink_an_led\.py at the board's main menu/);
  // Again under the same name: asks first, and replaces at the second click.
  await caret(0, 3, -1);
  await ev(`${CODE(0)}.focus()`);
  await keys("2");
  await click(tool(0, "jl-save"));
  await until(`/already on the board/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "asked before replacing");
  assert.equal(await ev(`__fake.board.files["/python_scripts/blink_an_led.py"]`), lines.join("\n") + "\n", "not replaced yet");
  await click(tool(0, "jl-save"));
  await until(`/^Saved as/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "replaced");
  assert.equal(await ev(`__fake.board.files["/python_scripts/blink_an_led.py"]`), (await codeText(0)).trimEnd() + "\n");
  // Names: boot.py and module names are refused, anything but letters, digits and _ is cleaned.
  for (const bad of ["boot", "time", "9lives"]) {
    await ev(`${tool(0, "jl-name")}.value = ${JSON.stringify(bad)}`);
    await click(tool(0, "jl-save"));
    await until(`/already uses|starts with a letter/.test(${B(0)}.querySelector(".jl-out-status.jl-bad").textContent)`, "refused " + bad);
    await ev(`${B(0)}.querySelector(".jl-out-status").textContent = ""`);
  }
  assert.deepEqual(await ev("Object.keys(__fake.board.files)"), ["/python_scripts/blink_an_led.py"]);
  await ev(`${tool(0, "jl-name")}.value = "my blink!.py"`);
  await click(tool(0, "jl-save"));
  await until(`/^Saved as \\/python_scripts\\/my_blink_\\.py/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "cleaned name saved");
  // A write that comes up short is not called saved.
  await ev(`__fake.board.shortWrite = true; ${tool(0, "jl-name")}.value = "short"`);
  await click(tool(0, "jl-save"));
  await until(`/wrote \\d+ of \\d+ bytes/.test(${B(0)}.querySelector(".jl-out-status").textContent)`, "short write noticed");
  await ev("__fake.board.shortWrite = false");
  assert.equal(await ev("__fake.board.softResets"), 0);

  // Download: the same text, as a .py file with the name in the field.
  await ev(`window.__dl = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { b.text().then((t) => window.__dl.push(t)); return make(b); };
    const go = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__dlName = this.download; else go.call(this); }; ${tool(0, "jl-name")}.value = "blink_an_led"`);
  await click(tool(0, "jl-dl"));
  await until("window.__dl.length === 1", "download made");
  assert.deepEqual(await ev("[window.__dl[0], window.__dlName]"), [(await codeText(0)).trimEnd() + "\n", "blink_an_led.py"]);

  // Reset puts the block back the way the docs have it.
  await click(tool(0, "jl-reset"));
  assert.deepEqual(await ev(`[${CODE(0)}.innerHTML === ${JSON.stringify(markup)}, ${tool(0, "jl-reset")}.hidden]`), [true, true]);
  assert.deepEqual(await ev(`[${B(0)}.classList.contains("jl-live"), [...CSS.highlights].filter(([, h]) => h.size).length]`), [false, 0], "and nothing is painted over it any more");
  assert.equal(await numbers(0), Array.from({ length: count }, (_, k) => k + 1).join(" "));
  await until("__fake.isOpen.repl === false", "let go after the saves", 13000);

  // Other things on a page can send code; they never interrupt a script.
  await ev(`document.body.insertAdjacentHTML("beforeend", '<a id="q" data-jl-run="print(\\'quiet\\')">q</a><span id="p" data-jl-point="wheel">wheel</span>')`);
  await click('document.getElementById("q")');
  await until(`__fake.board.scripts[__fake.board.scripts.length - 1] === "print('quiet')"`, "data-jl-run sent");
  await sleep(200);
  await click('document.getElementById("p")');
  await until(`__fake.board.scripts[__fake.board.scripts.length - 1] === 'point_at("wheel")'`, "data-jl-point sent");
  await sleep(200);
  await run(2);
  await until(`${B(2)}.dataset.jl === "running"`, "loop again");
  const before = await ev("__fake.board.scripts.length");
  await click('document.getElementById("q")');
  await sleep(300);
  assert.deepEqual(await ev(`[__fake.board.scripts.length, !!__fake.board.script, ${B(2)}.dataset.jl]`), [before, true, "running"], "a quiet action leaves a running script alone");
  await run(2);
  await until(`${B(2)}.dataset.jl === "stopped"`, "stopped");

  // Left alone, the port is closed and the REPL is back in normal mode. Then it opens again by itself.
  assert.equal(await ev("__fake.isOpen.repl"), true);
  await until("__fake.isOpen.repl === false", "idle release", 13000);
  assert.deepEqual(await ev("[__fake.board.raw, __fake.opens - __fake.closes, __fake.board.softResets]"), [false, 0, 0]);
  const opens = await ev("__fake.opens");
  await setCode(0, 'print("again")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run after release");
  assert.equal(await ev("__fake.opens"), opens + 1);
  assert.equal(await outText(0), "again");

  // A tab that goes to the background lets go of the port too.
  await ev('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"))');
  await until("__fake.isOpen.repl === false", "release when hidden");
  await ev('delete document.hidden');

  // Another program has the port.
  await ev('__fake.busy = "repl"');
  await run(0);
  await until(`${B(0)}.dataset.jl === "error"`, "busy port reported", 5000);
  assert.match(await status(0), /in use by something else/);
  await ev("__fake.busy = null");

  // A script keeps running when the reader goes to another page: Stop is on the chip there.
  await run(2);
  await until(`${B(2)}.dataset.jl === "running"`, "loop before leaving");
  await sleep(60);
  await go("/04-oled/");
  assert.equal(await chip(), "running");
  assert.equal(await ev('document.querySelector(".jl-chip-btn").textContent'), "Stop");
  assert.deepEqual(await ev("[__fake.opens, __fake.sent.length, !!__fake.board.script]"), [0, 0, true], "the new page hasn't touched the port, the script is still going");
  await shot("6-other-page");
  await click('document.querySelector(".jl-chip-btn")');
  await until('document.querySelector(".jl-chip").dataset.state === "ready"', "stopped from another page");
  assert.deepEqual(await ev("[!!__fake.board.script, __fake.requests, __fake.board.softResets]"), [false, 0, 0], "stopped, with no chooser");
  assert.deepEqual(await ev("__fake.opened"), { repl: 1 }, "on the new page it is still the REPL port that gets opened, out of the four");

  // A second tab finds out from the first where the REPL is, and asks for nothing.
  const first = session;
  const tab2 = (await cdp("Target.createTarget", { url: "about:blank" }, null)).targetId;
  session = (await cdp("Target.attachToTarget", { targetId: tab2, flatten: true }, null)).sessionId;
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: inject });
  await go("/04-oled/");
  assert.equal(await ev("window.name"), "jumperless-repl:2/4", "told by the other tab");
  assert.equal(await chip(), "ready");
  await setCode(0, 'print("from tab two")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run in the second tab");
  assert.deepEqual(await ev("[__fake.requests, __fake.opened]"), [0, { repl: 1 }]);
  await until("__fake.isOpen.repl === false", "second tab lets go", 13000);
  await cdp("Target.closeTarget", { targetId: tab2 }, null);
  session = first;

  // Chrome started again with this tab restored: the four ports are in another order and nothing
  // says which is which, so the page opens none of them and the next click asks.
  await ev('__fake.restart(); window.name = ""');
  await go("/04-oled/");
  assert.deepEqual(await ev("[JSON.parse(localStorage.getItem('fake-granted')).length, document.querySelector('.jl-chip').dataset.state, __fake.opens]"), [4, "none", 0]);
  await setCode(0, 'print("asked again")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run after a restart");
  assert.deepEqual(await ev("[__fake.requests, __fake.opened, window.name]"), [1, { repl: 1 }, "jumperless-repl:1/4"]);

  // A place written for another set of ports is not believed.
  await ev('window.name = "jumperless-repl:0/3"');
  await go("/04-oled/");
  assert.deepEqual(await ev("[document.querySelector('.jl-chip').dataset.state, window.name, __fake.opens]"), ["none", "", 0]);

  // A remembered port that opens and doesn't answer (the place went stale): the page says so,
  // drops the place and asks at the next click. It does not go on to try the other ports.
  await ev('window.name = "jumperless-repl:0/4"'); // "main" is first in this order
  await go("/04-oled/");
  assert.equal(await chip(), "ready");
  await setCode(0, 'print("never runs")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "error"`, "stale place noticed", 8000);
  assert.match(await status(0), /didn't answer/);
  assert.deepEqual(await ev("[__fake.opened, window.name, document.querySelector('.jl-chip').dataset.state, __fake.requests]"), [{ main: 1 }, "", "none", 0]);
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "asked, and ran");
  assert.deepEqual(await ev("[__fake.requests, __fake.opened]"), [1, { main: 1, repl: 1 }]);

  // Unplugged and plugged back in: nothing is known about the new ports.
  await until("__fake.isOpen.repl === false", "let go before the replug", 13000);
  await ev("__fake.replug()");
  await until('document.querySelector(".jl-chip").dataset.state === "none"', "replug noticed");
  assert.equal(await ev("window.name"), "");
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "asked again after the replug");
  assert.equal(await ev("__fake.requests"), 2);
  assert.equal(await ev('document.querySelectorAll(".jl-run").length'), runnableIn("04-oled"), "the OLED page's scripts");
  // The code starts where it did before it could be edited (the theme's per-line spacer is gone, the code moved over).
  assert.ok(Math.abs(await ev(`(() => {
    const left = (b) => { const w = document.createTreeWalker(b.querySelector("pre code"), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !n.data.trim()); const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 1); return r.getBoundingClientRect().left - b.querySelector("pre").getBoundingClientRect().left; };
    const blocks = [...document.querySelectorAll("div.highlight")].filter((b) => b.offsetParent && /^\\S/.test(b.querySelector("pre code").textContent));
    return left(blocks.find((b) => b.classList.contains("jl-block"))) - left(blocks.find((b) => !b.classList.contains("jl-block") && b.querySelector("span.linenos"))); })()`)) < 0.6, "runnable and other blocks line up");

  await cdp("Emulation.setDeviceMetricsOverride", { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
  await ev("scrollTo(0, 0)");
  await shot("7-narrow-top");
  await ev("scrollTo(0, 900)");
  await shot("8-narrow-scrolled");
  await cdp("Emulation.clearDeviceMetricsOverride");

  // Forget.
  await click('document.querySelector(".jl-chip-forget")');
  await until('document.querySelector(".jl-chip").dataset.state === "none"', "forgotten");
  assert.deepEqual(await ev("[JSON.parse(localStorage.getItem('fake-granted')), window.name]"), [[], ""]);

  // A browser that remembers the one port (what Windows is expected to do): no chooser after a restart.
  await ev('localStorage.setItem("fake-per-port", "1")');
  await go("/04-oled/");
  await setCode(0, 'print("one port")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "picked with per-port grants");
  await until("__fake.isOpen.repl === false", "let go", 13000);
  await ev('__fake.restart(); window.name = ""');
  await go("/04-oled/");
  assert.equal(await chip(), "ready", "the one granted port is the REPL");
  await setCode(0, 'print("still one port")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "ran with no chooser");
  assert.deepEqual(await ev("[__fake.requests, __fake.opened]"), [0, { repl: 1 }]);
  await until("__fake.isOpen.repl === false", "let go", 13000);
  await click('document.querySelector(".jl-chip-forget")');
  await until('document.querySelector(".jl-chip").dataset.state === "none"', "forgotten");
  await ev('localStorage.removeItem("fake-per-port")');

  // If xterm.js can't be fetched, the output is still shown, as plain text.
  await cdp("Network.enable");
  await cdp("Network.setBlockedURLs", { urls: ["*vendor/xterm/*"] });
  await go("/04-oled/");
  await setCode(0, 'print("\\x1b[31mplain\\x1b[0m text")\nprint("two")');
  await run(0);
  await until(`${B(0)}.dataset.jl === "done"`, "run with no terminal library");
  assert.deepEqual(await ev(`[${B(0)}.querySelector(".jl-out-text").textContent, !!${B(0)}.querySelector(".xterm")]`), ["plain text\ntwo\n", false]);
  await cdp("Network.setBlockedURLs", { urls: [] });
  await until("__fake.isOpen.repl === false", "let go", 13000);
  await click('document.querySelector(".jl-chip-forget")');
  await until('document.querySelector(".jl-chip").dataset.state === "none"', "forgotten");

  // Pages with nothing to run, a browser without Web Serial, and a page framed inside another.
  await go("/01-getting-started/");
  assert.equal(await ev('document.querySelectorAll(".jl-run").length'), 0);
  await go("/badge-api-reference/");
  assert.equal(await ev('document.querySelectorAll(".jl-run").length'), 0);
  await go("/02-simple-projects/#noserial");
  assert.deepEqual(await ev('[document.querySelectorAll(".jl-run").length, document.querySelectorAll(".jl-chip").length]'), [0, 0]);
  await go("/__framed.html");
  await until('document.getElementById("f").contentDocument && document.getElementById("f").contentDocument.readyState === "complete"', "frame loaded", 15000);
  assert.deepEqual(await ev('[document.getElementById("f").contentDocument.querySelectorAll(".jl-run").length, document.getElementById("f").contentDocument.querySelectorAll(".jl-chip").length]'), [0, 0]);
  console.log("ok");
} catch (e) {
  failed = e;
  try { await shot("failed"); } catch (_) { /* no page */ }
} finally {
  ws.close();
  server.close();
  chrome.kill("SIGKILL");
  try { execSync(`pkill -f ${JSON.stringify(profile)}`); } catch (_) { /* nothing left */ }
}
if (failed) {
  console.error(failed);
  if ("actual" in failed) console.error("actual:  ", JSON.stringify(failed.actual), "\nexpected:", JSON.stringify(failed.expected));
  process.exit(1);
}
