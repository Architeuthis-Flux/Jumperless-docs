/* The raw REPL session in docs/jumperless-run.js against the stand-in board.
 * node tests/run_button/test_repl.js
 * What the board sends arrives in ragged pieces (split mid-marker and mid-character)
 * the way a serial port delivers it.
 */
"use strict";
const assert = require("assert");
const { Repl, savePy, RESERVED } = require("../../docs/jumperless-run.js");
const fs = require("fs"), os = require("os"), path = require("path"), child = require("child_process");
const { FakeBoard } = require("./fake_board.js");

function bench(answers = true) {
  let repl = null, queue = Promise.resolve(), seed = 7;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const board = new FakeBoard((s) => {
    const data = new TextEncoder().encode(s);
    for (let i = 0; i < data.length; ) {
      const piece = data.slice(i, (i += 1 + rnd(5)));
      queue = queue.then(() => new Promise((r) => setTimeout(() => { repl.feed(piece); r(); }, rnd(3))));
    }
  });
  const io = { sent: [], write: async (d) => { io.sent.push(...d); if (answers) board.receive(d); } };
  const session = () => (repl = new Repl(io));
  return { board, io, session };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STOPPED = /KeyboardInterrupt:\s*$/;

(async () => {
  let b = bench(), repl = b.session(), out = "";

  assert.equal(await repl.enter(), true, "raw prompt from the normal REPL");
  assert.equal(b.board.raw, true);

  assert.equal(await repl.exec('print("héllo ✓")\nprint("two")', (t) => (out += t)), "");
  assert.equal(out, "héllo ✓\ntwo\n", "output, with characters split across pieces");

  assert.match(await repl.exec("boom"), /NameError/, "an exception comes back as the error text");

  out = "";
  const loop = repl.exec("while True:\n    pass", (t) => (out += t));
  await sleep(150);
  assert.match(out, /tick 0\ntick 1\n/, "output arrives while the script runs");
  await repl.interrupt();
  assert.match(await loop, STOPPED, "Ctrl-C ends a loop");
  assert.equal(b.board.script, null);

  const big = Array.from({ length: 80 }, (_, i) => `x${i} = "${"abcdefghij".repeat(2)}"  # line ${i}`).join("\n");
  assert.ok(big.length > 2000);
  assert.equal(await repl.exec(big), "");
  assert.equal(b.board.scripts[b.board.scripts.length - 1], big, "a 2 KB script arrives whole");

  assert.equal(await repl.exec("  \n"), "", "an empty script sends nothing");
  assert.equal(b.board.softResets, 0);

  // Typing: to a script that reads it, and never Ctrl-A or Ctrl-D.
  out = "";
  const asking = repl.exec('name = input("name? ")', (t) => (out += t));
  await sleep(60);
  assert.equal(out, "name? ");
  await repl.type("ab");
  await repl.type("c\r");
  assert.equal(await asking, "");
  assert.equal(out, "name? abc\r\ngot abc\n", "input() got the line, and its echo is output");
  let sentBefore = b.io.sent.length;
  await repl.type("\x01\x04");
  assert.equal(b.io.sent.length, sentBefore, "Ctrl-A and Ctrl-D are never passed on");

  // What is typed at a script that never reads it must not become the start of the next one.
  const deaf = repl.exec("while True:\n    pass");
  await sleep(40);
  await repl.type("junk");
  await repl.interrupt();
  await deaf;
  assert.equal(await repl.exec('print("clean")'), "");
  assert.equal(b.board.scripts[b.board.scripts.length - 1], 'print("clean")');

  // The normal prompt: its banner is skipped, typing goes through, and enter() gets the raw prompt back.
  let said = "";
  assert.equal(await repl.talk((t) => (said += t)), true);
  assert.equal(b.board.raw, false);
  await sleep(40);
  assert.equal(said, ">>> ");
  await repl.type("1+1\r");
  await sleep(80);
  assert.equal(said, ">>> 1+1\r\n2\n>>> ");
  assert.equal(await repl.enter(), true);
  await sleep(40);
  assert.equal(said, ">>> 1+1\r\n2\n>>> ", "nothing from getting the raw prompt back reaches the terminal");
  assert.equal(await repl.exec('print("raw again")'), "");

  // The script that saves a file: the stand-in board takes it, and real Python runs it.
  out = "";
  assert.equal(await repl.exec(savePy("/python_scripts/a.py", "print(1)\n", false), (t) => (out += t)), "");
  assert.deepEqual([out, b.board.files["/python_scripts/a.py"]], ["saved 9\n", "print(1)\n"]);
  out = "";
  await repl.exec(savePy("/python_scripts/a.py", "other\n", false), (t) => (out += t));
  assert.deepEqual([out, b.board.files["/python_scripts/a.py"]], ["exists\n", "print(1)\n"], "never replaced without being told to");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jl-save-")), target = path.join(dir, "python_scripts", "nasty.py");
  const nasty = 'print("double", \'single\', """triple""")\n# back\\slash, \\n that is not a line end\ns = \'\'\'é ✓ 日本\'\'\'\n\tx = "\\x1b[31m"\n';
  const python = (text, replace) => child.execFileSync("python3", ["-I", "-X", "utf8", "-c", savePy(target, text, replace)], { encoding: "utf8" }).trim();
  assert.equal(python(nasty, false), "saved " + Buffer.byteLength(nasty));
  assert.equal(fs.readFileSync(target, "utf8"), nasty, "quotes, backslashes and non-ASCII arrive as they were");
  assert.equal(python("x = 1\n", false), "exists");
  assert.equal(fs.readFileSync(target, "utf8"), nasty);
  assert.equal(python("x = 1\n", true), "saved 6");
  assert.equal(fs.readFileSync(target, "utf8"), "x = 1\n");
  assert.deepEqual(fs.readdirSync(path.dirname(target)), ["nasty.py"], "no temporary file left behind");
  fs.rmSync(dir, { recursive: true });
  assert.ok(RESERVED.test("boot") && RESERVED.test("time") && RESERVED.test("jumperless") && !RESERVED.test("blink_an_led"));

  await repl.leave();
  assert.equal(b.board.raw, false, "the REPL is put back in normal mode");

  // The page that started a loop is gone; a new page's session takes the board over.
  await repl.enter();
  repl.exec("while True:\n    pass  # stubborn").catch(() => {});
  await sleep(60);
  repl = b.session();
  assert.equal(await repl.enter(), true, "raw prompt while a script is running, one that is slow to stop");
  assert.equal(b.board.script, null, "and that script is stopped");
  assert.equal(await repl.exec('print("after")'), "");
  assert.equal(b.io.sent.filter((c) => c === 4).length, b.board.scripts.length, "one Ctrl-D per script, never in the middle of one");
  assert.equal(b.board.softResets, 0);

  // A port that isn't the REPL (the main terminal, the UART) never answers.
  b = bench(false);
  const t0 = Date.now();
  assert.equal(await b.session().enter(), false, "a port that doesn't answer is not a REPL");
  assert.ok(Date.now() - t0 < 5000);
  assert.deepEqual([...new Set(b.io.sent)].sort((x, y) => x - y), [1, 3], "and all it was sent is Ctrl-C and Ctrl-A");

  console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
