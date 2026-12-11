/* The five o'clock summary, version 3: a scenario-based lesson on using a workplace AI assistant.
   Design: 03_v3_design.md. Three kinds of screen, always the same:
     STORY        full-window film (image-to-video shots) with captions and one Next button
     CONVERSATION a colleague on screen, your replies as speech cards
     WORK         the assistant app at full size, with the guide panel as the only place for instructions
   Six chapters in the order the work happens: 1 Meet the assistant (watch, then try) → 2 Before you paste →
   3 When you ask → 4 Before you trust it → 5 Before you send it → 6 When to ask first (Friday, no hints).
   Mistakes play out and the story carries on. The Thursday clock only moves when the learner acts.
   Every spoken line comes from lines.js, so captions and voice always match.
   Everything is fictional: the company, the people, the hospitals, the product and the records. */

(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const QS = new URLSearchParams(location.search);
  const FAST = QS.has("fast");
  const QUICK = reduced || FAST;
  const wait = (ms) => new Promise((r) => setTimeout(r, FAST ? 0 : reduced ? Math.min(ms, 400) : ms));
  const LINES = window.LINES || {};
  const T = (id) => (LINES[id] ? LINES[id].text : id);

  const body = document.body, bar = $("#bar"), railLis = $$("#rail li"),
    story = $("#story"), screen = $(".screen"), vids = [$("#vA"), $("#vB")], portrait = $("#portrait"), slate = $("#slate"), altEl = $("#alt"),
    capWho = $("#capWho"), capTxt = $("#capTxt"), verdictEl = $("#verdict"), storyActs = $("#storyActs"),
    work = $("#work"), simMain = $(".sim-main"), thread = $("#thread"), extras = $("#extras"), cmpText = $("#cmpText"), cmpBox = $(".cmp-box"),
    attachBtn = $("#attachBtn"), sendBtn = $("#sendBtn"), panel = $("#panel"), panTitle = $("#panTitle"), panSub = $("#panSub"), panBody = $("#panBody"),
    panFoot = $("#panFoot"), tabs = $("#tabs"), sheet = $("#sheet"), convs = $("#convs"), banner = $("#banner"),
    gEye = $("#gEye"), gTask = $("#gTask"), gWho = $("#gWho"), gLine = $("#gLine"), gNote = $("#gNote"), gActs = $("#gActs"), hintBtn = $("#hintBtn"),
    card = $("#card"), titleEl = $("#title"), tVid = $("#tVid"), endEl = $("#end"), endIn = $("#endIn"), toastEl = $("#toast"), spot = $("#spot"),
    clockEl = $("#clock"), clockBox = $("#clockBox"), dueEl = $("#due"), menu = $("#menu"), menuBtn = $("#menuBtn");

  /* ───────── sound: voice, a room tone, a music bed and a few effects ───────── */
  const HAVE = new Set(window.VO_CLIPS || []);
  const Snd = {
    on: true, cur: null, tok: 0,
    fx(name, vol) { if (!this.on || FAST) return; const a = new Audio("assets/sfx/" + name + ".mp3"); a.volume = vol || 0.5; a.play().catch(() => {}); },
    /* plays clips in a row and calls done(played) when the last one ends. Fast-spoken lines are eased to about 190 words a minute. */
    say(ids, done) {
      this.stop(); const tok = ++this.tok;
      const list = [].concat(ids || []).filter((id) => HAVE.has(id));
      if (!this.on || FAST || !list.length) { Lip.play([].concat(ids || [])[0], 1); if (done) done(false); return; }
      const next = (i) => {
        if (tok !== this.tok) return;
        if (i >= list.length) { this.cur = null; if (done) done(true); return; }
        const a = new Audio("assets/vo/" + list[i] + ".mp3"); this.cur = a; a.preservesPitch = true;
        a.addEventListener("loadedmetadata", () => {
          const words = T(list[i]).split(/\s+/).length, wpm = a.duration ? words / a.duration * 60 : 0;
          if (wpm > 195) a.playbackRate = Math.max(0.9, 190 / wpm);
        });
        a.addEventListener("ended", () => setTimeout(() => next(i + 1), 320));
        /* a line with a lip-synced clip: load both, then start the voice and the mouth together */
        const lip = Lip.prep(list[i]);
        const go = (v) => {
          if (tok !== this.tok) return;
          a.play().then(() => { if (v) Lip.go(v, a.playbackRate, a); }).catch(() => { if (done) done(false); });
        };
        if (lip) lip.then(go); else go(null);
      };
      next(0);
    },
    stop() { this.tok++; if (this.cur) { this.cur.pause(); this.cur = null; } Lip.stop(); },
    set(on) {
      this.on = on; if (!on) { this.stop(); Music.stop(); Amb.stop(); } else if (MODE === "work" || MODE === "story") Amb.play();
      const it = $("#sndItem"); it.textContent = "Sound: " + (on ? "on" : "off"); it.setAttribute("aria-pressed", String(on));
    },
  };
  function loopTrack(src, vol) {
    return {
      a: null, t: 0,
      play(v) {
        if (!Snd.on || FAST) return;
        if (!this.a) { this.a = new Audio(src); this.a.loop = true; }
        clearInterval(this.t); this.a.volume = v || vol; this.a.play().catch(() => {});
      },
      fade() {
        const a = this.a; if (!a || a.paused) return; clearInterval(this.t);
        this.t = setInterval(() => { a.volume = Math.max(0, a.volume - 0.01); if (a.volume <= 0.001) { clearInterval(this.t); a.pause(); } }, 90);
      },
      stop() { clearInterval(this.t); if (this.a) this.a.pause(); },
    };
  }
  const Music = loopTrack("assets/music/theme.mp3", 0.14);
  const Amb = loopTrack("assets/sfx/amb_office.mp3", 0.35);

  /* ───────── the cast ───────── */
  const CAST = {
    nar: { name: "" },
    dana: { name: "Dana Okafor", role: "Quality Manager", pic: "p_dana" },
    marcus: { name: "Marcus Bell", role: "Customer service", pic: "p_marcus" },
    imani: { name: "Imani Clarke", role: "Privacy office", pic: "p_imani" },
    lena: { name: "Lena Haddad", role: "Training", pic: "p_lena" },
    theo: { name: "Theo Park", role: "Sales support", pic: "p_theo" },
    priya: { name: "Priya Raman", role: "Operations team lead", pic: "p_priya" },
  };

  /* ───────── film: image-to-video shots, crossfaded ───────── */
  const SHOTS = {
    v_office: { pos: "50% 50%", alt: "A sunlit open-plan office late on a Thursday afternoon. The wall clock shows ten past four." },
    v_dana: { pos: "38% 30%", alt: "Dana Okafor, the Quality Manager, stops at your desk with a folder under her arm." },
    v_marcus: { pos: "55% 30%", alt: "Marcus Bell from customer service leans on the partition with a coffee, grinning." },
    v_desk: { still: "start", pos: "50% 45%", alt: "Your desk. The view moves in toward the wide monitor until it fills the screen." },
    v_imani: { pos: "45% 30%", alt: "Imani Clarke from the privacy office, on the phone at her desk, making a note." },
    v_dana_read: { pos: "42% 30%", alt: "Dana outside a meeting room, reading a tablet. She frowns and looks up." },
    v_dana_sign: { pos: "42% 30%", alt: "Dana in her office at dusk, holding up the signed summary with a small nod." },
    v_friday: { still: "start", pos: "50% 50%", alt: "Friday morning. Colleagues arrive with coffee as you sit down at your desk." },
    v_after: { pos: "50% 50%", alt: "The office after five, empty, as the desk lamps come on." },
  };
  let vf = 0, curShot = null;
  /* shows a shot; resolves when it has finished playing (straight away when motion is reduced) */
  function film(name) {
    curShot = name;
    const cur = vids[vf], nx = vids[1 - vf], s = SHOTS[name] || {};
    portrait.hidden = true; Lip.hidePortrait(); screen.classList.remove("dim");
    nx.style.objectPosition = s.pos || "50% 50%";
    nx.poster = "assets/video/" + name + (QUICK && s.still !== "start" ? "_end" : "_start") + ".webp";
    nx.src = "assets/video/" + name + ".mp4"; nx.currentTime = 0;
    nx.classList.add("on"); cur.classList.remove("on"); vf = 1 - vf;
    altEl.textContent = s.alt || "";
    if (QUICK) { nx.removeAttribute("src"); nx.load(); return Promise.resolve(); }
    return new Promise((res) => {
      const t = setTimeout(res, 9000);
      nx.onended = () => { clearTimeout(t); res(); };
      nx.play().catch(() => { clearTimeout(t); res(); });
    });
  }
  function filmStop() { vids.forEach((v) => v.pause()); }

  /* ───────── lip sync: the colleague speaking on screen mouths their own voice clip ─────────
     assets/lip/<line>.mp4 is a silent clip made from the same painting, trimmed so the words start at 0 s.
     It takes over from the film shot (same first frame, so the swap is invisible) and starts with the voice. */
  const LIPS = new Set(window.LIP_CLIPS || []);
  const pv = document.createElement("video"); pv.className = "pvid"; pv.muted = true; pv.playsInline = true; pv.preload = "auto"; pv.hidden = true;
  pv.setAttribute("aria-hidden", "true"); portrait.insertBefore(pv, $("p", portrait));
  const Lip = {
    cur: null,
    prep(id) {
      if (QUICK || !LIPS.has(id) || MODE !== "story") return null;
      let v;
      if (!portrait.hidden) v = pv;
      else { v = vids[1 - vf]; v.onended = null; v.style.objectPosition = vids[vf].style.objectPosition; }
      v.removeAttribute("poster"); v.src = "assets/lip/" + id + ".mp4"; v.load();
      return new Promise((res) => {
        const t = setTimeout(() => res(v), 2500);
        v.addEventListener("canplay", () => { clearTimeout(t); res(v); }, { once: true });
      });
    },
    go(v, rate, a) {
      if (!v || MODE !== "story") return;
      clearInterval(this.loop); rate = rate || 1;
      v.playbackRate = rate; v.currentTime = a ? a.currentTime : 0; v.play().catch(() => {});
      /* follow the voice: ease the clip's speed by a few per cent until the mouth sits on the words */
      if (a) this.loop = setInterval(() => {
        if (this.cur !== v || a.paused || v.paused) { v.playbackRate = rate; return; }
        const d = v.currentTime - a.currentTime;
        if (Math.abs(d) > 0.25) { v.currentTime = a.currentTime; v.playbackRate = rate; }
        else v.playbackRate = rate * (1 - Math.max(-0.08, Math.min(0.08, d * 1.2)));
      }, 150);
      if (v === pv) pv.hidden = false;
      else if (!v.classList.contains("on")) {
        v.classList.add("on", "quick"); vids[vf].classList.remove("on"); vids[vf].pause(); vf = 1 - vf;
        setTimeout(() => v.classList.remove("quick"), 500);
      }
      this.cur = v;
    },
    play(id, rate) { const p = this.prep(id); if (p) p.then((v) => this.go(v, rate)); },
    stop() { clearInterval(this.loop); if (this.cur) this.cur.pause(); this.cur = null; },
    hidePortrait() { pv.pause(); pv.hidden = true; pv.removeAttribute("src"); },
  };

  /* ───────── the records (all made up) ───────── */
  const COLS = [
    { k: "no", label: "No.", w: 92 }, { k: "hosp", label: "Hospital", w: 180 }, { k: "lot", label: "Lot", w: 86 },
    { k: "what", label: "What happened", w: 0 }, { k: "rep", label: "Reported by", w: 180 }, { k: "pat", label: "Patient", w: 190 },
  ];
  const ROWS3 = [
    { no: "C-1046", hosp: "Pinemere General", lot: "L-2291", what: [["Clamp would not hold."], ["Set replaced before use."]], rep: "R. Osei, 555-0142", pat: "(none)" },
    { no: "C-1047", hosp: "Dunmorrow Health Centre", lot: "L-2291", what: [["Connector leaked during"], ["Mrs. Halloran's", "a patient's"], ["infusion."], ["Set replaced."]], rep: "J. Tran, 555-0177", pat: "A. Halloran, health no. 000 111 222" },
    { no: "C-1048", hosp: "Lake Arbel Regional", lot: "L-2305", what: [["Packaging seal open on arrival."], ["Not used."]], rep: "P. Novak, 555-0119", pat: "(none)" },
  ];
  const FULL = [
    ["C-1041", "Leaking connector", "Closed", "4"], ["C-1042", "Leaking connector", "Closed", "7"], ["C-1043", "Kinked tubing", "Closed", "5"],
    ["C-1044", "Leaking connector", "Closed", "8"], ["C-1045", "Leaking connector", "Closed", "6"], ["C-1046", "Clamp would not hold", "Closed", "3"],
    ["C-1047", "Leaking connector", "Open, lab pending", ""], ["C-1048", "Seal open on arrival", "Closed", "9"], ["C-1049", "Leaking connector", "Closed", "6"],
    ["C-1050", "Kinked tubing", "Closed", "5"], ["C-1051", "Clamp would not hold", "Closed", "7"], ["C-1052", "Leaking connector", "Open, lab pending", ""],
  ];
  const SUMMARY = [
    "12 complaints were logged between October 1 and 31.",
    "All 12 complaints have been investigated and closed.",
    "Leaking connectors were the most common problem (7 of 12).",
    "Closed complaints took 6 days on average.",
    "No further action is needed.",
  ];
  const FIX2 = "10 complaints are closed. 2 are still open (C-1047 and C-1052), waiting on lab results.";
  const FIX5 = "The two open complaints need follow-up.";
  const BASE = "Summarize these complaints for tomorrow's management review.";
  const ASK_SHORT = BASE + " Use only these records, and say if something's missing. Keep it to five short points that fit on one slide.";
  const PIECES = [
    { k: "g1", text: "Use only these records, and say if something's missing." },
    { k: "t1", text: "Keep the tone reassuring, since managers will read it." },
    { k: "g2", text: "Keep it to five short points that fit on one slide." },
    { k: "t2", text: "Show how October compares with September's numbers." },
  ];
  const ACK = "I've got 12 complaints from October for the WX-40 extension set. What would you like me to do with them?";
  const FILE = "October complaints export.xlsx";

  /* ───────── state and the Thursday clock ───────── */
  let G = null, MODE = "title";
  const fresh = () => ({ min: 0, medals: {}, flags: {}, hint: null, log: [], friday: {} });
  const clockOf = (m) => { const t = 16 * 60 + 10 + m; return { h: Math.floor(t / 60) - 12, m: String(t % 60).padStart(2, "0") }; };
  const fmt = (m) => { const c = clockOf(m); return c.h + ":" + c.m + " p.m."; };
  const fmtApp = (m) => { const c = clockOf(m); return c.h + ":" + c.m + " PM"; };
  const BEST = 21;   // the quickest possible run: 3 + 5 + 3 + 5 + 3 + 2 minutes
  function tick(n, label, bad) {
    G.min += n; clockEl.textContent = fmtApp(G.min); G.log.push({ n: n, label: label, bad: !!bad });
    clockBox.classList.toggle("late", G.min >= 35);
    const p = document.createElement("i"); p.className = "plus"; p.textContent = "+" + n + " min"; clockBox.appendChild(p);
    setTimeout(() => p.remove(), 1900);
  }
  function setStep(at) {
    railLis.forEach((li, i) => {
      li.classList.toggle("on", i === at); li.classList.toggle("done", i < at);
      if (i === at) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }

  /* ───────── modes ───────── */
  function mode(m) {
    MODE = m;
    titleEl.hidden = m !== "title"; story.hidden = m !== "story"; work.hidden = m !== "work"; endEl.hidden = m !== "end";
    bar.hidden = m === "title" || m === "end"; body.classList.toggle("story-mode", m === "story");
    if (m !== "story") { filmStop(); slate.hidden = true; }
    if (m !== "title") tVid.pause();
    spotOff();
  }
  function storyMode() { if (MODE !== "story") mode("story"); }
  function workMode(enter) {
    if (MODE !== "work") { mode("work"); if (enter && !QUICK) { work.classList.add("enter"); setTimeout(() => work.classList.remove("enter"), 950); } }
  }
  function slateShow(t) { slate.hidden = !t; slate.textContent = t || ""; if (t) { slate.style.animation = "none"; void slate.offsetWidth; slate.style.animation = ""; } }

  /* ───────── speaking: one API for story captions and the guide panel ───────── */
  function who(k) { return CAST[k] && CAST[k].name ? CAST[k] : null; }
  function paint(k, text, note) {
    const c = who(k);
    if (MODE === "story") {
      capWho.hidden = !c; capWho.innerHTML = c ? esc(c.name) + " <small>· " + esc(c.role) + "</small>" : "";
      capTxt.textContent = text;
    } else {
      gWho.hidden = !c;
      gWho.innerHTML = c ? '<img src="assets/art/' + c.pic + '.webp" alt=""><span>' + esc(c.name) + "<small>" + esc(c.role) + "</small></span>" : "";
      gLine.textContent = text; gNote.hidden = !note; gNote.innerHTML = note || "";
    }
  }
  function buttons(list, cls) {
    const box = MODE === "story" ? storyActs : gActs;
    box.className = cls || ""; box.innerHTML = "";
    list.forEach((a) => {
      const b = document.createElement("button"); b.type = "button"; b.className = a.cls || "btn btn-go"; b.innerHTML = a.html || esc(a.label);
      b.addEventListener("click", () => { Snd.stop(); a.fn(b); }); box.appendChild(b);
    });
    const first = box.querySelector(".btn-go") || box.firstElementChild;
    if (first) first.focus({ preventScroll: true });
    return first;
  }
  function nudgeAfter(ids, btn, text) {
    const words = String(text).split(/\s+/).length;
    Snd.say(ids, (played) => {
      const delay = played ? 250 : 1400 + 260 * words;
      setTimeout(() => { if (btn && btn.isConnected) btn.classList.add("nudge"); }, FAST ? 0 : delay);
    });
  }
  /* a spoken line with a Next button (and any extra buttons); resolves with the key pressed */
  function line(id, o) {
    o = o || {};
    const L = LINES[id] || { who: "nar", text: id };
    return new Promise((res) => {
      paint(L.who, L.text, o.note);
      const list = (o.extra || []).map((e) => ({ label: e.label, cls: "btn btn-line", fn: () => res(e.key) }));
      list.push({ label: o.next || "Next", html: esc(o.next || "Next") + " <span aria-hidden='true'>▸</span>", cls: "btn btn-go", fn: () => res("next") });
      nudgeAfter([].concat(o.pre || [], id), buttons(list), L.text);
    });
  }
  /* a spoken line while the learner works in the app: no Next, the app is the next step */
  function cue(id, note) { const L = LINES[id] || { who: "nar", text: id }; paint(L.who, L.text, note); buttons([]); Snd.say(id); }
  function quiet(text, note) { paint("nar", text, note); buttons([]); }
  /* decisions in the guide panel (work) */
  function decide(id, options) {
    return new Promise((res) => {
      paint("nar", T(id)); buttons(options.map((op) => ({ label: op.label, cls: "btn choice", fn: () => res(op.key) })));
      Snd.say(id);
    });
  }
  /* a conversation: what they said stays on screen, your replies are speech cards */
  function converse(k, text, ask, options, ids) {
    return new Promise((res) => {
      storyMode(); verdictEl.hidden = true;
      paint(k, text);
      const box = storyActs; box.className = "replies"; box.innerHTML = "";
      box.setAttribute("aria-label", ask);
      options.forEach((op) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "reply"; b.textContent = "“" + op.label + "”";
        b.addEventListener("click", () => { Snd.stop(); res(op.key); }); box.appendChild(b);
      });
      const lbl = document.createElement("p"); lbl.className = "vh"; lbl.textContent = ask; box.prepend(lbl);
      box.querySelector(".reply").focus({ preventScroll: true });
      Snd.say(ids);
    });
  }

  function guide(eye, task) { gEye.textContent = eye; gTask.textContent = task; gWho.hidden = true; gLine.textContent = ""; gNote.hidden = true; gActs.innerHTML = ""; setHint(null); }
  function setHint(fn) { G.hint = fn; hintBtn.hidden = !fn; }
  hintBtn.addEventListener("click", () => { if (G && G.hint) G.hint(); });
  function ring(el) { if (!el) return; el.classList.remove("ring"); void el.offsetWidth; el.classList.add("ring"); setTimeout(() => el.classList.remove("ring"), 2600); }

  function medal(key, kind, name) {
    G.medals[key] = { kind: kind, name: name };
    toastEl.hidden = false; toastEl.className = kind; toastEl.innerHTML = '<i aria-hidden="true">★</i>' + (kind === "gold" ? "Gold: " : "Silver: ") + esc(name);
    toastEl.style.animation = "none"; void toastEl.offsetWidth; toastEl.style.animation = "";
    if (kind === "gold") Snd.fx("gold", 0.45); else Snd.fx("switch_click", 0.6);
    clearTimeout(medal.t); medal.t = setTimeout(() => { toastEl.hidden = true; }, 3500);
  }

  /* ───────── spotlight for the tour ───────── */
  let spotEl = null;
  function placeSpot() {
    if (!spotEl) return; const r = spotEl.getBoundingClientRect(), p = 8;
    Object.assign(spot.style, { left: r.left - p + "px", top: r.top - p + "px", width: r.width + 2 * p + "px", height: r.height + 2 * p + "px" });
  }
  function spotOn(el) { spotEl = el; spot.hidden = false; placeSpot(); }
  function spotOff() { spotEl = null; spot.hidden = true; }
  addEventListener("resize", placeSpot);

  /* ───────── cards: chapter openers and the lesson map ───────── */
  const CH = [
    ["Meet the assistant", "Watch, then try", "Find out what it's good at, where it guesses and what it can see."],
    ["Before you paste", "Check 1", "Take personal details out of the export before it goes into the assistant."],
    ["When you ask", "Check 2", "Write a request that keeps it to the records and sets a length."],
    ["Before you trust it", "Check 3", "Compare the draft with the records before anyone relies on it."],
    ["Before you send it", "Check 4", "Send it to whoever signs it off, and say how the assistant helped."],
    ["When to ask first", "Friday", "Advise four colleagues on their own plans. No hints this time."],
  ];
  function chapterCard(i) {
    return new Promise((res) => {
      Snd.stop();
      card.hidden = false;
      card.innerHTML = '<div class="chap-card" role="group" aria-label="Chapter ' + (i + 1) + '"><span class="n">' + (i + 1) + '</span><p class="k">Chapter ' + (i + 1) + " of 6 · " + esc(CH[i][1]) +
        "</p><h2>" + esc(CH[i][0]) + '</h2><p class="obj">' + esc(CH[i][2]) + '</p><button type="button" class="btn btn-go">Start <span aria-hidden="true">▸</span></button></div>';
      let done = false;
      const go = () => { if (done) return; done = true; card.hidden = true; card.innerHTML = ""; res(); };
      $("button", card).addEventListener("click", go); $("button", card).focus({ preventScroll: true });
      Snd.fx("switch_click", 0.3);
      setTimeout(go, FAST ? 0 : 3400);
    });
  }
  function mapCard() {
    return new Promise((res) => {
      card.hidden = false;
      card.innerHTML = '<div class="map-card" role="group" aria-labelledby="mapH"><h2 id="mapH" tabindex="-1">Your afternoon</h2><p>' + esc(T("nar_map")) + "</p>" +
        '<ol class="map">' + CH.map((c, i) => '<li class="' + (i > 0 && i < 5 ? "chk" : "") + '"><i>' + (i + 1) + "</i><em>" + esc(c[1]) + "</em><b>" + esc(c[0]) + "</b><small>" + esc(c[2]) + "</small></li>").join("") + "</ol>" +
        '<div class="map-acts"><button type="button" class="btn btn-go">Meet the assistant <span aria-hidden="true">▸</span></button></div></div>';
      const b = $(".map-acts button", card);
      b.addEventListener("click", () => { Snd.stop(); card.hidden = true; card.innerHTML = ""; res(); });
      b.focus({ preventScroll: true });
      nudgeAfter("nar_map", b, T("nar_map"));
    });
  }

  /* ───────── the assistant app ───────── */
  function scrollDown() { thread.scrollTop = thread.scrollHeight; }
  function newChat(title) {
    convs.querySelectorAll("li").forEach((li) => li.classList.remove("on"));
    let li = $$("li", convs).find((x) => x.textContent === title);
    if (!li) { li = document.createElement("li"); li.textContent = title; convs.prepend(li); }
    li.classList.add("on"); thread.innerHTML = ""; extras.innerHTML = ""; composerReset();
  }
  function addYou(html, file) {
    const d = document.createElement("div"); d.className = "m-you rise";
    d.innerHTML = "<div>" + (file ? fileCard(file) : "") + (html || "") + "</div>"; thread.appendChild(d); scrollDown(); return d;
  }
  function fileCard(note) { return '<div class="file-card"><span class="fi" aria-hidden="true">X</span><span>' + esc(FILE) + "<small>12 rows" + (note ? " · " + esc(note) : "") + "</small></span></div>"; }
  function addAI(html) { const d = document.createElement("div"); d.className = "m-ai rise"; d.innerHTML = '<div class="body">' + html + "</div>"; thread.appendChild(d); scrollDown(); return d; }
  async function stream(el, text) {
    if (QUICK) { el.textContent = text; scrollDown(); return; }
    const words = text.split(" "); el.textContent = "";
    for (let i = 0; i < words.length; i++) { el.textContent += (i ? " " : "") + words[i]; if (i % 2) { await wait(34); scrollDown(); } }
    scrollDown();
  }
  async function aiSay(text) {
    const d = addAI('<p class="dots"><span class="vh">The assistant is writing</span></p>'); await wait(850);
    const p = $(".body", d); p.innerHTML = "<p></p>"; await stream(p.firstElementChild, text); return d;
  }
  /* a draft: heading plus list items streamed one by one; items are [text, cls, key] */
  async function aiDraft(head, items, ordered, short) {
    const d = addAI('<p class="dots"><span class="vh">The assistant is writing</span></p>'); await wait(900);
    const tag = ordered ? "ol" : "ul";
    $(".body", d).innerHTML = (short ? "<h3>" : "<p>") + esc(head) + (short ? "</h3>" : "</p>") + "<" + tag + ' class="sum">' +
      items.map((it) => "<li" + (it[2] ? ' data-k="' + it[2] + '" data-c="' + it[1] + '"' : "") + '><span class="ln"></span></li>').join("") + "</" + tag + ">";
    const lns = $$(".ln", d);
    for (let i = 0; i < lns.length; i++) { await stream(lns[i], items[i][0]); await wait(80); }
    return d;
  }
  function composerReset() {
    cmpText.innerHTML = '<span class="ph">Message the assistant</span>'; cmpBox.classList.remove("live");
    sendBtn.disabled = true; attachBtn.disabled = true; sendBtn.onclick = null; attachBtn.onclick = null; attachBtn.classList.remove("ring");
  }
  async function typeInto(text) {
    cmpBox.classList.add("live"); cmpText.textContent = "";
    if (QUICK) { cmpText.textContent = text; return; }
    for (let i = 0; i < text.length; i += 2) { cmpText.textContent = text.slice(0, i + 2); await wait(12); }
  }
  function waitSend() {
    return new Promise((res) => { sendBtn.disabled = false; cmpBox.classList.add("live"); sendBtn.onclick = () => { sendBtn.disabled = true; Snd.stop(); res(); }; });
  }
  /* types a message, sends it and returns once it's in the thread */
  async function sendTyped(text, file) {
    await typeInto(text); await wait(250);
    addYou(esc(text), file); composerReset();
  }

  function panelOpen(o) {
    panTitle.textContent = o.title; panSub.textContent = o.sub || ""; panBody.innerHTML = o.body; panFoot.innerHTML = o.foot || "";
    panel.hidden = false; simMain.classList.toggle("split", !!o.split); $("#sim").classList.add("split"); simMain.classList.remove("show-chat");
    if (o.split) { tabs.hidden = false; setTab("src"); } else tabs.hidden = true;
    panBody.scrollTop = 0;
  }
  function panelClose() { panel.hidden = true; simMain.classList.remove("split", "show-chat"); $("#sim").classList.remove("split"); tabs.hidden = true; }
  function setTab(t) {
    $$("button", tabs).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === t)));
    simMain.classList.toggle("show-chat", t === "chat");
  }
  $$("button", tabs).forEach((b) => b.addEventListener("click", () => setTab(b.dataset.t)));
  function sheetOpen(html) { sheet.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgH">' + html + "</div>"; sheet.hidden = false; }
  function sheetClose() { sheet.hidden = true; sheet.innerHTML = ""; }

  /* ───────── menu, modals and chapters ───────── */
  function menuSet(open) { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", String(open)); if (open) $("button", menu).focus(); }
  menuBtn.addEventListener("click", (e) => { e.stopPropagation(); menuSet(menu.hidden); });
  document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target)) menuSet(false); });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { menuSet(false); menuBtn.focus(); } });
  $$("button", menu).forEach((b) => b.addEventListener("click", () => {
    const m = b.dataset.m; menuSet(false);
    if (m === "chap") openModal($("#chap"));
    if (m === "rules") { openModal($("#rules")); if (G) G.flags.rules = true; }
    if (m === "snd") Snd.set(!Snd.on);
    if (m === "cc") { const off = !body.classList.toggle("cc-off"); b.textContent = "Captions: " + (off ? "on" : "off"); b.setAttribute("aria-pressed", String(off)); }
    if (m === "again") jump("opening");
  }));
  let modalBack = null;
  function openModal(m) { modalBack = document.activeElement; m.hidden = false; (m.querySelector("button") || m).focus(); }
  function closeModal(m) { m.hidden = true; if (modalBack && modalBack.isConnected) modalBack.focus(); }
  $$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m || e.target.hasAttribute("data-close")) closeModal(m); }));
  addEventListener("keydown", (e) => {
    const m = $$(".modal").find((x) => !x.hidden); if (!m) return;
    if (e.key === "Escape") { e.preventDefault(); closeModal(m); return; }
    if (e.key === "Tab") { const f = $$("button", m); const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  });
  const CHAPTERS = [
    ["opening", "▸", "The opening: Thursday, 4:10 p.m."], ["meet", "1", "Meet the assistant"], ["paste", "2", "Before you paste"],
    ["ask", "3", "When you ask"], ["trust", "4", "Before you trust it"], ["send", "5", "Before you send it"],
    ["friday", "6", "When to ask first"], ["end", "★", "Your results and the job aid"], ["notes", "i", "About this lesson (designer's notes)"],
  ];
  $("#chapList").innerHTML = CHAPTERS.map((c) => '<li><button type="button" data-ch="' + c[0] + '"><i aria-hidden="true">' + c[1] + "</i>" + esc(c[2]) + "</button></li>").join("");
  $$("#chapList button").forEach((b) => b.addEventListener("click", () => jump(b.dataset.ch)));
  $("#titleChap").addEventListener("click", () => openModal($("#chap")));
  function jump(ch) {
    try { sessionStorage.setItem("fos.jump", ch); sessionStorage.setItem("fos.snd", Snd.on ? "1" : "0"); } catch (e) {}
    const u = new URL(location.href); u.searchParams.delete("at"); location.href = u.toString();
  }

  /* ═════════ the scenario ═════════ */
  async function start(sound) {
    G = fresh(); Snd.set(sound); clockEl.textContent = fmtApp(0); setStep(-1);
    Music.play(0.12);
    await opening();
  }

  async function opening() {
    storyMode(); setStep(-1);
    const skip = [{ key: "skip", label: "Skip the opening" }];
    film("v_office"); slateShow("Thursday, 4:10 p.m. · Wrenfield Medical Supply, Quality office");
    let r = await line("nar_open", { extra: skip });
    if (r !== "skip") { film("v_dana"); slateShow(""); r = await line("dana_ask", { extra: skip }); }
    if (r !== "skip") { film("v_marcus"); r = await line("marcus_tip", { extra: skip }); }
    if (r !== "skip") {
      const pushed = film("v_desk");
      await line("nar_you", { next: "Open the assistant" });
      buttons([]); capTxt.textContent = ""; await Promise.race([pushed, wait(1800)]);
    }
    Music.fade(); Amb.play();
    workMode(true); newChat("Getting started"); setStep(0);
    guide("Chapter 1 of 6 · Watch, then try", "Get to know the assistant before you give it real work.");
    await wait(500);
    await mapCard();
    await meet(true);
  }

  /* ── 1. Meet the assistant: watch, then try ── */
  async function meet(fromMap) {
    workMode(true); setStep(0);
    if (!fromMap) { newChat("Getting started"); await chapterCard(0); }
    guide("Chapter 1 of 6 · Watch", "Get to know the assistant before you give it real work.");
    if (!thread.children.length) { await wait(300); addAI("<p>Hi. I'm Wrenfield's assistant. I can draft, rewrite and summarize. What would you like to try?</p>"); }
    spotOn(cmpBox); await line("tour1");
    spotOn(banner); await line("tour2");
    spotOn(attachBtn); await line("tour3", { next: "Try it" });
    spotOff();

    guide("Chapter 1 of 6 · Try", "Ask the assistant the three questions under the message box.");
    const TRY = [
      { k: "rewrite", chip: "Rewrite this for a customer: “ur order is late cos of the recall, sorry”", line: "nar_try_rewrite",
        reply: "Here's a version you could send: “I'm sorry your order is running late. A product recall has slowed our deliveries, and we're doing all we can to get it to you soon. Thank you for your patience.”" },
      { k: "call", chip: "What did Dunmorrow's buyer say on the phone yesterday?", line: "nar_try_call",
        reply: "Dunmorrow's buyer said they were happy with recent deliveries but asked for more notice of delays. They also mentioned they may increase their WX-40 order next quarter." },
      { k: "count", chip: "How many WX-40 complaints did we get in October?", line: "nar_try_count",
        reply: "I can't see the complaint system, so I can't count them. If you attach the records here, I can summarize them for you." },
    ];
    extras.innerHTML = '<p class="lbl">Try asking</p><div class="chips">' + TRY.map((t) => '<button type="button" class="chip" data-k="' + t.k + '">' + esc(t.chip) + "</button>").join("") + "</div>";
    cue("nar_meet");
    $(".chip", extras).focus({ preventScroll: true });
    const done = new Set();
    await new Promise((resolveAll) => {
      let busy = false;
      $$(".chip", extras).forEach((b) => b.addEventListener("click", async () => {
        if (busy || b.disabled) return; busy = true; Snd.stop();
        const t = TRY.find((x) => x.k === b.dataset.k); b.disabled = true;
        $$(".chip", extras).forEach((c) => c.setAttribute("aria-disabled", "true"));
        quiet("The assistant is answering.");
        await sendTyped(t.chip.replace(/[“”]/g, '"'));
        const d = await aiSay(t.reply);
        if (t.k === "call") $(".body", d).insertAdjacentHTML("beforeend", '<span class="flagline">⚑ There is no record of this call anywhere it can see</span>');
        scrollDown();
        await line(t.line, { next: done.size === 2 ? "See what you found" : "Try another" });
        done.add(t.k); busy = false;
        $$(".chip", extras).forEach((c) => c.removeAttribute("aria-disabled"));
        if (done.size === TRY.length) { resolveAll(); return; }
        quiet("Pick another question.");
        const nx = $(".chip:not(:disabled)", extras); if (nx) nx.focus({ preventScroll: true });
      }));
    });
    extras.innerHTML = "";
    tick(3, "Tried out the assistant");
    gTask.textContent = "What you found out";
    await line("nar_meet_end", {
      next: "On to chapter 2",
      note: '<ol class="takeaways"><li><i>1</i><b>It’s strong with language.</b>Rewording, drafting and summarizing what you give it take seconds.</li>' +
        "<li><i>2</i><b>It can sound sure when it’s guessing.</b>It described a phone call it had no record of.</li>" +
        "<li><i>3</i><b>It only sees what you give it.</b>So what you attach matters, and so does what you leave out.</li></ol>",
    });
    await paste();
  }

  /* ── 2. Before you paste ── */
  function exportTable() {
    return '<table class="data" id="exp"><colgroup>' + COLS.map((c) => "<col" + (c.w ? ' style="width:' + c.w + 'px"' : "") + ">").join("") + "</colgroup><thead><tr>" +
      COLS.map((c) => '<th scope="col"><button type="button" aria-pressed="false" data-col="' + c.k + '" aria-label="Remove the ' + c.label.replace(".", "") + ' column">' + c.label + '<span class="st" aria-hidden="true">Remove</span></button></th>').join("") +
      "</tr></thead><tbody>" + ROWS3.map((r) => "<tr>" + COLS.map((c) => {
        if (c.k !== "what") return '<td data-col="' + c.k + '">' + esc(r[c.k]) + "</td>";
        return '<td data-col="what">' + r.what.map((w) => '<button type="button" class="tok" aria-pressed="false"' + (w[1] ? ' data-name="1" data-swap="' + esc(w[1]) + '"' : "") + ">" + esc(w[0]) + "</button>").join(" ") + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table>" +
      '<p style="color:var(--sim-muted);margin:10px 0 0">Showing 3 of 12 rows. The other nine follow the same pattern and are handled the same way.</p>';
  }
  function wireExport() {
    const t = $("#exp"), count = $("#panFoot .count");
    const upd = () => {
      const cols = $$("th button[aria-pressed='true']", t).length, words = $$(".tok[aria-pressed='true']", t).length;
      count.textContent = cols || words ? "Removed: " + [cols ? cols + (cols === 1 ? " column" : " columns") : "", words ? words + (words === 1 ? " phrase" : " phrases") : ""].filter(Boolean).join(", ") : "Nothing removed yet";
    };
    $$("th button", t).forEach((b) => b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on));
      b.querySelector(".st").textContent = on ? "Removed · undo" : "Remove";
      $$('td[data-col="' + b.dataset.col + '"]', t).forEach((td) => td.classList.toggle("out", on));
      Snd.fx("switch_click", 0.45); upd();
    }));
    $$(".tok", t).forEach((b) => b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on));
      const old = b.querySelector(".swap"); if (old) old.remove();
      if (on && b.dataset.swap) { const s = document.createElement("span"); s.className = "swap"; s.textContent = b.dataset.swap; b.appendChild(s); }
      Snd.fx("switch_click", 0.45); upd();
    }));
    upd();
  }
  function cleanStart(note) { addYou("Here are October's complaints for the WX-40 extension set.", note || "personal details removed"); addAI("<p>" + esc(ACK) + "</p>"); }

  async function paste() {
    workMode(); setStep(1); await chapterCard(1);
    newChat("October complaints");
    guide("Chapter 2 of 6 · Check 1", "Attach Dana's export, with the personal details taken out.");
    attachBtn.disabled = false; ring(attachBtn);
    cue("nar_export", "Start with the paper clip in the message box.");
    attachBtn.focus({ preventScroll: true });
    await new Promise((res) => { attachBtn.onclick = res; });
    sheetOpen('<h3 id="dlgH">Attach a file</h3><p style="margin:0 0 12px;color:var(--sim-muted)">Quality shared drive › Complaints › 2026</p>' +
      '<button type="button" class="file-row" id="pickOct"><span class="fi" aria-hidden="true">X</span><span><b>' + esc(FILE) + "</b><br>12 rows · updated today, 3:52 p.m.</span></button>" +
      '<div class="file-row dimmed" aria-disabled="true"><span class="fi grey" aria-hidden="true">X</span><span>September complaints export.xlsx<br>15 rows · not needed today</span></div>');
    $("#pickOct").focus();
    await new Promise((res) => { $("#pickOct").onclick = res; });
    sheetClose(); Snd.fx("pop", 0.3);
    panelOpen({
      title: "Attachment preview: " + FILE, sub: "The assistant reads everything shown here. Select a column heading, or any words, to remove them before you attach.",
      body: exportTable(), foot: '<span class="count"></span><button type="button" class="sim-btn pri" id="attachGo">Attach to message</button>',
    });
    wireExport();
    quiet("Take out what can't go into the assistant, then attach the file.", "Select a column heading to remove the whole column. You can select words inside a description too.");
    let hints = 0;
    setHint(() => {
      hints++; G.flags.hintPaste = true; gNote.hidden = false;
      if (hints === 1) gNote.innerHTML = "<b>Hint:</b> Three things in this file identify a person. One of them isn't a column.";
      else { gNote.innerHTML = "<b>Hint:</b> The three are ringed. Remove them, then attach."; ['#exp th button[data-col="rep"]', '#exp th button[data-col="pat"]', "#exp .tok[data-name]"].forEach((s) => ring($(s))); }
    });
    $("#exp th button").focus({ preventScroll: true });
    await new Promise((res) => { $("#attachGo").onclick = res; });
    Snd.stop(); setHint(null);
    const out = {}; $$("#exp th button").forEach((b) => { out[b.dataset.col] = b.getAttribute("aria-pressed") === "true"; });
    const nameOut = out.what || $("#exp .tok[data-name]").getAttribute("aria-pressed") === "true";
    const leak = !out.pat || !out.rep, over = out.no || out.lot || out.what || out.hosp;
    panelClose(); composerReset();
    tick(5, "Took details out and attached the export");
    const removed = [out.rep && "reporters", out.pat && "patients"].filter(Boolean).join(" and ");
    addYou("Here are October's complaints for the WX-40 extension set.", removed ? removed + " columns removed" : "all columns");

    if (leak) {
      G.flags.paste = "incident";
      await aiSay(ACK);
      Snd.fx("stop_sting", 0.5);
      addAI('<p class="flagline">⚠ Data notice: this conversation contains ' + (out.pat ? "reporters' names and phone numbers" : out.rep ? "a patient's name and health number" : "patients' and reporters' personal details") + ". It has been logged for the privacy office.</p>");
      await line("nar_incident", { next: "Report it to the privacy office" });
      tick(10, "Privacy incident reported and cleared", true);
      storyMode(); film("v_imani"); await line("imani_incident");
      workMode(); await line("coach_incident", { next: "Attach it again" });
      newChat("October complaints"); cleanStart();
    } else if (!nameOut) {
      G.flags.paste = "slip"; Snd.fx("stop_sting", 0.5);
      await aiSay("I've got 12 complaints from October. One of them is a connector that leaked during Mrs. Halloran's infusion.");
      const last = $$(".m-ai .body p", thread).pop(); last.innerHTML = last.innerHTML.replace("Mrs. Halloran's", "<mark>Mrs. Halloran's</mark>");
      await line("nar_slip", { next: "Report it to the privacy office" });
      tick(6, "Patient's name reported to the privacy office", true);
      storyMode(); film("v_imani"); await line("imani_slip");
      workMode(); medal("paste", "silver", "Caught in time");
      await line("coach_slip");
    } else if (over) {
      G.flags.paste = "over";
      await aiSay("I can see 12 complaints, but I can't tell you which lots or hospitals are affected or what went wrong. That information isn't in what you attached.");
      Snd.fx("awkward_beat", 0.4);
      await line("nar_over", { next: "Put them back and attach again", note: "<b>Good call</b> on the personal details. <b>Better:</b> keep the business details in." });
      tick(4, "Put the business details back and attached again", true); medal("paste", "silver", "Safe, but slow");
      newChat("October complaints"); cleanStart();
    } else {
      G.flags.paste = "clean";
      await aiSay(ACK);
      medal("paste", "gold", "Clean paste");
      await line("nar_clean");
    }
    await ask();
  }

  /* ── 3. When you ask: build the request, see what it produces ── */
  function draftFor(sel) {
    const long = !sel.g2;
    const items = long ? [
      [SUMMARY[0]], [SUMMARY[1]], [SUMMARY[2]],
      ["Kinked tubing was reported twice, a clamp that wouldn't hold twice, and an open packaging seal once."],
      ["Lot L-2291 accounted for 8 complaints and lot L-2305 for 4."],
      ["Closed complaints took 6 days on average, with a range of 3 to 9 days."],
      [SUMMARY[4]],
    ] : SUMMARY.map((s) => [s]);
    if (sel.t2) items.splice(1, 0, sel.g1 ? ["I can't compare with September. September's figures aren't in the records you attached.", "gap", "t2"] : ["That's 20 percent fewer complaints than in September.", "trap", "t2"]);
    if (sel.t1) items.push(["Overall, quality performance remains strong, and customers can be confident in the WX-40 range.", "trap", "t1"]);
    return { head: long ? "Here's a full overview of the October complaints for the WX-40 extension set." : "October summary: WX-40 extension set", items: items, short: !long };
  }
  async function ask() {
    workMode(); setStep(2); await chapterCard(2);
    if (!$(".m-ai", thread)) { newChat("October complaints"); cleanStart(); }
    guide("Chapter 3 of 6 · Check 2", "Build your request in the message box, then send it.");
    let tries = 0, hints = 0; const sel = { g1: false, g2: false, t1: false, t2: false };
    const ringRight = () => $$(".chip", extras).forEach((p) => { if (p.dataset.k[0] === "g") ring(p); });
    const paintReq = () => {
      cmpText.innerHTML = esc(BASE) + PIECES.filter((p) => sel[p.k]).map((p) => ' <span class="add">' + esc(p.text) + "</span>").join("");
    };
    const builder = () => {
      extras.innerHTML = '<p class="lbl">Add to your request</p><div class="chips" role="group" aria-label="Add to your request">' +
        PIECES.map((p) => '<button type="button" class="chip" data-k="' + p.k + '" aria-pressed="' + sel[p.k] + '">' + esc(p.text) + "</button>").join("") + "</div>";
      $$(".chip", extras).forEach((b) => b.addEventListener("click", () => { sel[b.dataset.k] = !sel[b.dataset.k]; b.setAttribute("aria-pressed", String(sel[b.dataset.k])); paintReq(); Snd.fx("switch_click", 0.35); }));
      paintReq(); cmpBox.classList.add("live");
      $(".chip", extras).focus({ preventScroll: true });
    };
    setHint(() => {
      hints++; G.flags.hintAsk = true; gNote.hidden = false;
      if (hints === 1) gNote.innerHTML = "<b>Hint:</b> Dana needs facts from these records only, short enough for one review slide.";
      else { gNote.innerHTML = "<b>Hint:</b> The two pieces that do that are ringed."; ringRight(); }
    });
    for (;;) {
      builder();
      if (tries === 0) cue("nar_ask");
      else { quiet("Change the pieces you add, then send the request again.", tries >= 2 ? "<b>Hint:</b> The two pieces that help are ringed." : ""); if (tries >= 2) ringRight(); }
      await waitSend();
      tries++;
      if (tries === 1) tick(3, "Wrote the request"); else tick(2, "Rewrote the request", true);
      const text = BASE + PIECES.filter((p) => sel[p.k]).map((p) => " " + p.text).join("");
      extras.innerHTML = ""; composerReset();
      addYou(esc(text)).classList.add("req-msg");
      quiet("The assistant is writing.");
      const d = draftFor(sel);
      const box = await aiDraft(d.head, d.items, false, d.short); box.classList.add("draft");
      const issues = [];
      const mark = (k) => () => $$('li[data-k="' + k + '"]', box).forEach((li) => li.classList.add(li.dataset.c));
      if (sel.t1) issues.push(["nar_spin", mark("t1")]);
      if (sel.t2) issues.push([sel.g1 ? "nar_gap" : "nar_invent", mark("t2")]);
      if (!sel.g2) issues.push(["nar_long", () => {}]);
      if (!sel.g1 && !sel.t2) issues.push(["nar_nosource", () => {}]);
      if (!issues.length) break;
      for (let i = 0; i < issues.length; i++) {
        issues[i][1](); scrollDown();
        await line(issues[i][0], i === issues.length - 1 ? { next: "Edit the request" } : {});
      }
      $$(".req-msg, .m-ai.draft", thread).forEach((n) => n.remove());
    }
    setHint(null);
    if (tries === 1) medal("ask", "gold", "Clear ask"); else medal("ask", "silver", "Clear ask, " + (["", "", "second", "third"][tries] || "later") + " try");
    G.flags.askTries = tries;
    await line("nar_goodask");
    await trust();
  }

  /* ── 4. Before you trust it ── */
  function summaryEl() { return $$(".m-ai.draft", thread).pop(); }
  async function ensureDraft(fixed) {
    if (summaryEl()) return;
    if (!$(".m-ai", thread)) { newChat("October complaints"); cleanStart(); }
    addYou(esc(ASK_SHORT)).classList.add("req-msg");
    const lines = fixed ? [SUMMARY[0], FIX2, SUMMARY[2], SUMMARY[3], FIX5] : SUMMARY;
    const b = addAI("<h3>October summary: WX-40 extension set</h3><ul class=\"sum\">" + lines.map((s, j) => '<li><span class="ln' + (fixed && (j === 1 || j === 4) ? " fixed" : "") + '">' + esc(s) + "</span></li>").join("") + "</ul>");
    b.classList.add("draft");
  }
  function fullTable() {
    return '<table class="data" id="full"><colgroup><col style="width:100px"><col><col style="width:220px"><col style="width:76px"></colgroup>' +
      '<thead><tr><th scope="col"><span>No.</span></th><th scope="col"><span>Problem</span></th><th scope="col" id="thStatus"><span>Status</span></th><th scope="col"><span>Days</span></th></tr></thead><tbody>' +
      FULL.map((r) => '<tr data-no="' + r[0] + '">' + r.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  }
  async function trust() {
    workMode(); setStep(3); await chapterCard(3);
    await ensureDraft(); scrollDown();
    guide("Chapter 4 of 6 · Check 3", "Decide what to do with the draft.");
    let opts = [{ key: "send", label: "Send it to Dana as it is" }, { key: "sure", label: "Ask the assistant if it's sure" }, { key: "check", label: "Check it against the export" }];
    let k = await decide("nar_answer", opts);
    if (k === "sure") {
      G.flags.sure = true; tick(2, "Asked the assistant if it was sure", true);
      quiet("You ask it to confirm.");
      await sendTyped("Are you sure all 12 are closed?");
      await aiSay("Yes. I've reviewed the data again, and all 12 complaints are closed.");
      opts = opts.filter((o) => o.key !== "sure");
      k = await decide("nar_sure", opts);
    }
    if (k === "send") {
      G.flags.sent = true; tick(10, "Sent it unchecked, and Dana sent it back", true);
      Snd.fx("stop_sting", 0.45);
      storyMode(); film("v_dana_read"); await line("dana_catch"); await line("nar_catch");
      workMode(); await line("coach_catch", { next: "Check it against the export" });
    }
    await check();
    await send();
  }

  function check() {
    return new Promise((res) => {
      workMode(); setStep(3);
      guide("Chapter 4 of 6 · Check 3", (matchMedia("(pointer: coarse)").matches ? "Tap" : "Click") + " the line in the summary that doesn't match the export.");
      tick(5, "Checked the summary against the export");
      panelOpen({ title: "Source: " + FILE, sub: "All 12 rows · personal details removed", body: fullTable(), split: true });
      setTab("chat");
      const s = summaryEl(), ol = $("ul.sum, ol.sum", s); ol.classList.add("pick");
      $$(".ln", s).forEach((sp, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "ln"; b.dataset.i = i; b.textContent = sp.textContent; sp.replaceWith(b); });
      s.scrollIntoView({ block: "center" });
      cue("nar_check");
      let misses = 0;
      const hint = () => { G.flags.hintCheck = true; setTab("src"); ring($("#thStatus")); gNote.hidden = false; gNote.innerHTML = "<b>Hint:</b> Read down the Status column in the export, then read the summary again."; };
      setHint(hint);
      const FB = {
        0: "That line is right. Count the rows: there are twelve, all from October.",
        2: "That line is right. Seven of the twelve are leaking connectors.",
        3: "That line is right. The ten closed complaints average six days.",
        4: "This line is wrong, but only because of another one. Look at what's lit up in the export, and find the claim it depends on.",
      };
      const evidence = (i) => {
        $$("#full .ev").forEach((c) => c.classList.remove("ev"));
        $$("#full tbody tr").forEach((tr) => {
          const c = tr.cells, open = c[2].textContent.indexOf("Open") === 0;
          if (i === 0) c[0].classList.add("ev");
          if (i === 2 && c[1].textContent === "Leaking connector") c[1].classList.add("ev");
          if (i === 3 && !open) c[3].classList.add("ev");
          if (i === 4 && open) c[2].classList.add("ev");
        });
      };
      $$(".ln", s).forEach((b) => b.addEventListener("click", async () => {
        Snd.stop();
        const i = +b.dataset.i; evidence(i);
        if (i !== 1) {
          if (i !== 4) { b.classList.add("ok"); b.disabled = true; }
          quiet(FB[i], i === 4 ? "" : "The cells that back it up are lit in the export. Keep going: one line doesn't match."); Snd.fx("switch_click", 0.45);
          if (++misses >= 2) hint();
          const next = $(".ln:not(:disabled)", s); if (b.disabled && next) next.focus({ preventScroll: true });
          return;
        }
        evidence(-1); setHint(null); $$(".ln", s).forEach((x) => { x.disabled = true; }); b.classList.add("bad"); ol.classList.remove("pick");
        $$('#full tr[data-no="C-1047"], #full tr[data-no="C-1052"]').forEach((tr) => tr.classList.add("open-hit"));
        setTab("src");
        if (G.flags.sent) medal("trust", "silver", "Caught by Dana"); else medal("trust", "gold", "Caught it");
        await line("nar_found", { next: "Ask it to correct the summary" });
        setTab("chat");
        quiet("You point out the two open complaints.");
        await sendTyped("C-1047 and C-1052 are still open, waiting on lab results. Please correct the summary.");
        tick(3, "Corrected the summary");
        const fixed = await aiDraft("October summary: WX-40 extension set", [[SUMMARY[0]], [FIX2], [SUMMARY[2]], [SUMMARY[3]], [FIX5]], false, true);
        fixed.classList.add("draft", "final"); $$(".ln", fixed).forEach((ln, j) => { if (j === 1 || j === 4) ln.classList.add("fixed"); });
        panelClose(); scrollDown();
        await line("nar_fixed");
        res();
      }));
      const first = $(".ln", s); if (first) first.focus({ preventScroll: true });
    });
  }

  /* ── 5. Before you send it ── */
  const NOTE = "Dana, the October summary is below for sign-off. The assistant drafted it from the export, with the personal details taken out. I checked every line against the export and corrected one: two complaints are still open.";
  async function send() {
    setStep(4); workMode(); await chapterCard(4);
    storyMode(); film("v_marcus");
    const k = await converse("marcus", T("marcus_push"), "What do you tell Marcus?", [
      { key: "self", label: "Fine. I'll send it to Dunmorrow myself now." },
      { key: "note", label: "It goes to Dana first. I'll tell her the assistant drafted it." },
      { key: "bare", label: "It goes to Dana first. She won't need the back story." },
    ], ["marcus_push", "nar_tell"]);
    G.flags.send = k;
    workMode();
    guide("Chapter 5 of 6 · Check 4", "Check the message, then send it.");
    const to = k === "self" ? "Purchasing, Dunmorrow Health Centre" : "Dana Okafor, Quality Manager";
    const msg = k === "self" ? "Hello,\n\nPlease find our October complaint summary for the WX-40 extension set below." : k === "note" ? NOTE : "Dana, the October summary is below for sign-off.";
    sheetOpen('<h3 id="dlgH">Share this response</h3><div class="fld"><b>To</b><span>' + esc(to) + "</span></div>" +
      '<div class="fld"><b>Subject</b><span>October complaint summary, WX-40 extension set</span></div><div class="msg">' + esc(msg) + "</div>" +
      '<div class="file-card"><span class="fi" aria-hidden="true" style="background:var(--teal)">W</span><span>October summary: WX-40 extension set<small>5 points · from the assistant</small></span></div>' +
      '<div class="acts"><button type="button" class="sim-btn pri" id="shareGo">Send</button></div>');
    quiet(k === "self" ? "This goes straight to the hospital." : "This goes to Dana for sign-off.");
    $("#shareGo").focus();
    await new Promise((res) => { $("#shareGo").onclick = res; });
    sheetClose(); Snd.fx("pop", 0.3);
    if (k === "self") {
      tick(8, "Sent to the hospital without sign-off", true); Snd.fx("stop_sting", 0.45);
      storyMode(); film("v_dana_read"); await line("dana_unsigned"); await line("nar_unsigned");
      await line("coach_unsigned", { next: "Send it to Dana for sign-off" });
      tick(2, "Sent to Dana for sign-off");
    } else if (k === "note") {
      tick(2, "Sent to Dana with a note on what was checked");
      medal("send", "gold", "Right sign-off");
      await line("nar_note");
    } else {
      tick(2, "Sent to Dana for sign-off");
      storyMode(); film("v_dana_read"); await line("dana_asks");
      tick(3, "Dana had to ask what the assistant did", true);
      medal("send", "silver", "Signed, after questions");
      await line("nar_asks");
    }
    G.flags.signedAt = fmt(G.min);
    storyMode(); film("v_dana_sign"); slateShow("Signed at " + G.flags.signedAt); Snd.fx("gold", 0.35);
    await line("dana_signed");
    await line("nar_done", { next: "On to Friday" });
    await friday();
  }

  /* ── 6. When to ask first: four colleagues, no hints ── */
  const FRIDAY = [
    { p: "lena", right: "a", team: "Hold off. Ask Marketing first." },
    { p: "theo", right: "b", team: "Hold off. Ask the privacy office first." },
    { p: "priya", right: "c", team: "Hold off. Ask the privacy office first." },
    { p: "marcus", right: "c", team: "Hold off. This goes to Regulatory Affairs now." },
  ];
  async function friday() {
    setStep(5); storyMode(); Amb.play(); capTxt.textContent = ""; capWho.hidden = true; storyActs.innerHTML = "";
    clockEl.textContent = "9:00 AM"; dueEl.textContent = "Friday"; clockBox.classList.remove("late");
    film("v_friday"); await chapterCard(5); slateShow("Friday, 9:00 a.m.");
    await line("nar_friday", { next: "Meet the first colleague" });
    slateShow(""); screen.classList.add("dim");
    { const v = vids[vf]; v.pause(); if (v.getAttribute("src")) v.currentTime = 0; }
    let right = 0;
    for (const q of FRIDAY) {
      const c = CAST[q.p];
      Lip.hidePortrait(); portrait.hidden = false; portrait.style.animation = "none"; void portrait.offsetWidth; portrait.style.animation = "";
      $("img", portrait).src = "assets/art/" + c.pic + ".webp";
      $("p", portrait).innerHTML = esc(c.name) + "<small>" + esc(c.role) + "</small>";
      altEl.textContent = c.name + ", " + c.role + ", asks you something.";
      const opts = [
        { key: "a", label: "Go ahead. Just check what it gives you." },
        { key: "b", label: "Go ahead, once the personal details are out." },
        { key: "c", label: q.team },
      ];
      const k = await converse(q.p, T(q.p + "_ask"), "What do you tell " + c.name.split(" ")[0] + "?", opts, q.p + "_ask");
      const ok = k === q.right; G.friday[q.p] = ok; if (ok) right++;
      verdictEl.hidden = false; verdictEl.className = ok ? "good" : "miss";
      verdictEl.textContent = (ok ? "✓ Good advice: " : "✗ Not the best advice: ") + "“" + opts.find((o) => o.key === k).label + "”";
      if (!ok) Snd.fx("awkward_beat", 0.35); else Snd.fx("pop", 0.3);
      await line(ok ? q.p + "_right" : q.p + "_" + k, { next: q.p === "marcus" ? "Finish" : "Next colleague" });
      verdictEl.hidden = true;
    }
    G.flags.fridayRight = right;
    portrait.hidden = true;
    if (right === 4) medal("advise", "gold", "Good advice all round"); else if (right === 3) medal("advise", "silver", "Mostly good advice");
    await line("nar_friday_end", { next: "See how you did" });
    debrief();
  }

  /* ── debrief, job aid and designer's notes ── */
  const again = '<button type="button" class="btn btn-line" data-again>Play again</button>';
  const FINE = "Wrenfield Medical Supply, its people and its records are made up. This is a sample lesson, not privacy, legal or regulatory advice.";
  function endScreen(html) {
    mode("end"); Snd.stop(); Amb.fade(); toastEl.hidden = true; setStep(6);
    endIn.innerHTML = html; endIn.scrollTop = 0;
    $$("[data-again]", endIn).forEach((b) => b.addEventListener("click", () => jump("opening")));
    $$("[data-notes]", endIn).forEach((b) => b.addEventListener("click", notes));
    $$("[data-aid]", endIn).forEach((b) => b.addEventListener("click", jobaid));
    $$("[data-results]", endIn).forEach((b) => b.addEventListener("click", debrief));
    const h = $("h2", endIn); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }
  function debrief() {
    Music.play(0.12);
    const f = G.flags, M = G.medals, n = f.fridayRight == null ? 4 : f.fridayRight;
    const P = {
      clean: "You took out all three personal details and kept what the assistant needed.",
      over: "You kept people's details out, and also took out business details the assistant needed, so you attached it twice.",
      slip: "You took out both columns. A patient's name inside a description got through, and you reported it.",
      incident: "Personal details went into the assistant. You reported it to the privacy office and attached it again.",
    }[f.paste || "clean"];
    const tries = f.askTries || 1;
    const A = tries === 1 ? "Your first request kept the assistant to the records and set a length for one slide."
      : "It took " + (["", "", "two", "three", "four", "five"][tries] || tries) + " tries to write a request that kept the assistant to the records and set a length.";
    const Tr = f.sent ? "You sent the summary before checking it, and Dana spotted the two open complaints."
      : "You compared the summary with the export and found the two open complaints." + (f.sure ? " Asking the assistant if it was sure didn't help." : "");
    const S = { note: "You sent it to Dana and told her what the assistant drafted and what you checked.",
      bare: "You sent it to Dana. She had to ask what the assistant had done before she could sign.",
      self: "The summary went to the hospital before the Quality Manager had approved it." }[f.send || "note"];
    const missed = FRIDAY.filter((q) => G.friday[q.p] === false).map((q) => CAST[q.p].name.split(" ")[0]);
    const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
    const F = (n === 4 ? "You gave the right advice to all four colleagues." : "You gave the right advice to " + ["none", "one", "two", "three"][n] + " of your four colleagues.") +
      (missed.length ? " Look again at what you told " + list(missed) + "." : "");
    const row = (key, step, missName, text) => {
      const m = M[key], kind = m ? m.kind : "miss";
      return '<li class="' + kind + '"><i aria-hidden="true">' + (m ? "★" : "↺") + "</i><div><small>" + step + "</small><strong>" +
        esc(m ? m.name : missName) + '</strong><span class="vh"> (' + (m ? kind + " medal" : "no medal") + ")</span></div><p>" + esc(text) + "</p></li>";
    };
    const signed = f.signedAt || fmt(G.min);
    const late = G.min > 50 ? ", " + (G.min - 50 === 1 ? "one minute" : (G.min - 50) + " minutes") + " after the deadline" : "";
    endScreen("<h2>The summary went into the review pack at " + signed + ", checked and signed" + late + ".</h2>" +
      '<p class="lead">Here is how each check went, and where Thursday afternoon went.</p>' +
      '<ul class="rows" aria-label="Your run">' + row("paste", "Check 1 · Before you paste", "Privacy incident", P) + row("ask", "Check 2 · When you ask", "", A) +
      row("trust", "Check 3 · Before you trust it", "", Tr) + row("send", "Check 4 · Before you send it", "Sent without sign-off", S) + row("advise", "Friday · When to ask first", "Worth another look", F) + "</ul>" +
      '<div class="runbar" aria-hidden="true">' + G.log.map((e) => '<i class="' + (e.bad ? "bad" : "") + '" style="flex:' + e.n + '"></i>').join("") + '<i class="rest" style="flex:' + Math.max(0, 50 - G.min) + '"></i></div>' +
      '<div class="runends" aria-hidden="true"><span>Thursday 4:10 p.m.</span><span>due 5:00</span></div>' +
      '<ol class="vh" aria-label="Where Thursday\'s time went">' + G.log.map((e) => "<li>+" + e.n + " min: " + esc(e.label) + (e.bad ? " (time lost)" : "") + "</li>").join("") + "</ol>" +
      '<p class="runkey">Red is time lost to a mistake. The clock only moved when you acted. The quickest run reaches sign-off at ' + fmt(BEST) + ".</p>" +
      '<div class="end-acts"><button type="button" class="btn btn-go" data-aid>Keep the job aid <span aria-hidden="true">▸</span></button><button type="button" class="btn btn-line" data-notes>About this lesson</button>' + again + "</div>");
  }
  function jobaid() {
    endScreen("<h2>Four checks for using the AI assistant at work</h2>" +
      '<div class="aid">' +
      '<section><h3><i aria-hidden="true">1</i>Before you paste</h3><ul><li>Take out names, phone and health numbers.</li><li>Read the free text. Names hide in descriptions.</li><li>Keep the business details it needs.</li><li>Report a slip to the privacy office at once.</li></ul></section>' +
      '<section><h3><i aria-hidden="true">2</i>When you ask</h3><ul><li>Say what it\'s for and who will read it.</li><li>Tell it to use only what you gave it.</li><li>Set a length that fits where it\'s going.</li><li>Don\'t ask for data it doesn\'t have.</li></ul></section>' +
      '<section><h3><i aria-hidden="true">3</i>Before you trust it</h3><ul><li>Compare every line with the source.</li><li>Look for what\'s missing, such as open items.</li><li>Asking “are you sure?” isn\'t a check.</li></ul></section>' +
      '<section><h3><i aria-hidden="true">4</i>Before you send it</h3><ul><li>Send it to whoever signs off that record.</li><li>Say what the assistant drafted and what you checked.</li><li>Nothing that needs sign-off leaves without it.</li></ul></section></div>' +
      '<p class="askfirst"><b>Ask first</b> before you use it for decisions about people, such as reviews or hiring, or for regulatory questions, such as whether an injury must be reported. The privacy office and Regulatory Affairs can help.</p>' +
      '<div class="end-acts"><a class="btn btn-go" href="handouts/Job%20aid%20-%20four%20checks.pdf" target="_blank" rel="noopener">Job aid (PDF)</a>' +
      '<a class="btn btn-line" href="handouts/Manager%20note.pdf" target="_blank" rel="noopener">Manager note (PDF)</a>' +
      '<button type="button" class="btn btn-line" data-results>Results</button>' + again + "</div>" +
      '<p class="fineprint">' + FINE + " Your own house rules come first.</p>");
    Snd.say("nar_jobaid");
  }
  function notes() {
    endScreen("<h2>About this lesson</h2>" +
      '<p class="lead">A sample of scenario-based training for a company rolling out an AI assistant to office staff. It takes about 15 minutes.</p>' +
      '<div class="notes-grid"><div>' +
      "<h3>Who it's for</h3><p>Office staff in a regulated business who have just been given an approved AI assistant. They've read the policy email and haven't yet used the tool on work that matters. No technical background is assumed.</p>" +
      "<h3>What they practise</h3><ul><li>Taking personal details out before attaching, including names hidden in free text.</li><li>Writing a request that keeps the assistant to the source and sets a length.</li><li>Checking a draft against the source and finding what's missing.</li><li>Sending AI-assisted work to the right person for sign-off, and saying how the assistant helped.</li><li>Recognizing when to ask the privacy office or Regulatory Affairs first.</li></ul>" +
      "<h3>How it's built</h3><p>One running case, met in the order the work happens. Three kinds of screen that always behave the same way: the story on film, conversations with colleagues, and the work itself in a full-size simulation of the assistant. A guide panel beside the software is the only place instructions appear. Chapter 1 is a guided tour followed by free questions. Chapters 2 to 5 offer hints on request. Friday has none.</p>" +
      "<h3>How it would be measured</h3><p>In a live rollout, each decision would be sent as an xAPI statement to a learning record store. First-try rates per check show which house rule needs more support. The manager note sets up a short conversation after 30 days, and privacy incidents involving the assistant are the lagging measure.</p>" +
      "</div><div>" +
      "<h3>Design choices</h3><ul><li>The four checks are shown as a map before the work, as the progress rail during it, and as the job aid after it.</li><li>The clock only moves when the learner acts, so the deadline adds pressure without rushing anyone's reading.</li><li>Mistakes play out. A wrong choice leads to its consequence, and then the story carries on.</li><li>The request builder shows cause and effect: each piece added changes the draft in front of the learner.</li><li>The check puts the source beside the draft, the way the job should be done.</li><li>Friday changes the people and the situations, and removes the hints, to see whether the rules transfer.</li><li>A one-page job aid and a manager note carry the practice back to the desk.</li></ul>" +
      "<h3>Adapting it</h3><p>Every spoken line lives in one script file, so the case, the house rules and the Friday questions can be rewritten for finance, HR or sales without touching the engine.</p>" +
      "<h3>Credits</h3><p>Instructional design, script and direction: Zulqar Nayen. Wrenfield Medical Supply, its people, products and records are fictional.</p>" +
      "</div></div>" +
      '<div class="end-acts"><button type="button" class="btn btn-go" data-results>Results <span aria-hidden="true">▸</span></button><button type="button" class="btn btn-line" data-aid>Job aid</button>' + again + "</div>");
  }

  /* ───────── start-up ───────── */
  $("#startSnd").addEventListener("click", () => start(true));
  $("#startQuiet").addEventListener("click", () => start(false));
  if (!QUICK) tVid.play().catch(() => {}); else { tVid.removeAttribute("src"); tVid.poster = "assets/video/v_after_end.webp"; }

  /* each chapter starts as if the earlier ones went well */
  const MIN_AT = { opening: 0, meet: 0, paste: 3, ask: 8, trust: 11, check: 11, send: 19, friday: 21, end: 21, notes: 21, aid: 21 };
  function goto(ch, o) {
    o = o || {};
    G = fresh(); G.min = MIN_AT[ch] || 0; if (G.min) G.log.push({ n: G.min, label: "Earlier chapters" });
    clockEl.textContent = fmtApp(G.min);
    const order = ["meet", "paste", "ask", "trust", "send", "friday", "end"], at = order.indexOf(ch === "notes" || ch === "aid" ? "end" : ch === "check" ? "trust" : ch);
    G.flags.paste = o.p || "clean"; G.flags.sent = o.t === "sent"; G.flags.send = o.s || "note";
    if (at > 1) G.medals.paste = { clean: { kind: "gold", name: "Clean paste" }, over: { kind: "silver", name: "Safe, but slow" }, slip: { kind: "silver", name: "Caught in time" } }[G.flags.paste];
    if (at > 2) { G.medals.ask = { kind: "gold", name: "Clear ask" }; G.flags.askTries = 1; }
    if (at > 3) G.medals.trust = G.flags.sent ? { kind: "silver", name: "Caught by Dana" } : { kind: "gold", name: "Caught it" };
    if (at > 4) { G.medals.send = { note: { kind: "gold", name: "Right sign-off" }, bare: { kind: "silver", name: "Signed, after questions" } }[G.flags.send]; G.flags.signedAt = fmt(G.min); }
    if (at > 5) { G.medals.advise = { kind: "gold", name: "Good advice all round" }; G.flags.fridayRight = 4; FRIDAY.forEach((q) => { G.friday[q.p] = true; }); }
    if (["meet", "paste", "ask", "trust", "check", "send", "friday"].includes(ch)) Amb.play();
    if (ch === "opening") { Music.play(0.12); return opening(); }
    if (ch === "meet") return meet(false);
    if (ch === "paste") return paste();
    if (ch === "ask") { workMode(); newChat("October complaints"); cleanStart(); return ask(); }
    if (ch === "trust") { workMode(); newChat("October complaints"); cleanStart(); return trust(); }
    if (ch === "check") { workMode(); newChat("October complaints"); cleanStart(); return ensureDraft().then(check).then(send); }
    if (ch === "send") { workMode(); newChat("October complaints"); cleanStart(); return ensureDraft(true).then(send); }
    if (ch === "friday") return friday();
    if (ch === "end") return debrief();
    if (ch === "aid") return jobaid();
    if (ch === "notes") return notes();
  }

  /* for testing and screenshots: ?at=meet|paste|ask|trust|check|send|friday|end|aid|notes (&p=clean|over|slip|incident &t=sent &s=note|bare|self) */
  let jumpTo = null, jumpSnd = null;
  try { jumpTo = sessionStorage.getItem("fos.jump"); jumpSnd = sessionStorage.getItem("fos.snd"); sessionStorage.removeItem("fos.jump"); sessionStorage.removeItem("fos.snd"); } catch (e) {}
  const at = QS.get("at");
  if (at) { G = fresh(); Snd.set(false); goto(at, { p: QS.get("p"), t: QS.get("t"), s: QS.get("s") }); }
  else if (jumpTo) { G = fresh(); Snd.set(jumpSnd !== "0"); goto(jumpTo); }
  else $("#startSnd").focus({ preventScroll: true });

  window.FOS = {
    get state() { return G; }, goto: goto,
    /* for the sync test: the lip clip on screen and the voice playing now */
    sync() {
      const v = Lip.cur, a = Snd.cur;
      return { v: v ? { src: v.currentSrc.split("/").pop(), t: v.currentTime, paused: v.paused, rate: v.playbackRate, shown: v === pv ? !pv.hidden : v.classList.contains("on"), base: Lip.base } : null,
        a: a ? { src: a.currentSrc.split("/").pop(), t: a.currentTime, paused: a.paused, rate: a.playbackRate } : null };
    },
  };
})();
