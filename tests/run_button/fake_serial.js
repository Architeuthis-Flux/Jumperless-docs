/* A fake navigator.serial for the page check (page_check.mjs loads this and
 * fake_board.js into the page before the docs' own scripts).
 *
 * One board with its four ports, all with the same USB IDs: "repl" is a
 * FakeBoard, "main", "uart" and "tui" never answer. It behaves the way Chrome
 * on a Mac was measured to (README.md): picking any port grants all four,
 * getPorts() gives them in an order that holds until Chrome starts again or the
 * board is plugged in again, and forgetting one forgets the board. With
 * localStorage "fake-per-port" set, a pick grants that port only, which is what
 * Windows is expected to do.
 *
 * The ports are built on real ReadableStream / WritableStream, and close()
 * refuses while either is locked, the way Web Serial does. The grant, the order
 * and what the board was doing are kept in localStorage, so they survive a page
 * load the way the real ones do. window.__fake has the knobs (pick, busy, mute, wait,
 * restart(), replug()) and the counters.
 */
(function () {
  "use strict";
  if (location.hash === "#noserial") { // a browser without Web Serial
    Object.defineProperty(Navigator.prototype, "serial", { configurable: true, get: function () { return undefined; } });
    return;
  }
  var GRANT = "fake-granted", STATE = "fake-board", ORDER = "fake-order";
  var NAMES = ["main", "uart", "repl", "tui"];
  var fake = (window.__fake = { pick: "repl", busy: null, requests: 0, opens: 0, closes: 0, forgets: [], isOpen: {}, opened: {}, sent: [], listeners: {} });
  function granted() { return JSON.parse(localStorage.getItem(GRANT) || "[]"); }
  function grant(list) { localStorage.setItem(GRANT, JSON.stringify(list)); }
  function order() { return JSON.parse(localStorage.getItem(ORDER) || '["tui", "main", "repl", "uart"]'); }
  function perPort() { return !!localStorage.getItem("fake-per-port"); }
  // Chrome started again: the same ports in another order. (A real restart also empties window.name.)
  fake.restart = function () { var o = order(); o.push(o.shift()); localStorage.setItem(ORDER, JSON.stringify(o)); };
  // The board unplugged and plugged back in: new port objects, another order, both events.
  fake.replug = function () {
    ports = {};
    fake.restart();
    ["disconnect", "connect"].forEach(function (type) { (fake.listeners[type] || []).forEach(function (fn) { fn(new Event(type)); }); });
  };

  var board = (fake.board = new FakeBoard(function () {}));
  var saved = JSON.parse(localStorage.getItem(STATE) || "{}");
  if (saved.raw) board.raw = true;
  if (saved.running) { board.start("while True: pass"); board.scripts.pop(); } // the last page left a script running
  setInterval(function () { localStorage.setItem(STATE, JSON.stringify({ raw: board.raw, running: !!board.script })); }, 20);

  var ports = {};
  function port(name) {
    if (ports[name]) return ports[name];
    var open = false, controller = null;
    var p = (ports[name] = {
      readable: null,
      writable: null,
      getInfo: function () { return { usbVendorId: 0x1d50, usbProductId: 0xacab }; },
      open: async function () {
        if (open) throw new DOMException("The port is already open.", "InvalidStateError");
        if (fake.busy === name) throw new DOMException("Failed to open serial port.", "NetworkError");
        open = fake.isOpen[name] = true;
        fake.opens++;
        fake.opened[name] = (fake.opened[name] || 0) + 1;
        p.readable = new ReadableStream({ start: function (c) { controller = c; } });
        p.writable = new WritableStream({
          write: function (chunk) {
            Array.prototype.push.apply(fake.sent, chunk);
            if (name === "repl") board.receive(chunk);
          },
        });
        if (name === "repl") board.send = function (s) { if (fake.mute) return; try { controller.enqueue(new TextEncoder().encode(s)); } catch (_) { /* closed */ } };
      },
      close: async function () {
        if (!open) throw new DOMException("The port is already closed.", "InvalidStateError");
        if (p.readable.locked || p.writable.locked) throw new TypeError("Cannot close a port while a stream is locked.");
        open = fake.isOpen[name] = false;
        fake.closes++;
        if (name === "repl") board.send = function () {};
      },
      forget: async function () {
        fake.forgets.push(name);
        grant(perPort() ? granted().filter(function (n) { return n !== name; }) : []);
      },
    });
    return p;
  }

  var serial = {
    requestPort: async function (options) {
      fake.requests++;
      fake.filters = options && options.filters;
      if (fake.wait) await new Promise(function (r) { setTimeout(r, fake.wait); }); // the list is open, nobody has picked yet
      if (!fake.pick) throw new DOMException("No port selected by the user.", "NotFoundError");
      var list = granted();
      if (!perPort()) grant(NAMES);
      else if (list.indexOf(fake.pick) < 0) { list.push(fake.pick); grant(list); }
      return port(fake.pick);
    },
    getPorts: async function () {
      var list = granted();
      return order().filter(function (n) { return list.indexOf(n) >= 0; }).map(port);
    },
    addEventListener: function (type, fn) { (fake.listeners[type] = fake.listeners[type] || []).push(fn); },
  };
  Object.defineProperty(Navigator.prototype, "serial", { configurable: true, get: function () { return serial; } });
})();
