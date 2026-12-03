/* A stand-in for the board's MicroPython REPL port: enough of MicroPython's raw
 * REPL (pyexec.c) and of how JumperlOS reads the port while a script runs
 * (Ctrl-C interrupts it, every other byte waits until it ends) to run the docs'
 * Run button against. It doesn't run Python. What a "script" does is decided by
 * words in it:
 *     print("x")    prints x (\x1b in it becomes a real escape character)
 *     while True    prints "tick N" every 20 ms until Ctrl-C
 *     input("p")    prints p, echoes what is typed, and prints "got <line>" at Enter
 *     _jl_save      the page's save script: writes into this.files, or prints "exists"
 *     boom          ends with a NameError
 *     stubborn      takes 400 ms to give in to Ctrl-C
 * At the normal prompt it echoes, adds two numbers ("1+1"), and answers an
 * empty Enter with a SyntaxError, which is what firmware up to 5.7.11.8 does.
 * Line ends are the real board's: a bare \n in what a script prints, \r\n
 * around the prompts. send(string) is called with what the board transmits.
 */
(function (root) {
  "use strict";

  function FakeBoard(send) {
    this.send = send;
    this.raw = false;
    this.line = [];
    this.script = null; // { timer, stubborn } while one runs
    this.waiting = [];
    this.softResets = 0;
    this.scripts = []; // every script it was given, as text
    this.entered = []; // every line entered at the normal prompt
    this.files = {}; // path -> text, what the save script wrote
    this.shortWrite = false; // a write that loses its last bytes
  }

  var SYNTAX = 'Traceback (most recent call last):\n  File "<stdin>", line 1\nSyntaxError: invalid syntax\n';
  function text(codes) { return new TextDecoder().decode(new Uint8Array(codes)); }

  FakeBoard.prototype.receive = function (data) {
    for (var i = 0; i < data.length; i++) this.byte(data[i]);
  };

  FakeBoard.prototype.byte = function (c) {
    if (this.script) {
      if (c === 3) this.interrupt();
      else if (this.script.reading) this.key(c);
      else if (c !== 13 && c !== 10) this.waiting.push(c);
      return;
    }
    if (!this.raw) {
      if (c === 1 && !this.line.length) { this.raw = true; this.send("\r\nraw REPL; CTRL-B to exit\r\n>"); }
      else if (c === 3) { this.line = []; this.send("\r\n>>> "); }
      else if (c === 13) {
        var entered = text(this.line), sum = /^(\d+)\+(\d+)$/.exec(entered);
        this.line = [];
        this.entered.push(entered);
        this.send("\r\n" + (sum ? +sum[1] + +sum[2] + "\n" : entered ? "" : SYNTAX) + ">>> ");
      } else if (c >= 32) { this.line.push(c); this.send(String.fromCharCode(c)); }
      return;
    }
    if (c === 1) { this.line = []; this.send("raw REPL; CTRL-B to exit\r\n>"); }
    else if (c === 2) { this.raw = false; this.line = []; this.send('\r\nMicroPython on Jumperless\r\nType "help()" for more information.\r\n>>> '); }
    else if (c === 3) this.line = [];
    else if (c === 4) {
      var code = text(this.line);
      this.line = [];
      this.send("OK");
      this.start(code);
    } else this.line.push(c);
  };

  FakeBoard.prototype.start = function (code) {
    var self = this, n = 0, m, print = /print\((["'])(.*?)\1\)/g;
    if (!code) { this.softResets++; this.send("\r\nsoft reboot\r\nraw REPL; CTRL-B to exit\r\n>"); return; }
    this.scripts.push(code);
    if ((m = /^def _jl_save\(\):[\s\S]*?p, t = ("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\n/.exec(code))) {
      var path = JSON.parse(m[1]), body = JSON.parse(m[2]);
      if (this.files[path] !== undefined && !/if not True:/.test(code)) this.send("exists\n");
      else {
        if (this.shortWrite) body = body.slice(0, -3);
        this.files[path] = body;
        this.send("saved " + new TextEncoder().encode(body).length + "\n");
      }
      this.finish("");
      return;
    }
    if (/while True/.test(code)) {
      this.script = { stubborn: /stubborn/.test(code), timer: setInterval(function () { self.send("tick " + n++ + "\n"); }, 20) };
      return;
    }
    if ((m = /input\((["'])(.*?)\1\)/.exec(code))) {
      this.script = { reading: true, got: [] };
      this.send(m[2]);
      return;
    }
    while ((m = print.exec(code))) this.send(m[2].replace(/\\x1b/g, "\x1b") + "\n");
    this.finish(/boom/.test(code) ? 'Traceback (most recent call last):\n  File "<stdin>", line 1, in <module>\nNameError: name \'boom\' isn\'t defined\n' : "");
  };

  // A key for a script that is waiting in input().
  FakeBoard.prototype.key = function (c) {
    var s = this.script;
    if (c !== 13) { s.got.push(c); this.send(String.fromCharCode(c)); return; }
    this.script = null;
    this.send("\r\ngot " + text(s.got) + "\n");
    this.finish("");
  };

  FakeBoard.prototype.interrupt = function () {
    var self = this, s = this.script;
    if (s.stopping) return;
    s.stopping = true;
    setTimeout(function () {
      clearInterval(s.timer);
      self.script = null;
      self.finish('Traceback (most recent call last):\n  File "<stdin>", line 4, in <module>\nKeyboardInterrupt: \n');
    }, s.stubborn ? 400 : 0);
  };

  FakeBoard.prototype.finish = function (err) {
    this.send("\x04" + err + "\x04>");
    var late = this.waiting;
    this.waiting = [];
    for (var i = 0; i < late.length; i++) this.byte(late[i]);
  };

  if (typeof module === "object" && module.exports) module.exports = { FakeBoard: FakeBoard };
  else root.FakeBoard = FakeBoard;
})(this);
