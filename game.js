/* Aurum Slots — vanilla JS game logic. No dependencies. */
(function () {
  "use strict";

  var SYMBOLS = [
    { key: "cherry",  glyph: "🍒", weight: 20, payout: 15, className: "" },
    { key: "lemon",   glyph: "🍋", weight: 18, payout: 18, className: "" },
    { key: "bell",    glyph: "🔔", weight: 17, payout: 22, className: "" },
    { key: "star",    glyph: "⭐", weight: 16, payout: 40, className: "" },
    { key: "seven",   glyph: "7",  weight: 15, payout: 30, className: "seven" },
    { key: "diamond", glyph: "💎", weight: 14, payout: 60, className: "" }
  ];

  var COPIES = 4;                 // repeated symbol sets per reel strip
  var START_CREDITS = 1000;
  var STORE_CREDITS = "aurum.credits";
  var STORE_BET = "aurum.bet";

  var creditsEl = document.getElementById("credits");
  var winEl = document.getElementById("last-win");
  var liveEl = document.getElementById("result-live");
  var spinBtn = document.getElementById("spin-btn");
  var resetBtn = document.getElementById("reset-btn");
  var machine = document.querySelector(".machine");
  var strips = [0, 1, 2].map(function (i) { return document.getElementById("reel-" + i); });
  var betInputs = Array.prototype.slice.call(document.querySelectorAll('input[name="bet"]'));

  var credits = loadNumber(STORE_CREDITS, START_CREDITS);
  var current = [0, 0, 0];
  var spinning = false;
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loadNumber(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      var value = raw === null ? NaN : Number(raw);
      return isFinite(value) && value >= 0 ? value : fallback;
    } catch (e) { return fallback; }
  }

  function store(key, value) {
    try { window.localStorage.setItem(key, String(value)); } catch (e) { /* storage disabled */ }
  }

  function tileHeight() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tile")) || 96;
  }

  function randomSymbol() {
    var total = SYMBOLS.reduce(function (sum, s) { return sum + s.weight; }, 0);
    var roll = Math.random() * total;
    for (var i = 0; i < SYMBOLS.length; i++) {
      roll -= SYMBOLS[i].weight;
      if (roll < 0) return { symbol: SYMBOLS[i], index: i };
    }
    return { symbol: SYMBOLS[0], index: 0 };
  }

  function buildStrip(strip) {
    strip.textContent = "";
    for (var copy = 0; copy < COPIES; copy++) {
      SYMBOLS.forEach(function (s) {
        var tile = document.createElement("div");
        tile.className = "symbol-tile" + (s.className ? " " + s.className : "");
        tile.textContent = s.glyph;
        strip.appendChild(tile);
      });
    }
  }

  function setStripPosition(strip, index) {
    strip.style.transition = "none";
    strip.style.transform = "translateY(-" + ((COPIES - 1) * SYMBOLS.length + index) * tileHeight() + "px)";
    void strip.offsetHeight; // force reflow so the next transition starts from here
  }

  function renderCredits() {
    creditsEl.textContent = credits.toLocaleString("en-US");
  }

  function getBet() {
    var checked = betInputs.find(function (input) { return input.checked; });
    return checked ? Number(checked.value) : 10;
  }

  function announce(message) {
    liveEl.textContent = message;
  }

  function spin() {
    if (spinning) return;
    var bet = getBet();
    if (bet > credits) {
      announce("Not enough credits. Press Reset credits to receive another " + START_CREDITS + " virtual credits.");
      return;
    }

    spinning = true;
    spinBtn.disabled = true;
    credits -= bet;
    store(STORE_CREDITS, credits);
    store(STORE_BET, bet);
    renderCredits();
    winEl.textContent = "0";
    announce("Reels spinning. Good luck.");

    var results = [randomSymbol(), randomSymbol(), randomSymbol()];
    var base = (COPIES - 1) * SYMBOLS.length;

    strips.forEach(function (strip, i) {
      current[i] = results[i].index;
      setStripPosition(strip, 0);
      var duration = reducedMotion ? 0 : 900 + i * 220;
      strip.style.transition = "transform " + duration + "ms cubic-bezier(.18,.85,.25,1)";
      strip.style.transform = "translateY(-" + (base + current[i]) * tileHeight() + "px)";
    });

    var settle = reducedMotion ? 40 : 900 + 2 * 220 + 80;
    window.setTimeout(function () { settleSpin(results, bet); }, settle);
  }

  function settleSpin(results, bet) {
    var keys = results.map(function (r) { return r.symbol.key; });
    var win = 0;
    var message;

    if (keys[0] === keys[1] && keys[1] === keys[2]) {
      win = results[0].symbol.payout * bet;
      message = "Three " + results[0].symbol.key + " symbols! You win " + win + " credits.";
    } else if (keys.filter(function (k) { return k === "seven"; }).length === 2) {
      win = 2 * bet;
      message = "Two Sevens — consolation win of " + win + " credits.";
    } else {
      message = "No win this time. The reels showed " + keys.join(", ") + ". Try another spin.";
    }

    credits += win;
    store(STORE_CREDITS, credits);
    renderCredits();
    winEl.textContent = win.toLocaleString("en-US");
    announce(message);

    if (win > 0 && machine) {
      machine.classList.add("is-win");
      window.setTimeout(function () { machine.classList.remove("is-win"); }, 700);
    }

    spinning = false;
    spinBtn.disabled = false;
  }

  function resetCredits() {
    if (spinning) return;
    credits = START_CREDITS;
    store(STORE_CREDITS, credits);
    renderCredits();
    winEl.textContent = "0";
    announce("Credits reset to " + START_CREDITS + " virtual credits.");
  }

  // Init
  strips.forEach(function (strip, i) {
    buildStrip(strip);
    current[i] = Math.floor(Math.random() * SYMBOLS.length);
    setStripPosition(strip, current[i]);
  });

  var savedBet = loadNumber(STORE_BET, 10);
  var matching = betInputs.find(function (input) { return Number(input.value) === savedBet; });
  if (matching) matching.checked = true;

  renderCredits();
  spinBtn.addEventListener("click", spin);
  resetBtn.addEventListener("click", resetCredits);

  document.getElementById("year").textContent = new Date().getFullYear();

  window.addEventListener("resize", function () {
    strips.forEach(function (strip, i) { setStripPosition(strip, current[i]); });
  });
})();
