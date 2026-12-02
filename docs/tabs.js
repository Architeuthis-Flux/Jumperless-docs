// Content tabs: picking a tab picks the tab with the same name in every other
// set on the page, and the choice is remembered for next time. The tabs work
// without this (they're radio inputs), it only saves clicking each one.
(function () {
  var KEY = "jumperless-docs-tab";

  function pick(name, clicked) {
    document.querySelectorAll(".tabbed-labels > label").forEach(function (label) {
      var input = document.getElementById(label.htmlFor);
      if (input && input !== clicked && label.textContent.trim() === name) input.checked = true;
    });
  }

  document.addEventListener("change", function (e) {
    var input = e.target;
    if (!input.matches || !input.matches(".tabbed-set > input")) return;
    var label = document.querySelector('label[for="' + input.id + '"]');
    if (!label) return;
    var before = label.getBoundingClientRect().top;
    var name = label.textContent.trim();
    pick(name, input);
    // the sets above just changed height: keep the clicked tab where it was
    window.scrollBy(0, label.getBoundingClientRect().top - before);
    try { localStorage.setItem(KEY, name); } catch (err) { /* private mode */ }
  });

  document.addEventListener("DOMContentLoaded", function () {
    var name = null;
    try { name = localStorage.getItem(KEY); } catch (err) { /* private mode */ }
    if (name) pick(name, null);
  });
})();
