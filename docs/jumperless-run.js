/* Run this on your Jumperless.
 *
 * Sends code from a docs page to the MicroPython REPL of a Jumperless plugged
 * into this computer, over Web Serial (Chrome and Edge on a computer; nothing is
 * added to the page anywhere else, or when the page is framed inside JumperIDE).
 *
 * What gets a button: the code blocks the build marked data-jl-runnable
 * (docs/runnable_blocks.py: jython blocks that parse as Python and do something).
 * Anything else on a page can send code too, quietly (no output shown, and it
 * never interrupts a script that is running):
 *     <a data-jl-run="oled_print('hi')">try it</a>
 *     <span data-jl-point="wheel">click wheel</span>     the same as point_at("wheel")
 * and other scripts can call Jumperless.run(code, ui), Jumperless.stop().
 *
 * The port. A Jumperless has four serial ports with the same USB IDs; the REPL
 * is the 3rd ("JL Micropython REPL"). A page can only tell them apart by
 * asking for the raw REPL and seeing whether it answers, so:
 *   - nothing is written to any port until the reader clicks something;
 *   - a port picked in the chooser that doesn't answer is forgotten again, so
 *     the only port this site keeps permission for is the REPL;
 *   - the port is opened when something is sent and closed IDLE_RELEASE_MS after
 *     the last thing, with the REPL put back in its normal mode, so JumperIDE,
 *     mpremote and other docs tabs can have it in between.
 * A script started here keeps running when the reader goes to another page
 * (these pages are full page loads). RUN_KEY remembers that, so the chip on
 * every page has a Stop.
 */
