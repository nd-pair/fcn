/* Members' gate for the Physical AI and Robotics Initiative sites.

   A soft gate over public data: it keeps the preview out of casual view and is
   not a security boundary -- the hash is in the source and the content is in the
   HTML (or, for fcn, in data/graph.json).

   This is the theme's Dialog component opened with showModal(), not a hand-rolled
   overlay. A fixed-position div painted over the page leaves everything behind it
   in the accessibility tree and in the tab order, so a screen reader walked the
   whole site straight through the gate, and the panel's own heading made a second
   <h1> on every page. A modal <dialog> makes the rest of the document inert, traps
   focus and takes the backdrop for free, and the kit's dialog-heading is a <p>, so
   the page keeps exactly one <h1>.

   Every gated site shares one session key, so on one origin (pair.nd.edu, or
   nd-pair.github.io before it) the phrase is asked for once. Pages that must not
   start work until the gate is answered -- the collaboration network -- wait for
   PAIRGate.ready(), which resolves at once when the visitor is already in. */
(function () {
  "use strict";
  var HASH = "7481995bf6b9ebdd5defda06e5d81290fe7dd29ae422ee1b8e0104c95296eb10";
  var KEY = "nd_pair_site";
  var LEGACY = ["nd_pair_auth"];          // fcn's key before it joined this gate

  function stored() {
    try {
      if (sessionStorage.getItem(KEY) === "1") return true;
      for (var i = 0; i < LEGACY.length; i++) {
        if (sessionStorage.getItem(LEGACY[i]) === "1") {
          sessionStorage.setItem(KEY, "1");
          return true;
        }
      }
    } catch (e) { /* storage blocked: ask every time */ }
    return false;
  }

  var waiting = [];
  var open = stored() || !(window.crypto && crypto.subtle);
  window.PAIRGate = {
    ready: function (fn) { if (open) fn(); else waiting.push(fn); }
  };
  if (open) return;

  function sha256(s) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) {
        return x.toString(16).padStart(2, "0");
      }).join("");
    });
  }

  var gate = document.createElement("dialog");
  gate.className = "dialog dialog--narrow gate";
  gate.setAttribute("aria-labelledby", "gate-heading");
  gate.innerHTML =
    '<div class="dialog-header">' +
    '<p class="dialog-heading h4" id="gate-heading">Physical AI and Robotics Initiative</p>' +
    '</div>' +
    '<div class="dialog-content">' +
    '<p>Members’ preview — please enter the access phrase.</p>' +
    '<form id="gate-form">' +
    '<label for="gate-pw">Access phrase</label>' +
    '<input id="gate-pw" class="search-input" type="password" autocomplete="current-password">' +
    '<p class="btn-list"><button class="btn btn--cta" type="submit">Enter</button></p>' +
    '<p class="gate-error" id="gate-error" role="alert"></p>' +
    '</form></div>';

  function show() {
    document.body.appendChild(gate);
    gate.showModal();
    // There is no close button and Escape must not dismiss it: the whole point is
    // that the gate is answered rather than waved away.
    gate.addEventListener("cancel", function (e) { e.preventDefault(); });
    document.getElementById("gate-pw").focus();
    document.getElementById("gate-form").addEventListener("submit", function (e) {
      e.preventDefault();
      sha256(document.getElementById("gate-pw").value).then(function (h) {
        if (h !== HASH) {
          document.getElementById("gate-error").textContent = "That phrase is not right.";
          return;
        }
        try { sessionStorage.setItem(KEY, "1"); } catch (err) { /* this page only */ }
        gate.close();
        gate.remove();
        open = true;
        waiting.splice(0).forEach(function (fn) { fn(); });
      });
    });
  }
  if (document.body) show();
  else document.addEventListener("DOMContentLoaded", show);
})();