(function () {
  "use strict";

  var IDLE_RELEASE_MS = 10000;
  var TALK_RELEASE_MS = 60000; // with the normal prompt open in a block's terminal // how long the port is kept after the last thing sent
  var USB = [{ usbVendorId: 0x1d50, usbProductId: 0xacab }]; // V5 and OG running JumperlOS
  var BANNER = "raw REPL; CTRL-B to exit\r\n>";
  var RUN_KEY = "jumperless-docs-running";
  var RUN_LABEL = "Run this on your Jumperless";
  var WRONG_PORT = "That port didn't answer as MicroPython. Pick the 3rd Jumperless port in the list (on a Mac it reads port5). Windows may not put them in order, so try the other ones.";
  var NO_ANSWER = "The Jumperless didn't answer on its MicroPython port.";
  var BUSY = "That port is in use by something else (JumperIDE, another docs tab, a script).";

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function bytes(s) { return new TextEncoder().encode(s); }

  // ---- The raw REPL over any byte pipe -------------------------------------
  // io.write(Uint8Array) returns a promise; the pipe calls feed() with what the
  // board sends and lost() if the board goes away.
  function Repl(io) {
    this.io = io;
    this.dec = new TextDecoder();
    this.buf = "";
    this.phase = "idle"; // idle | banner | ok | out | err | prompt | talk | talking
    this.done = null;
    this.timer = 0;
    this.onOut = null;
    this.errText = "";
  }

  Repl.prototype.feed = function (chunk) {
    this.buf += this.dec.decode(chunk, { stream: true });
    this.pump();
  };

  Repl.prototype.pump = function () {
    for (;;) {
      var i;
      if (this.phase === "banner") {
        i = this.buf.indexOf(BANNER);
        if (i < 0) { this.buf = this.buf.slice(-BANNER.length); return; }
        this.buf = "";
        this.settle(true);
        return;
      } else if (this.phase === "ok") { // the board says OK before it runs anything
        i = this.buf.indexOf("OK");
        if (i < 0) { this.buf = this.buf.slice(-1); return; }
        this.buf = this.buf.slice(i + 2);
        clearTimeout(this.timer);
        this.phase = "out";
      } else if (this.phase === "out" || this.phase === "err") { // each ends with 0x04
        i = this.buf.indexOf("\x04");
        var text = i < 0 ? this.buf : this.buf.slice(0, i);
        this.buf = i < 0 ? "" : this.buf.slice(i + 1);
        if (this.phase === "err") this.errText += text;
        else if (text && this.onOut) this.onOut(text);
        if (i < 0) return;
        this.phase = this.phase === "out" ? "err" : "prompt";
      } else if (this.phase === "prompt") {
        if (this.buf.indexOf(">") < 0) return;
        this.buf = "";
        this.settle({ err: this.errText });
        return;
      } else if (this.phase === "talk") { // the normal prompt is coming; its banner isn't shown
        i = this.buf.indexOf(">>> ");
        if (i < 0) { this.buf = this.buf.slice(-3); return; }
        this.buf = this.buf.slice(i);
        this.settle(true, null, "talking");
      } else if (this.phase === "talking") { // everything goes to whoever is typing
        if (this.buf && this.onOut) this.onOut(this.buf);
        this.buf = "";
        return;
      } else {
        this.buf = "";
        return;
      }
    }
  };

  // Waits for a phase to finish. With ms, resolves null if it hasn't by then.
  Repl.prototype.wait = function (phase, ms) {
    var self = this;
    return new Promise(function (resolve, reject) {
      self.phase = phase;
      self.done = { resolve: resolve, reject: reject };
      self.timer = ms ? setTimeout(function () { self.settle(null); }, ms) : 0;
      self.pump();
    });
  };

  Repl.prototype.settle = function (value, error, next) {
    var d = this.done;
    clearTimeout(this.timer);
    this.done = null;
    this.phase = next || "idle";
    if (d) { if (error) d.reject(error); else d.resolve(value); }
  };

  Repl.prototype.lost = function () {
    this.settle(null, new Error("The Jumperless was unplugged."));
  };

  // Stops whatever is running and gets the raw prompt. False if nothing here
  // answers as a REPL. A script that is running sees the Ctrl-C; the Ctrl-A
  // waits in the board's buffer until that script has ended.
  Repl.prototype.enter = async function () {
    if (this.phase === "talking") { this.phase = "idle"; this.onOut = null; }
    for (var attempt = 0; attempt < 2; attempt++) {
      await this.io.write(bytes("\x03"));
      await sleep(attempt ? 700 : 100);
      this.buf = "";
      var banner = this.wait("banner", 1500);
      await this.io.write(bytes("\x01")); // no Enter in front: firmware up to 5.7.11.8 answers an empty Enter with a SyntaxError
      if (await banner) return true;
    }
    return false;
  };

  // Runs code at the raw prompt. onOut(text) gets what the script prints, as it
  // prints it. Resolves with the error text ("" if none) when the script ends.
  Repl.prototype.exec = async function (code, onOut) {
    // an empty script would be a bare Ctrl-D, which is a soft reset
    code = code.replace(/\r/g, "").replace(/[\x00-\x08\x0b-\x1f]/g, "").replace(/\s+$/, "");
    if (!code) return "";
    if (this.phase !== "idle") throw new Error("The Jumperless is busy.");
    this.buf = "";
    this.errText = "";
    this.onOut = onOut || null;
    var ended = this.wait("ok", 3000);
    // Ctrl-C first: anything typed at the last script that it never read is still
    // in the board's buffer, and would run as the start of this one.
    await this.io.write(bytes("\x03" + code + "\x04"));
    var res = await ended;
    this.onOut = null;
    if (!res) throw new Error("The Jumperless didn't take the script.");
    return res.err;
  };

  Repl.prototype.interrupt = function () { return this.io.write(bytes("\x03")); };

  // Keys: for a running script's input(), or for the normal prompt. Never Ctrl-A
  // (it changes the REPL's mode) or Ctrl-D (it resets the board's Python).
  Repl.prototype.type = function (text) {
    text = text.replace(/[\x01\x04]/g, "");
    return text ? this.io.write(bytes(text)) : Promise.resolve();
  };

  // The normal prompt, to type at. onText gets everything the board sends from
  // the prompt on. enter() gets the raw prompt back.
  Repl.prototype.talk = async function (onText) {
    this.onOut = onText;
    var prompt = this.wait("talk", 1500);
    await this.io.write(bytes("\x02"));
    if (await prompt) return true;
    this.onOut = null;
    return false;
  };

  // Back to the normal REPL, the way the board was before.
  Repl.prototype.leave = async function () {
    await this.io.write(bytes("\x02"));
    await sleep(60);
  };

  if (typeof module === "object" && module.exports) { // the Node check (tests/run_button)
    module.exports = { Repl: Repl, BANNER: BANNER };
    return;
  }

  var serial = navigator.serial;
  if (!serial || window.top !== window.self) return;
  var HERE = ((document.currentScript || {}).src || "").replace(/[^/]*$/, ""); // where this file is served from

  // ---- The port ------------------------------------------------------------
  // Chrome on a Mac remembers a board, not one of its four ports (Linux should
  // be the same and Windows should remember the port itself; neither was checked).
  // After one pick getPorts() gives all four, they look the same from here, and
  // their order changes every time Chrome starts or the board is plugged in
  // (measured in real Chrome, see tests/run_button/README.md). Opening the
  // wrong one is not harmless, so the page only opens a port it knows is the
  // REPL: the one picked in the chooser once it has answered as MicroPython, and
  // on the next page of this tab the port at the same place in the list.
  // window.name carries that place because it lives exactly as long as the
  // order does: it survives a link, a reload and Back, and is empty in a new
  // tab and after Chrome restarts (sessionStorage is not: a restored tab gets
  // it back).
  var known = []; // ports this site may open that are plugged in right now
  var replPort = null; // the one of them that is the REPL, when the page knows
  var link = null; // { port, pipe, repl } while the port is open
  var opening = null;
  var closing = null;
  var releaseTimer = 0;

  async function openPipe(port) {
    for (var deadline = Date.now() + 2000; ; ) { // another program letting go of it
      try { await port.open({ baudRate: 115200 }); break; }
      catch (e) {
        if (e.name !== "NetworkError" || Date.now() > deadline) throw e;
        await sleep(200);
      }
    }
    var reader = port.readable.getReader();
    var writer = port.writable.getWriter();
    var pipe = {
      repl: null,
      onEnd: null,
      closing: false,
      write: function (data) { return writer.write(data); },
      close: async function () {
        pipe.closing = true;
        try { await reader.cancel(); } catch (_) { /* already gone */ }
        await loop;
        try { writer.releaseLock(); } catch (_) { /* already gone */ }
        try { await port.close(); } catch (_) { /* already gone */ }
      },
    };
    var loop = (async function () {
      try {
        for (;;) {
          var r = await reader.read();
          if (r.done) break;
          if (pipe.repl) pipe.repl.feed(r.value);
        }
      } catch (_) { /* unplugged */ }
      try { reader.releaseLock(); } catch (_) { /* already gone */ }
      if (!pipe.closing && pipe.onEnd) pipe.onEnd();
    })();
    return pipe;
  }

  var PLACE = /^jumperless-repl:(\d+)\/(\d+)$/;

  function refreshKnown() {
    return serial.getPorts().then(function (ports) {
      known = ports.filter(function (p) {
        var info = p.getInfo ? p.getInfo() : {};
        return info.usbVendorId === USB[0].usbVendorId && info.usbProductId === USB[0].usbProductId;
      });
      if (replPort && known.indexOf(replPort) < 0) { // unplugged or forgotten: its place means nothing now
        replPort = null;
        if (PLACE.test(window.name)) window.name = "";
      }
      if (!replPort) {
        var m = PLACE.exec(window.name);
        if (known.length === 1) replPort = known[0]; // a browser that remembers the port itself: it is the one that answered
        else if (m && +m[2] === known.length && !document.wasDiscarded) replPort = known[+m[1]];
      }
      // For the next page in this tab. A name something else gave the window is left alone.
      if (replPort) { if (!window.name || PLACE.test(window.name)) window.name = "jumperless-repl:" + known.indexOf(replPort) + "/" + known.length; }
      else if (PLACE.test(window.name)) window.name = "";
      render();
    }, function () { /* leave it as it was */ });
  }

  // The open REPL. Opens the port (asking for one the first time) and gets the
  // raw prompt, which also stops a script left running from another page.
  function acquire() {
    clearTimeout(releaseTimer);
    if (link) return Promise.resolve(link);
    if (!opening) opening = connect().finally(function () { opening = null; });
    return opening;
  }

  async function connect() {
    var port = replPort;
    var picked = !port;
    if (picked) port = await serial.requestPort({ filters: USB }); // first thing in the click: the chooser needs it
    if (closing) await closing;
    var pipe = null, repl, failure = null;
    try {
      pipe = await openPipe(port);
      repl = pipe.repl = new Repl(pipe);
      if (!(await repl.enter())) failure = new Error(picked ? WRONG_PORT : NO_ANSWER);
    } catch (e) {
      failure = e;
    }
    if (failure) {
      // A port just picked keeps its permission only once it has answered as the
      // REPL. Otherwise (the wrong one, or one another program is holding) it
      // would be the port every later click writes to.
      if (pipe) await pipe.close();
      if (picked) { try { await port.forget(); } catch (_) { /* older browser */ } }
      // A remembered port that opened and didn't answer: don't write to it again, the next click asks.
      else if (failure.name !== "NetworkError" && known.length > 1) { replPort = null; if (PLACE.test(window.name)) window.name = ""; }
      await refreshKnown();
      throw failure;
    }
    replPort = port;
    link = { port: port, pipe: pipe, repl: repl };
    pipe.onEnd = function () { link = null; repl.lost(); refreshKnown(); };
    await refreshKnown();
    return link;
  }

  function releaseSoon() {
    clearTimeout(releaseTimer);
    // A hidden page's timers run late, so it lets go at once. A prompt someone is typing at gets longer.
    releaseTimer = setTimeout(release, document.hidden ? 0 : talking ? TALK_RELEASE_MS : IDLE_RELEASE_MS);
  }

  function release() {
    clearTimeout(releaseTimer);
    var l = link;
    var prompt = l && l.repl.phase === "talking";
    if (!l || job || starting || (l.repl.phase !== "idle" && !prompt)) return closing || Promise.resolve();
    link = null;
    talking = null;
    l.pipe.closing = true;
    // the normal prompt is how the board was found, so there is nothing to put back
    closing = (prompt ? Promise.resolve() : l.repl.leave().catch(function () {}))
      .then(function () { return l.pipe.close(); })
      .then(function () { closing = null; });
    return closing;
  }

  function message(e) { return e.name === "NetworkError" ? BUSY : e.message || String(e); }

  // ---- Running things --------------------------------------------------------
  var job = null; // the script this page started: { ui, over, finished }
  var talking = null; // the block whose terminal has the normal prompt
  var starting = null; // what a connection is being made for (a block's ui), while it is
  var typed = ""; // keys pressed while that happens
  var quieting = false;
  var channel = window.BroadcastChannel ? new BroadcastChannel("jumperless-docs") : null;

  function isRunning() {
    try { return !!localStorage.getItem(RUN_KEY); } catch (_) { return !!job; }
  }
  function setRunning(on) {
    try { if (on) localStorage.setItem(RUN_KEY, String(Date.now())); else localStorage.removeItem(RUN_KEY); }
    catch (_) { /* private mode: this page still knows */ }
  }

  // The raw prompt, whatever the port was last used for.
  async function rawPrompt(l) {
    talking = null;
    if (l.repl.phase === "talking" && !(await l.repl.enter())) throw new Error(NO_ANSWER);
  }

  // ui.out(text, isError) gets the output, ui.state(name, message) what it's doing:
  // connecting, running, done, stopped, error or idle.
  async function run(code, ui) {
    if (!code.trim() || starting) return;
    starting = ui;
    typed = "";
    ui.state("connecting");
    var mine = null;
    try {
      if (job) await stop(); // Run while something runs: that one stops first
      var l = await acquire();
      await rawPrompt(l);
      mine = job = { ui: ui, over: false };
      mine.finished = new Promise(function (r) { mine.finish = r; });
      setRunning(true);
      starting = null;
      render();
      ui.state("running");
      var err = await l.repl.exec(code, function (text) { ui.out(text, false); });
      // a Stop, from here or from the wheel on the board, isn't an error
      if (!err) ui.state("done");
      else if (/KeyboardInterrupt:\s*$/.test(err)) ui.state("stopped");
      else { ui.out(err, true); ui.state("error"); }
    } catch (e) {
      if (e.name === "NotFoundError") ui.state("idle"); // closed the chooser
      else ui.state("error", message(e));
    } finally {
      starting = null;
      if (mine) {
        mine.over = true;
        if (job === mine) { job = null; setRunning(false); }
        mine.finish();
      }
      releaseSoon();
      render();
    }
  }

  async function stop() {
    var j = job;
    if (!j) return stopElsewhere();
    for (var i = 0; i < 4 && !j.over && link; i++) {
      try { await link.repl.interrupt(); } catch (_) { break; }
      await Promise.race([j.finished, sleep(700)]);
    }
    if (!j.over && link) { // the board never answered the Stop: give the script up, and start over at the next click
      var l = link;
      link = null;
      l.pipe.closing = true;
      l.repl.settle(null, new Error(NO_ANSWER));
      closing = l.pipe.close().then(function () { closing = null; });
      await j.finished;
    }
  }

  // A script this page didn't start: from the last page, or from another tab.
  async function stopElsewhere() {
    if (channel) channel.postMessage("stop"); // the tab that has the port open, if there is one
    await sleep(250);
    if (!isRunning()) return;
    try {
      await acquire(); // getting the raw prompt interrupts it
      setRunning(false);
    } catch (e) {
      if (e.name !== "NotFoundError") note(message(e));
    }
    releaseSoon();
    render();
  }

  // What is typed in a block's terminal: to its script while that runs (input()
  // gets it), otherwise at the normal prompt, which is asked for at the first key.
  function keys(ui, data) {
    if (starting) { if (starting === ui) typed += data; return; }
    if (job) { if (job.ui === ui && link) link.repl.type(data).catch(function () {}); return; }
    if (talking === ui && link) { link.repl.type(data).catch(function () {}); releaseSoon(); return; }
    talk(ui, data);
  }

  async function talk(ui, first) {
    if (isRunning()) return; // a script from another page: Stop ends it, typing doesn't
    starting = ui;
    typed = first;
    try {
      var l = await acquire();
      await rawPrompt(l);
      if (!(await l.repl.talk(function (text) { ui.out(text, false); }))) throw new Error(NO_ANSWER);
      talking = ui;
      ui.state("idle");
      await l.repl.type(typed);
    } catch (e) {
      if (e.name !== "NotFoundError") ui.state("error", message(e));
    }
    starting = null;
    typed = "";
    releaseSoon();
    render();
  }

  // For the things on a page that aren't code blocks. Never interrupts a script.
  async function quiet(code) {
    if (starting || quieting || job || isRunning()) return;
    quieting = true;
    try {
      var l = await acquire();
      await rawPrompt(l);
      var err = await l.repl.exec(code);
      if (err) note(err.trim().split(/\r?\n/).pop());
    } catch (e) {
      if (e.name !== "NotFoundError") note(message(e));
    }
    quieting = false;
    releaseSoon();
    render();
  }

  // The one place that knows what the firmware calls it.
  function pointAt(name) { return "point_at(" + JSON.stringify(name) + ")"; }

  // ---- The page ------------------------------------------------------------
  var chip, chipText, chipButton, chipForget, chipNote, noteTimer = 0;

  function note(text) {
    chipNote.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { chipNote.textContent = ""; }, 9000);
  }

  function render() {
    if (!chip) return;
    var state = isRunning() ? "running" : replPort || link ? "ready" : "none";
    chip.dataset.state = state;
    chipText.textContent = state === "running" ? "A script is running" : state === "ready" ? "Jumperless ready" : "";
    chipButton.textContent = state === "running" ? "Stop" : "Connect a Jumperless";
    chipButton.hidden = state === "ready";
    chipForget.hidden = state !== "ready";
  }

  function buildChip() {
    chip = document.createElement("div");
    chip.className = "jl-chip";
    chip.innerHTML =
      '<span class="jl-chip-text"></span>' +
      '<button type="button" class="jl-chip-btn"></button>' +
      '<button type="button" class="jl-chip-forget" title="Forget this Jumperless" aria-label="Forget this Jumperless">×</button>' +
      '<span class="jl-chip-note" role="status"></span>';
    chipText = chip.children[0];
    chipButton = chip.children[1];
    chipForget = chip.children[2];
    chipNote = chip.children[3];
    chipButton.addEventListener("click", function () {
      if (isRunning()) { stop(); return; }
      acquire().then(releaseSoon, function (e) { if (e.name !== "NotFoundError") note(message(e)); }).then(render);
    });
    chipForget.addEventListener("click", async function () {
      await release();
      for (var i = 0; i < known.length; i++) { try { await known[i].forget(); } catch (_) { /* older browser */ } }
      replPort = null;
      await refreshKnown();
    });
    document.body.appendChild(chip);
  }

  // The terminal under a block is xterm.js (docs/vendor/xterm, MIT), fetched the
  // first time something runs. If it can't be fetched the output is plain text.
  var MAX_ROWS = 16;
  var xterm = null;
  function loadXterm() {
    if (!xterm) xterm = new Promise(function (resolve) {
      var left = 2, ok = true;
      function one(good) { ok = ok && good; if (!--left) resolve(ok ? window.Terminal : null); }
      var css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = HERE + "vendor/xterm/xterm.css";
      css.onload = function () { one(true); };
      css.onerror = function () { one(false); };
      var js = document.createElement("script");
      js.src = HERE + "vendor/xterm/xterm.js";
      js.onload = function () { one(!!window.Terminal); };
      js.onerror = function () { one(false); };
      document.head.appendChild(css);
      document.head.appendChild(js);
    });
    return xterm;
  }

  var STATUS = { running: "Running", done: "Done", stopped: "Stopped" };

  function addButton(block) {
    var pre = block.querySelector("pre");
    var code = block.querySelector("code");
    if (!pre || !code) return;
    block.classList.add("jl-block");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "jl-run";
    button.textContent = RUN_LABEL;
    var panel = null, host, status, ready, term = null, plain = null;
    var held = ""; // a line break that hasn't been shown yet, so one line of output is one line tall
    var most = 0, cell = 0, label = false;

    // As tall as what has been printed, up to MAX_ROWS; after that the terminal scrolls.
    function size() {
      if (!term) return;
      var b = term.buffer.active;
      if (most) most = Math.max(most, Math.min(MAX_ROWS, b.baseY + b.cursorY + 1));
      var rows = most || (label ? 1 : 0);
      host.style.height = rows * cell + "px";
      host.classList.toggle("jl-empty", !rows);
    }

    function fit() {
      var screen = host.querySelector(".xterm-screen");
      if (!term || !screen || !screen.offsetWidth) return;
      var cols = Math.max(20, Math.floor(host.clientWidth * term.cols / screen.offsetWidth));
      if (cols !== term.cols) term.resize(cols, MAX_ROWS);
      cell = screen.offsetHeight / term.rows;
      size();
    }

    function show() {
      if (panel) return ready;
      panel = document.createElement("div");
      panel.className = "jl-out";
      host = document.createElement("div");
      host.className = "jl-term jl-empty";
      status = document.createElement("div");
      status.className = "jl-out-status";
      status.setAttribute("role", "status");
      panel.appendChild(host);
      panel.appendChild(status);
      block.appendChild(panel);
      block.classList.add("jl-has-out");
      ready = loadXterm().then(function (Terminal) {
        if (!Terminal) {
          plain = document.createElement("pre");
          plain.className = "jl-out-text";
          host.appendChild(plain);
          host.classList.remove("jl-empty");
          return;
        }
        term = new Terminal({
          rows: MAX_ROWS, cols: 80, convertEol: true, scrollback: 2000, fontSize: 12, lineHeight: 1.25,
          fontFamily: 'SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          cursorStyle: "bar", cursorBlink: true, cursorInactiveStyle: "none",
          theme: { background: "#161616", foreground: "#dddddd", cursor: "#bff08e", selectionBackground: "#4d4d4d" },
        });
        term.open(host);
        // Tab belongs to the page unless a script or the prompt in this terminal is there
        // to take it (the prompt completes names with it). Shift+Tab always leaves.
        term.attachCustomKeyEventHandler(function (e) {
          return e.key !== "Tab" || (!e.shiftKey && ((job && job.ui === ui) || talking === ui));
        });
        term.onData(function (data) {
          // xterm answers a script's questions (where is the cursor?) through here too. Once the
          // script has ended nobody is waiting for the answer, and it must not open the prompt.
          if (!job && /^\x1b\[[?>=]?[\d;]*[Rcn]$/.test(data)) return;
          keys(ui, data);
        });
        fit();
        window.addEventListener("resize", fit);
      });
      // What the terminal shows, as text, once everything sent to it has been drawn.
      panel.jlText = function () {
        return ready.then(function () {
          if (!term) return plain.textContent;
          return new Promise(function (resolve) {
            term.write("", function () {
              var b = term.buffer.active, lines = [];
              for (var y = 0; y <= b.baseY + b.cursorY; y++) lines.push(b.getLine(y).translateToString(true));
              resolve(most ? lines.join("\n") : "");
            });
          });
        });
      };
      return ready;
    }

    var ui = {
      out: function (s, isError) {
        show().then(function () {
          if (!term) { plain.textContent += s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "").replace(/\r/g, ""); return; }
          s = held + s;
          var eol = /\r?\n$/.exec(s);
          held = eol ? eol[0] : "";
          if (eol) s = s.slice(0, -held.length);
          if (!s) return;
          if (!cell) fit();
          most = most || 1;
          term.write(isError ? "\x1b[38;5;210m" + s + "\x1b[0m" : s, size);
        });
      },
      clear: function () {
        if (!panel) return;
        ready.then(function () {
          held = "";
          most = 0;
          if (term) { term.reset(); size(); } else plain.textContent = "";
        });
      },
      state: function (name, msg) {
        block.dataset.jl = name;
        button.textContent = name === "running" ? "Stop" : RUN_LABEL;
        button.disabled = name === "connecting";
        if (name === "connecting") loadXterm();
        var line = msg || STATUS[name] || "";
        if (!line && !panel) return;
        show();
        status.textContent = line;
        status.classList.toggle("jl-msg", !!msg); // a message gets its own line, Running / Done sit in the corner
        label = !!line && !msg;
        ready.then(size);
      },
    };

    button.addEventListener("click", function () {
      if (block.dataset.jl === "running") { stop(); return; }
      ui.clear();
      run(code.textContent, ui);
    });
    block.insertBefore(button, pre);
  }

  function boot() {
    buildChip();
    Array.prototype.forEach.call(document.querySelectorAll("div.highlight[data-jl-runnable]"), addButton);
    document.addEventListener("click", function (e) {
      var el = e.target.closest ? e.target.closest("[data-jl-run], [data-jl-point]") : null;
      if (!el) return;
      e.preventDefault();
      quiet(el.hasAttribute("data-jl-point") ? pointAt(el.getAttribute("data-jl-point")) : el.getAttribute("data-jl-run") || el.textContent);
    });
    serial.addEventListener("connect", refreshKnown);
    serial.addEventListener("disconnect", function () { setRunning(false); refreshKnown(); }); // unplugged: nothing is running
    window.addEventListener("storage", function (e) { if (e.key === RUN_KEY) render(); });
    if (channel) channel.onmessage = function (e) {
      var d = e.data;
      if (d === "stop") { if (job) stop(); }
      // A new tab asks the open ones where the REPL is: the order is the same in every tab.
      else if (d === "where") refreshKnown().then(function () { if (replPort) channel.postMessage({ at: known.indexOf(replPort), of: known.length }); });
      else if (d && d.of && !replPort) refreshKnown().then(function () {
        if (!replPort && d.of === known.length && known[d.at]) { replPort = known[d.at]; refreshKnown(); }
      });
    };
    document.addEventListener("visibilitychange", function () { if (document.hidden) release(); });
    window.addEventListener("pagehide", function () { if (link && !job && link.repl.phase === "idle") link.repl.leave().catch(function () {}); });
    refreshKnown().then(function () { if (!replPort && known.length > 1 && channel) channel.postMessage("where"); });
    render();
  }

  window.Jumperless = { run: run, stop: stop, quiet: quiet };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
