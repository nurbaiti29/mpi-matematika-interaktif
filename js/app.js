(() => {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const STORAGE_KEY = "mpi-geometri-v1";

  const ROUTES = new Set(["home", "menu", "tujuan", "map", "misi1", "misi2", "misi3", "misi4", "video", "kuis", "reward"]);
  const PARENT = {
    home: "home", menu: "home", tujuan: "menu", map: "menu",
    misi1: "map", misi2: "map", misi3: "map", misi4: "map",
    video: "menu", kuis: "menu", reward: "menu"
  };

  function freshState() {
    return {
      name: "",
      objectivesSeen: false,
      missions: { 1: false, 2: false, 3: false, 4: false },
      quizBest: 0,
      watched: { intro: false, shapes: false, perp: false },
      sound: true
    };
  }

  function loadState() {
    const base = freshState();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        name: typeof raw.name === "string" ? raw.name.slice(0, 24) : "",
        objectivesSeen: Boolean(raw.objectivesSeen),
        missions: {
          1: Boolean(raw.missions && raw.missions[1]),
          2: Boolean(raw.missions && raw.missions[2]),
          3: Boolean(raw.missions && raw.missions[3]),
          4: Boolean(raw.missions && raw.missions[4])
        },
        quizBest: Math.max(0, Math.min(3, Number(raw.quizBest) || 0)),
        watched: {
          intro: Boolean(raw.watched && raw.watched.intro),
          shapes: Boolean(raw.watched && raw.watched.shapes),
          perp: Boolean(raw.watched && raw.watched.perp)
        },
        sound: raw.sound !== false
      };
    } catch (err) {
      return base;
    }
  }

  let state = loadState();
  let currentRoute = "home";
  let rewardConfettiShown = false;
  const sessionNarrated = new Set();

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* storage may be unavailable */ }
  }

  const missionCount = () => [1, 2, 3, 4].filter((n) => state.missions[n]).length;
  const watchedCount = () => ["intro", "shapes", "perp"].filter((k) => state.watched[k]).length;

  /* ------------------------------------------------------------------ */
  /* Audio & sound                                                       */
  /* ------------------------------------------------------------------ */

  const narration = $("#narration");
  let narrationTimer = null;
  let audioCtx = null;

  function playNarration(src) {
    if (!state.sound || !src) return;
    try {
      narration.pause();
      narration.src = src;
      narration.currentTime = 0;
      const p = narration.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (err) { /* autoplay blocked */ }
  }

  function maybeNarrate(key, src, route) {
    if (!state.sound || sessionNarrated.has(key)) return;
    sessionNarrated.add(key);
    clearTimeout(narrationTimer);
    narrationTimer = setTimeout(() => {
      if (currentRoute === route) playNarration(src);
    }, 450);
  }

  function tone(freq, dur = 0.1, type = "sine", vol = 0.055, delay = 0) {
    if (!state.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const start = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    } catch (err) { /* audio unavailable */ }
  }

  const sfx = {
    click: () => tone(720, 0.05, "sine", 0.025),
    correct: () => { tone(523.25, 0.12); tone(659.25, 0.12, "sine", 0.055, 0.09); tone(783.99, 0.18, "sine", 0.055, 0.18); },
    wrong: () => { tone(220, 0.16, "triangle", 0.045); tone(164.81, 0.22, "triangle", 0.04, 0.13); },
    complete: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, "sine", 0.05, i * 0.11)); }
  };

  function updateSoundUI() {
    const btn = $("#btnSound");
    btn.classList.toggle("muted", !state.sound);
    btn.setAttribute("aria-pressed", String(state.sound));
    btn.setAttribute("aria-label", state.sound ? "Matikan suara" : "Nyalakan suara");
  }

  $("#btnSound").addEventListener("click", () => {
    state.sound = !state.sound;
    saveState();
    updateSoundUI();
    if (!state.sound) {
      narration.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } else {
      sfx.click();
    }
  });

  function stopMedia() {
    clearTimeout(narrationTimer);
    try { narration.pause(); } catch (err) { /* noop */ }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (err) { /* noop */ }
    }
    $$("video").forEach((v) => { try { v.pause(); } catch (err) { /* noop */ } });
  }

  function speak(text) {
    if (!state.sound) {
      showToast("Suara sedang dimatikan. Nyalakan suara terlebih dahulu.");
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("Peramban ini belum mendukung bacaan otomatis.");
      return;
    }
    try {
      narration.pause();
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      utter.rate = 0.95;
      utter.pitch = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => /^id(-|_)/i.test(v.lang));
      if (idVoice) utter.voice = idVoice;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      showToast("Bacaan otomatis tidak tersedia.");
    }
  }

  /* ------------------------------------------------------------------ */
  /* UI helpers                                                          */
  /* ------------------------------------------------------------------ */

  let toastTimer = null;
  function showToast(message, ms = 2600) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  }

  function confetti(count = 64) {
    const colors = ["#ffc533", "#2f6bff", "#2fbf71", "#ff7ab8", "#7b4dff", "#ff9f1a", "#ffffff"];
    for (let i = 0; i < count; i += 1) {
      const bit = document.createElement("span");
      bit.className = "confetti";
      bit.style.left = `${Math.random() * 100}vw`;
      bit.style.background = colors[i % colors.length];
      bit.style.borderRadius = i % 3 === 0 ? "50%" : "2px";
      bit.style.width = `${6 + Math.random() * 8}px`;
      bit.style.height = `${9 + Math.random() * 10}px`;
      bit.style.animationDuration = `${2.4 + Math.random() * 2.2}s`;
      bit.style.animationDelay = `${Math.random() * 0.5}s`;
      document.body.appendChild(bit);
      setTimeout(() => bit.remove(), 5400);
    }
  }

  function updateHUD() {
    const keys = missionCount();
    const stars = state.quizBest;
    $("#keyCount").textContent = String(keys);
    $("#starCount").textContent = String(stars);

    const objectiveCard = $('.menu-card[data-go="tujuan"]');
    objectiveCard.classList.toggle("done", state.objectivesSeen);
    $('[data-progress="tujuan"]').textContent = state.objectivesSeen ? "Sudah dibuka" : "Lihat tujuan";

    const materiCard = $('.menu-card[data-go="map"]');
    materiCard.classList.toggle("done", keys === 4);
    $('[data-progress="materi"]').textContent = `${keys}/4 misi`;

    const videoCard = $('.menu-card[data-go="video"]');
    videoCard.classList.toggle("done", watchedCount() === 3);
    $('[data-progress="video"]').textContent = `${watchedCount()}/3 video`;

    const quizCard = $('.menu-card[data-go="kuis"]');
    quizCard.classList.toggle("done", stars === 3);
    $('[data-progress="kuis"]').textContent = `Bintang ${stars}/3`;

    $$(".hotspot[data-go^='misi']").forEach((spot) => {
      const n = Number(spot.dataset.go.replace("misi", ""));
      spot.classList.toggle("done", Boolean(state.missions[n]));
    });

    $$(".map-step").forEach((step) => {
      const n = Number(step.dataset.go.replace("misi", ""));
      const done = Boolean(state.missions[n]);
      step.classList.toggle("done", done);
      const stateEl = $(".ms-state", step);
      if (stateEl) stateEl.textContent = done ? "Selesai" : "Belum";
    });

    updateMissionStates();
    updateMenuTip();
    updateMapTip();
  }

  function updateMenuTip() {
    const tip = $("#menuTip");
    if (!tip) return;
    const name = state.name.trim();
    const greet = name ? `Halo, ${name}!` : "Halo, Detektif!";
    if (missionCount() === 4 && state.quizBest === 3) {
      tip.textContent = `${greet} Semua misi dan kuis sudah selesai. Kamu detektif geometri sejati!`;
    } else if (missionCount() === 4) {
      tip.textContent = `${greet} Empat kunci sudah terkumpul! Sekarang taklukkan kuis akhir untuk meraih bintang.`;
    } else {
      tip.textContent = `${greet} Pilih misi berikutnya. Setiap misi selesai, kamu mendapat satu kunci rahasia.`;
    }
  }

  function updateMapTip() {
    const tip = $("#mapTip");
    if (!tip) return;
    const done = missionCount();
    if (done === 4) {
      tip.textContent = "Semua kunci terkumpul! Peti harta karun terbuka. Saatnya membuktikan kemampuanmu di kuis akhir.";
    } else if (done === 0) {
      tip.textContent = "Mulai dari Stasiun 1: kenali sisi dan sudut pada bangun datar.";
    } else {
      tip.textContent = `${done} dari 4 kunci terkumpul. Lanjutkan perjalananmu ke stasiun berikutnya!`;
    }
    $("#btnGoQuiz").classList.toggle("btn-green", done === 4);
  }

  function updateMissionStates() {
    [1, 2, 3].forEach((n) => {
      const key = $(`#m${n}KeyState`);
      if (key) {
        key.textContent = state.missions[n] ? "Kunci misi: terbuka ✓" : "Kunci misi: terkunci";
        key.classList.toggle("open", Boolean(state.missions[n]));
      }
    });
    const f1 = $("#m1Finish");
    if (f1) { f1.disabled = !m1Complete() || Boolean(state.missions[1]); f1.textContent = state.missions[1] ? "Misi sudah selesai ✓" : "Selesaikan Misi"; }
    const f2 = $("#m2Finish");
    if (f2) { f2.disabled = !(m2.explored && m2.quiz) || Boolean(state.missions[2]); f2.textContent = state.missions[2] ? "Misi sudah selesai ✓" : "Selesaikan Misi"; }
    const f3 = $("#m3Finish");
    if (f3) { f3.disabled = !m3.achieved || Boolean(state.missions[3]); f3.textContent = state.missions[3] ? "Misi sudah selesai ✓" : "Selesaikan Misi"; }
    const f4 = $("#m4Finish");
    if (f4) { f4.disabled = m4.solved.size < 6 || Boolean(state.missions[4]); f4.textContent = state.missions[4] ? "Misi sudah selesai ✓" : "Selesaikan Misi"; }
  }

  /* ------------------------------------------------------------------ */
  /* Modal helpers                                                       */
  /* ------------------------------------------------------------------ */

  const videoModal = $("#videoModal");
  const modalVideo = $("#modalVideo");

  function openVideoModal() {
    videoModal.hidden = false;
    try { narration.pause(); } catch (err) { /* noop */ }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (err) { /* noop */ }
    }
    modalVideo.currentTime = 0;
    const p = modalVideo.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
    $(".modal-close", videoModal).focus();
  }

  function closeVideoModal() {
    modalVideo.pause();
    videoModal.hidden = true;
  }

  function closeDoneModal() {
    $("#doneModal").hidden = true;
  }

  function showDone(n) {
    const titles = {
      1: "Kunci Sisi & Sudut ditemukan!",
      2: "Kunci Garis Sejajar ditemukan!",
      3: "Kunci Garis Tegak Lurus ditemukan!",
      4: "Kunci terakhir ditemukan!"
    };
    const texts = {
      1: "Kamu berhasil mengenali sisi dan sudut pada bangun datar.",
      2: "Kamu memahami rahasia dua garis yang tidak pernah bertemu.",
      3: "Kamu berhasil membentuk sudut siku-siku 90°.",
      4: missionCount() === 4 ? "Semua kunci terkumpul! Peti harta karun di peta sudah terbuka." : "Kamu resmi menjadi detektif garis!"
    };
    $("#doneTitle").textContent = titles[n];
    $("#doneText").textContent = texts[n];
    $("#doneKeys").textContent = String(missionCount());
    $("#doneModal").hidden = false;
    const focusBtn = $("#doneModal .btn");
    if (focusBtn) focusBtn.focus();
  }

  /* ------------------------------------------------------------------ */
  /* Routing                                                             */
  /* ------------------------------------------------------------------ */

  function routeFromHash() {
    const hash = window.location.hash.replace(/^#/, "");
    return ROUTES.has(hash) ? hash : "home";
  }

  function go(route) {
    if (!ROUTES.has(route)) route = "home";
    if (window.location.hash === `#${route}`) activate(route);
    else window.location.hash = route;
  }

  function activate(route) {
    if (!ROUTES.has(route)) route = "home";
    currentRoute = route;
    stopMedia();
    closeVideoModal();
    closeDoneModal();
    $$(".screen").forEach((screen) => {
      screen.classList.toggle("active", screen.id === `screen-${route}`);
    });
    document.body.dataset.route = route;
    $("#btnBack").classList.toggle("dim", route === "home");
    $("#btnBack").disabled = route === "home";
    $("#btnBack").setAttribute("aria-disabled", String(route === "home"));
    window.scrollTo(0, 0);
    updateHUD();
    onEnter(route);
  }

  function onEnter(route) {
    switch (route) {
      case "menu":
        maybeNarrate("menu", "assets/audio/menu.wav", "menu");
        break;
      case "tujuan":
        if (!state.objectivesSeen) {
          state.objectivesSeen = true;
          saveState();
          updateHUD();
        }
        maybeNarrate("objectives", "assets/audio/objectives.wav", "tujuan");
        break;
      case "misi1": enterMision1(); break;
      case "misi2": enterMision2(); break;
      case "misi3": enterMision3(); break;
      case "misi4": enterMision4(); break;
      case "video": enterVideo(); break;
      case "kuis": startQuiz(); break;
      case "reward": renderReward(); if (!rewardConfettiShown && (missionCount() > 0 || state.quizBest > 0)) { confetti(80); rewardConfettiShown = true; } break;
      default: break;
    }
  }

  window.addEventListener("hashchange", () => activate(routeFromHash()));

  $("#btnBack").addEventListener("click", () => {
    if (currentRoute === "home") return;
    go(PARENT[currentRoute] || "home");
  });

  /* Global click delegation */
  document.addEventListener("click", (ev) => {
    const target = ev.target;

    if (target.closest("[data-close-modal]")) {
      closeVideoModal();
      return;
    }
    if (target.closest("[data-close-done]")) {
      closeDoneModal();
    }

    const videoBtn = target.closest("[data-video]");
    if (videoBtn) {
      ev.preventDefault();
      openVideoModal();
      return;
    }

    const goBtn = target.closest("[data-go]");
    if (goBtn) {
      ev.preventDefault();
      go(goBtn.dataset.go);
      return;
    }

    const speakBtn = target.closest("[data-speak]");
    if (speakBtn) {
      ev.preventDefault();
      speak(speakBtn.dataset.speak || "");
    }
  });

  document.addEventListener("click", (ev) => {
    const interactive = ev.target.closest(".btn, .menu-card, .hotspot, .choice-card, .answer-btn, .det-btn, .tab, .map-step, .playlist-item, .hud-btn");
    if (interactive && !interactive.disabled) sfx.click();
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (!videoModal.hidden) closeVideoModal();
      if (!$("#doneModal").hidden) closeDoneModal();
    }
  });

  /* ------------------------------------------------------------------ */
  /* Mission 1 — sides and angles                                        */
  /* ------------------------------------------------------------------ */

  const m1Shapes = {
    persegi: { label: "Persegi", right: true, points: [[130, 70], [390, 70], [390, 330], [130, 330]] },
    segitiga: { label: "Segitiga", right: false, points: [[260, 60], [110, 320], [410, 320]] }
  };
  const m1 = {
    shape: "persegi",
    sides: { persegi: new Set(), segitiga: new Set() },
    angles: { persegi: new Set(), segitiga: new Set() }
  };

  const unit = (from, to) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };

  function m1Complete() {
    return ["persegi", "segitiga"].every((shape) => {
      const n = m1Shapes[shape].points.length;
      return m1.sides[shape].size === n && m1.angles[shape].size === n;
    });
  }

  function m1SideLabel(a, b) {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    let dx = mx - 260;
    let dy = my - 200;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    let anchor = "middle";
    if (dx > 0.5) anchor = "start";
    else if (dx < -0.5) anchor = "end";
    return { x: mx + dx * 30, y: my + dy * 30 + 6, anchor };
  }

  function angleMark(p, u, w, right) {
    if (right) {
      const s = 26;
      const a = [p[0] + u[0] * s, p[1] + u[1] * s];
      const b = [a[0] + w[0] * s, a[1] + w[1] * s];
      const c = [p[0] + w[0] * s, p[1] + w[1] * s];
      return `M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${c[0]} ${c[1]}`;
    }
    const r = 36;
    const s = [p[0] + u[0] * r, p[1] + u[1] * r];
    const e = [p[0] + w[0] * r, p[1] + w[1] * r];
    const cross = u[0] * w[1] - u[1] * w[0];
    const sweep = cross > 0 ? 1 : 0;
    return `M${s[0]} ${s[1]} A${r} ${r} 0 0 ${sweep} ${e[0]} ${e[1]}`;
  }

  function renderM1() {
    const svg = $("#m1svg");
    const def = m1Shapes[m1.shape];
    const pts = def.points;
    const n = pts.length;
    const poly = pts.map((p) => p.join(",")).join(" ");
    let html = `<polygon points="${poly}" fill="#b79cff" opacity="0.32" pointer-events="none"/>`;

    pts.forEach((p, i) => {
      const q = pts[(i + 1) % n];
      const found = m1.sides[m1.shape].has(i);
      const lp = m1SideLabel(p, q);
      html += `<g class="m1-side${found ? " found" : ""}" data-side="${i}" tabindex="0" role="button" aria-label="Sisi ${i + 1}">
        <line class="hit" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"></line>
        <line class="line" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"></line>
        <text class="m1-label" x="${lp.x}" y="${lp.y}" text-anchor="${lp.anchor}">Sisi ${i + 1}</text>
      </g>`;
    });

    pts.forEach((p, i) => {
      const u = unit(p, pts[(i + 1) % n]);
      const w = unit(p, pts[(i - 1 + n) % n]);
      const found = m1.angles[m1.shape].has(i);
      const dist = def.right ? 46 : 58;
      const lx = p[0] + (u[0] + w[0]) * dist;
      const ly = p[1] + (u[1] + w[1]) * dist + (def.right ? 6 : -2);
      html += `<g class="m1-vertex${found ? " found" : ""}" data-vertex="${i}" tabindex="0" role="button" aria-label="Sudut ${i + 1}">
        <circle class="vertex-hit" cx="${p[0]}" cy="${p[1]}" r="30"></circle>
        <circle class="dot" cx="${p[0]}" cy="${p[1]}" r="12"></circle>
        <path class="angle-mark" d="${angleMark(p, u, w, def.right)}"></path>
        <text class="angle-label" x="${lx}" y="${ly}" text-anchor="middle">${def.right ? "90°" : "sudut"}</text>
      </g>`;
    });

    svg.innerHTML = html;

    $$(".m1-side", svg).forEach((g) => {
      const activate = () => {
        if (g.classList.contains("found")) return;
        const idx = Number(g.dataset.side);
        m1.sides[m1.shape].add(idx);
        g.classList.add("found");
        sfx.correct();
        updateM1State();
      };
      g.addEventListener("click", activate);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); activate(); }
      });
    });

    $$(".m1-vertex", svg).forEach((g) => {
      const activate = () => {
        if (g.classList.contains("found")) return;
        const idx = Number(g.dataset.vertex);
        m1.angles[m1.shape].add(idx);
        g.classList.add("found");
        sfx.correct();
        updateM1State();
      };
      g.addEventListener("click", activate);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); activate(); }
      });
    });

    updateM1State();
  }

  function updateM1State() {
    const def = m1Shapes[m1.shape];
    const n = def.points.length;
    const sideCount = m1.sides[m1.shape].size;
    const angleCount = m1.angles[m1.shape].size;
    $("#m1sideCount").textContent = String(sideCount);
    $("#m1sideTotal").textContent = String(n);
    $("#m1angleCount").textContent = String(angleCount);
    $("#m1angleTotal").textContent = String(n);

    const done = m1Complete();
    const hint = $("#m1Hint");
    if (done) {
      hint.textContent = "Hebat! Persegi punya 4 sisi dan 4 sudut; segitiga punya 3 sisi dan 3 sudut.";
      hint.className = "stage-hint good";
    } else if (sideCount === n && angleCount === n) {
      hint.textContent = `${def.label} selesai! Sekarang coba bangun lainnya.`;
      hint.className = "stage-hint good";
    } else if (sideCount === n) {
      hint.textContent = "Semua sisi ditemukan. Sekarang ketuk titik sudutnya!";
      hint.className = "stage-hint";
    } else if (angleCount === n) {
      hint.textContent = "Semua sudut ditemukan. Sekarang ketuk setiap sisi!";
      hint.className = "stage-hint";
    } else {
      hint.textContent = "Ketuk garis tepi untuk menemukan sisi, lalu ketuk titik sudutnya.";
      hint.className = "stage-hint";
    }

    const key = $("#m1KeyState");
    key.textContent = state.missions[1] ? "Kunci misi: terbuka ✓" : "Kunci misi: terkunci";
    key.classList.toggle("open", Boolean(state.missions[1]));
    updateMissionStates();
  }

  $$(".tab[data-shape]").forEach((tab) => {
    tab.addEventListener("click", () => {
      m1.shape = tab.dataset.shape;
      $$(".tab[data-shape]").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderM1();
    });
  });

  function enterMision1() {
    if (state.missions[1]) {
      Object.keys(m1Shapes).forEach((shape) => {
        const n = m1Shapes[shape].points.length;
        for (let i = 0; i < n; i += 1) {
          m1.sides[shape].add(i);
          m1.angles[shape].add(i);
        }
      });
    }
    const tab = $(`.tab[data-shape="${m1.shape}"]`);
    if (tab) {
      $$(".tab[data-shape]").forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
    }
    renderM1();
  }

  $("#m1Finish").addEventListener("click", () => {
    if (!m1Complete() || state.missions[1]) return;
    completeMission(1);
  });

  /* ------------------------------------------------------------------ */
  /* Mission 2 — parallel lines                                          */
  /* ------------------------------------------------------------------ */

  const m2 = { value: 35, explored: false, quiz: false };

  function renderM2() {
    const t = m2.value / 100;
    const len = 80 + 380 * t;
    const x1 = 260 - len / 2;
    const x2 = 260 + len / 2;
    const y1 = 105;
    const y2 = 205;
    const dist = [x1 + 16, 260, x2 - 16];
    const svg = $("#m2svg");
    svg.innerHTML = `
      <defs>
        <marker id="arrP" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#7b4dff"></path>
        </marker>
        <marker id="arrG" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#f59f00"></path>
        </marker>
      </defs>
      <text x="26" y="92" font-family="inherit" font-size="16" font-weight="800" fill="#6b4bd6">garis 1</text>
      <text x="26" y="236" font-family="inherit" font-size="16" font-weight="800" fill="#6b4bd6">garis 2</text>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y1}" stroke="#7b4dff" stroke-width="9" stroke-linecap="round" marker-start="url(#arrP)" marker-end="url(#arrP)"></line>
      <line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y2}" stroke="#7b4dff" stroke-width="9" stroke-linecap="round" marker-start="url(#arrP)" marker-end="url(#arrP)"></line>
      ${dist.map((x) => `<line x1="${x}" y1="${y1 + 6}" x2="${x}" y2="${y2 - 6}" stroke="#f59f00" stroke-width="5" stroke-linecap="round" marker-start="url(#arrG)" marker-end="url(#arrG)"></line>`).join("")}
      <text x="260" y="164" text-anchor="middle" font-family="inherit" font-size="16" font-weight="800" fill="#b97400">jarak selalu sama</text>
    `;
    const label = $("#m2rangeLabel");
    label.textContent = m2.value >= 100 ? "Maks" : `${m2.value}%`;
  }

  function updateM2State() {
    const finished = m2.explored && m2.quiz;
    const hint = $("#m2Hint");
    if (finished) {
      hint.textContent = "Misi siap diselesaikan! Garis sejajar tidak akan pernah bertemu.";
      hint.className = "stage-hint good";
    } else if (m2.explored) {
      hint.textContent = "Garis sudah diperpanjang, tetapi tetap tidak bertemu. Sekarang jawab tantangan di bawah.";
      hint.className = "stage-hint good";
    } else {
      hint.textContent = "Tarik penggeser sampai penuh. Perhatikan jarak kedua garis!";
      hint.className = "stage-hint";
    }
    $("#m2range").value = String(m2.value);
    $("#m2Finish").disabled = !finished || Boolean(state.missions[2]);
    $("#m2Finish").textContent = state.missions[2] ? "Misi sudah selesai ✓" : "Selesaikan Misi";
    const key = $("#m2KeyState");
    key.textContent = state.missions[2] ? "Kunci misi: terbuka ✓" : "Kunci misi: terkunci";
    key.classList.toggle("open", Boolean(state.missions[2]));
    updateMissionStates();
  }

  function updateM2Choices() {
    $$("#m2Choices .choice-card").forEach((btn) => {
      const isCorrect = btn.dataset.answer === "parallel";
      btn.classList.toggle("correct", m2.quiz && isCorrect);
      btn.disabled = m2.quiz;
      btn.classList.remove("wrong");
    });
    $("#m2Feedback").textContent = m2.quiz ? "Tepat! Garis B sejajar karena jaraknya selalu sama." : "";
  }

  $("#m2range").addEventListener("input", (ev) => {
    m2.value = Number(ev.target.value);
    if (m2.value >= 96) m2.explored = true;
    renderM2();
    updateM2State();
  });

  $("#m2Challenge").addEventListener("click", () => {
    const svg = $("#m2svg");
    svg.classList.remove("wiggle");
    void svg.offsetWidth;
    svg.classList.add("wiggle");
    const hint = $("#m2Hint");
    hint.textContent = "Mereka tetap tidak bertemu! Itulah rahasia garis sejajar.";
    hint.className = "stage-hint warn";
    sfx.wrong();
    setTimeout(() => { if (currentRoute === "misi2") updateM2State(); }, 1600);
  });

  $("#m2Choices").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".choice-card");
    if (!btn || btn.disabled) return;
    if (btn.dataset.answer === "parallel") {
      m2.quiz = true;
      sfx.correct();
      updateM2Choices();
      updateM2State();
    } else {
      btn.classList.add("wrong");
      $("#m2Feedback").textContent = "Belum tepat. Garis sejajar tidak berpotongan.";
      sfx.wrong();
      setTimeout(() => btn.classList.remove("wrong"), 650);
    }
  });

  function enterMision2() {
    if (state.missions[2]) {
      m2.explored = true;
      m2.quiz = true;
      m2.value = 100;
    }
    renderM2();
    updateM2Choices();
    updateM2State();
  }

  $("#m2Finish").addEventListener("click", () => {
    if (!(m2.explored && m2.quiz) || state.missions[2]) return;
    completeMission(2);
  });

  /* ------------------------------------------------------------------ */
  /* Mission 3 — perpendicular lines                                     */
  /* ------------------------------------------------------------------ */

  const m3 = { angle: 45, achieved: false };

  function renderM3() {
    const a = m3.angle;
    const rad = (a * Math.PI) / 180;
    const ox = 150;
    const oy = 245;
    const len = 210;
    const ex = ox + len * Math.cos(rad);
    const ey = oy - len * Math.sin(rad);
    const arcR = 70;
    const arcEndX = ox + arcR * Math.cos(rad);
    const arcEndY = oy - arcR * Math.sin(rad);
    const labelR = 98;
    const labelX = ox + labelR * Math.cos(rad / 2);
    const labelY = oy - labelR * Math.sin(rad / 2);
    const isRight = a === 90;
    const rightMark = isRight
      ? `<path d="M${ox + 32} ${oy} L${ox + 32} ${oy - 32} L${ox} ${oy - 32}" fill="none" stroke="#2fbf71" stroke-width="4"></path>`
      : "";
    const svg = $("#m3svg");
    svg.innerHTML = `
      <defs>
        <marker id="arrB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#2f6bff"></path>
        </marker>
        <marker id="arrR" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#7b4dff"></path>
        </marker>
      </defs>
      <line x1="${ox - 100}" y1="${oy}" x2="${ox + 330}" y2="${oy}" stroke="#2f6bff" stroke-width="9" stroke-linecap="round" marker-end="url(#arrB)"></line>
      <line x1="${ox}" y1="${oy}" x2="${ex}" y2="${ey}" stroke="#7b4dff" stroke-width="9" stroke-linecap="round" marker-end="url(#arrR)"></line>
      <path d="M${ox + arcR} ${oy} A${arcR} ${arcR} 0 0 0 ${arcEndX} ${arcEndY}" fill="none" stroke="#f59f00" stroke-width="5"></path>
      ${rightMark}
      <circle cx="${ox}" cy="${oy}" r="10" fill="#ffc533" stroke="#b97400" stroke-width="4"></circle>
      <text x="${labelX}" y="${labelY}" text-anchor="middle" font-family="inherit" font-size="26" font-weight="800" fill="${isRight ? "#128c4b" : "#b97400"}">${a}°</text>
      ${isRight ? `<text x="${ox + 116}" y="${oy + 40}" font-family="inherit" font-size="15" font-weight="800" fill="#128c4b">SUDUT SIKU-SIKU</text>` : ""}
    `;
    $("#m3angleLabel").textContent = `${a}°`;
    $("#m3range").value = String(a);

    const hint = $("#m3Hint");
    if (a === 90) {
      hint.textContent = "Sudut 90° ditemukan! Dua garis itu tegak lurus.";
      hint.className = "stage-hint good";
    } else if (m3.achieved) {
      hint.textContent = "Kamu sudah menemukan 90°. Geser kembali ke 90° untuk melihat sudut siku-siku.";
      hint.className = "stage-hint good";
    } else if (a > 80 && a < 100) {
      hint.textContent = "Hampir! Geser sedikit lagi hingga tepat 90°.";
      hint.className = "stage-hint";
    } else {
      hint.textContent = "Sudut siku-siku besarnya tepat 90°. Cari posisinya!";
      hint.className = "stage-hint";
    }
  }

  function updateM3State() {
    const key = $("#m3KeyState");
    key.textContent = state.missions[3] ? "Kunci misi: terbuka ✓" : "Kunci misi: terkunci";
    key.classList.toggle("open", Boolean(state.missions[3]));
    $("#m3Finish").disabled = !m3.achieved || Boolean(state.missions[3]);
    $("#m3Finish").textContent = state.missions[3] ? "Misi sudah selesai ✓" : "Selesaikan Misi";
    updateMissionStates();
  }

  $("#m3range").addEventListener("input", (ev) => {
    const before = m3.angle;
    let v = Number(ev.target.value);
    if (Math.abs(v - 90) <= 2) {
      v = 90;
      m3.achieved = true;
      if (before !== 90) { sfx.correct(); }
    }
    m3.angle = v;
    renderM3();
    updateM3State();
  });

  $("#m3Video").addEventListener("ended", () => {
    if (!state.watched.perp) {
      state.watched.perp = true;
      saveState();
      updateHUD();
      showToast("Video garis tegak lurus selesai ditonton.");
    }
  });
  $("#m3Video").addEventListener("play", () => { try { narration.pause(); } catch (err) { /* noop */ } });

  function enterMision3() {
    if (state.missions[3]) {
      m3.achieved = true;
      m3.angle = 90;
    }
    renderM3();
    updateM3State();
  }

  $("#m3Finish").addEventListener("click", () => {
    if (!m3.achieved || state.missions[3]) return;
    completeMission(3);
  });

  /* ------------------------------------------------------------------ */
  /* Mission 4 — detective                                               */
  /* ------------------------------------------------------------------ */

  const detectiveItems = [
    {
      id: "jendela", title: "Jendela", type: "sejajar",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#eef5ff"/><rect x="30" y="14" width="160" height="92" rx="6" fill="#d6e8ff" stroke="#2f6bff" stroke-width="6"/><path d="M110 14v92M30 60h160" stroke="#2f6bff" stroke-width="4"/><path d="M30 25h160M30 95h160" stroke="#f59f00" stroke-width="8" stroke-linecap="round"/></svg>`
    },
    {
      id: "lantai", title: "Lantai", type: "tegak",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#f3efff"/><path d="M10 30h200M10 60h200M10 90h200M40 8v104M80 8v104M120 8v104M160 8v104M200 8v104" stroke="#b9a6f0" stroke-width="2"/><path d="M15 60h190" stroke="#f59f00" stroke-width="8" stroke-linecap="round"/><path d="M120 12v96" stroke="#2f6bff" stroke-width="8" stroke-linecap="round"/><path d="M120 48h12v12" fill="none" stroke="#f59f00" stroke-width="3"/></svg>`
    },
    {
      id: "rel", title: "Rel Kereta", type: "sejajar",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#e9fff2"/><path d="M10 35h200M10 85h200" stroke="#7b4dff" stroke-width="9" stroke-linecap="round"/><path d="M30 25v20M70 25v20M110 25v20M150 25v20M190 25v20M30 75v20M70 75v20M110 75v20M150 75v20M190 75v20" stroke="#b58b55" stroke-width="6" stroke-linecap="round"/></svg>`
    },
    {
      id: "buku", title: "Buku", type: "tegak",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#fff8e9"/><rect x="42" y="20" width="138" height="82" rx="6" fill="#ffe6a1" stroke="#b97400" stroke-width="4"/><path d="M42 20h138M42 102h138M42 20v82" stroke="#2f6bff" stroke-width="4"/><path d="M50 20v82M42 94h138" stroke="#f59f00" stroke-width="8" stroke-linecap="round"/><path d="M42 102h14v-14" fill="none" stroke="#2f6bff" stroke-width="3"/></svg>`
    },
    {
      id: "pagar", title: "Pagar", type: "sejajar",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#eef8ff"/><path d="M45 18v88M75 18v88M105 18v88M135 18v88M165 18v88" stroke="#c78a3a" stroke-width="14" stroke-linecap="round"/><path d="M25 42h170M25 84h170" stroke="#8a5a20" stroke-width="6"/><path d="M45 18v88M165 18v88" stroke="#2f6bff" stroke-width="8" stroke-linecap="round"/></svg>`
    },
    {
      id: "pintu", title: "Pintu", type: "tegak",
      svg: `<svg viewBox="0 0 220 120" aria-hidden="true"><rect width="220" height="120" fill="#f3efff"/><rect x="58" y="12" width="104" height="100" rx="5" fill="#c9b7ff" stroke="#4a2bb0" stroke-width="4"/><path d="M58 12h104M58 12v100" stroke="#f59f00" stroke-width="8" stroke-linecap="round"/><path d="M58 112h104" stroke="#4a2bb0" stroke-width="4"/><path d="M58 26h14v-14" fill="none" stroke="#2f6bff" stroke-width="3"/><circle cx="146" cy="64" r="5" fill="#f59f00"/></svg>`
    }
  ];
  const m4 = { solved: new Set() };

  function renderDetective() {
    const grid = $("#detectiveGrid");
    grid.innerHTML = detectiveItems.map((item) => {
      const solved = m4.solved.has(item.id);
      return `<article class="detective-card${solved ? " solved" : ""}" data-id="${item.id}">
        <div class="dc-img">${item.svg}</div>
        <h4>${item.title}</h4>
        <div class="det-btns">
          <button class="det-btn" type="button" data-choice="sejajar" ${solved ? "disabled" : ""}>Sejajar</button>
          <button class="det-btn" type="button" data-choice="tegak" ${solved ? "disabled" : ""}>Tegak Lurus</button>
        </div>
        <p class="det-feedback">${solved ? "Tepat!" : ""}</p>
      </article>`;
    }).join("");
    updateM4State();
  }

  function updateM4State() {
    $("#m4score").textContent = String(m4.solved.size);
    const tip = $("#m4Tip");
    if (m4.solved.size === 6) {
      tip.textContent = "Luar biasa! Semua benda berhasil kamu pecahkan. Kamu benar-benar detektif garis!";
    } else if (m4.solved.size >= 4) {
      tip.textContent = "Hampir selesai! Periksa sisa benda dengan teliti.";
    } else {
      tip.textContent = "Amati gambar, lalu tentukan jenis garis yang ditandai. Enam benda menantimu!";
    }
    $("#m4Finish").disabled = m4.solved.size < 6 || Boolean(state.missions[4]);
    $("#m4Finish").textContent = state.missions[4] ? "Misi sudah selesai ✓" : "Selesaikan Misi";
    updateMissionStates();
  }

  $("#detectiveGrid").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".det-btn");
    if (!btn) return;
    const card = btn.closest(".detective-card");
    const item = detectiveItems.find((x) => x.id === card.dataset.id);
    if (!item || m4.solved.has(item.id)) return;

    if (btn.dataset.choice === item.type) {
      m4.solved.add(item.id);
      card.classList.add("solved");
      $$(".det-btn", card).forEach((b) => { b.disabled = true; });
      const fb = $(".det-feedback", card);
      fb.textContent = item.type === "sejajar" ? "Tepat! Garisnya sejajar." : "Tepat! Garisnya tegak lurus.";
      sfx.correct();
      updateM4State();
    } else {
      card.classList.remove("wiggle");
      void card.offsetWidth;
      card.classList.add("wiggle");
      const fb = $(".det-feedback", card);
      fb.textContent = "Belum tepat. Perhatikan arah garisnya.";
      sfx.wrong();
      setTimeout(() => {
        card.classList.remove("wiggle");
        if (!m4.solved.has(item.id)) fb.textContent = "";
      }, 1200);
    }
  });

  function enterMision4() {
    if (state.missions[4]) {
      detectiveItems.forEach((item) => m4.solved.add(item.id));
    }
    renderDetective();
  }

  $("#m4Finish").addEventListener("click", () => {
    if (m4.solved.size < 6 || state.missions[4]) return;
    completeMission(4);
  });

  function completeMission(n) {
    const firstTime = !state.missions[n];
    state.missions[n] = true;
    saveState();
    updateHUD();
    updateMissionStates();
    if (firstTime) {
      sfx.complete();
      confetti(40);
    }
    showDone(n);
  }

  /* ------------------------------------------------------------------ */
  /* Video                                                               */
  /* ------------------------------------------------------------------ */

  const videos = [
    { key: "intro", src: "assets/video/intro.mp4", poster: "assets/img/poster-intro.jpg", title: "Misi Rahasia: Dunia Geometri", desc: "Perkenalan petualangan mengenal unsur-unsur bangun datar." },
    { key: "shapes", src: "assets/video/shapes.mp4", poster: "assets/img/poster-shapes.jpg", title: "Pintu Rahasia Terkunci", desc: "Mengamati bentuk segitiga dan persegi panjang di balik pintu rahasia." },
    { key: "perp", src: "assets/video/perpendicular.mp4", poster: "assets/img/poster-perp.jpg", title: "Garis Tegak Lurus", desc: "Mengenal sudut siku-siku 90° pada dua garis yang berpotongan." }
  ];
  let currentVideo = 0;

  function updatePlaylist() {
    $$(".playlist-item").forEach((item, index) => {
      const v = videos[index];
      item.classList.toggle("watched", Boolean(state.watched[v.key]));
      item.classList.toggle("active", index === currentVideo);
    });
  }

  function setVideo(index, shouldPlay) {
    currentVideo = index;
    const v = videos[index];
    const player = $("#mainVideo");
    player.pause();
    player.poster = v.poster;
    player.src = v.src;
    player.load();
    $("#videoTitle").textContent = v.title;
    $("#videoDesc").textContent = v.desc;
    updatePlaylist();
    if (shouldPlay) {
      const p = player.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }

  function enterVideo() {
    setVideo(0, false);
    updatePlaylist();
  }

  $$(".playlist-item").forEach((item) => {
    item.addEventListener("click", () => {
      const index = Number(item.dataset.videoIndex);
      try { narration.pause(); } catch (err) { /* noop */ }
      setVideo(index, true);
    });
  });

  $("#mainVideo").addEventListener("ended", () => {
    const v = videos[currentVideo];
    if (!v) return;
    if (!state.watched[v.key]) {
      state.watched[v.key] = true;
      saveState();
      updateHUD();
      updatePlaylist();
      showToast("Satu video pembelajaran selesai ditonton!");
    }
  });
  $("#mainVideo").addEventListener("play", () => { try { narration.pause(); } catch (err) { /* noop */ } });

  /* ------------------------------------------------------------------ */
  /* Quiz                                                                */
  /* ------------------------------------------------------------------ */

  const squareSVG = `<svg viewBox="0 0 220 220" aria-hidden="true"><rect x="35" y="35" width="150" height="150" rx="8" fill="#b79cff" stroke="#4a2bb0" stroke-width="6"/><circle cx="35" cy="35" r="8" fill="#ffc533" stroke="#b97400" stroke-width="3"/><circle cx="185" cy="35" r="8" fill="#ffc533" stroke="#b97400" stroke-width="3"/><circle cx="185" cy="185" r="8" fill="#ffc533" stroke="#b97400" stroke-width="3"/><circle cx="35" cy="185" r="8" fill="#ffc533" stroke="#b97400" stroke-width="3"/><path d="M35 47v12M47 35H35M185 47v12M173 35h12M35 173v12M47 185H35M185 173v12M173 185h12" stroke="#f59f00" stroke-width="3"/></svg>`;
  const parallelSVG = `<svg viewBox="0 0 220 220" aria-hidden="true"><path d="M20 80h180M20 140h180" stroke="#7b4dff" stroke-width="9" stroke-linecap="round"/><path d="M110 80v60M110 86l-6-5M110 86l6-5M110 134l-6 5M110 134l6 5" stroke="#f59f00" stroke-width="4" stroke-linecap="round"/><path d="M40 86v48M180 86v48" stroke="#f59f00" stroke-width="4" stroke-linecap="round"/></svg>`;
  const perpSVG = `<svg viewBox="0 0 220 220" aria-hidden="true"><path d="M35 180h150M110 180V30" stroke="#2f6bff" stroke-width="9" stroke-linecap="round"/><path d="M110 158h22v22" fill="none" stroke="#f59f00" stroke-width="5"/><path d="M110 45V30M95 45h30" stroke="#7b4dff" stroke-width="4"/><text x="125" y="120" font-family="Arial" font-size="26" font-weight="800" fill="#b97400">90°</text></svg>`;

  const quizQuestions = [
    {
      question: "Berapa jumlah sisi dan sudut pada persegi?",
      audio: "assets/audio/quiz1.wav",
      visual: squareSVG,
      options: [
        { key: "A", text: "3 sisi dan 3 sudut" },
        { key: "B", text: "4 sisi dan 4 sudut" },
        { key: "C", text: "5 sisi dan 5 sudut" }
      ],
      correct: 1,
      explain: "Persegi memiliki 4 sisi yang sama panjang dan 4 sudut siku-siku."
    },
    {
      question: "Dua garis sejajar tidak akan pernah berpotongan meskipun diperpanjang.",
      audio: "assets/audio/quiz2.wav",
      visual: parallelSVG,
      options: [
        { key: "✓", text: "YA — pernyataan itu benar" },
        { key: "✕", text: "TIDAK — pernyataan itu salah" }
      ],
      correct: 0,
      explain: "Benar. Garis sejajar selalu berjarak sama, sehingga tidak akan pernah berpotongan."
    },
    {
      question: "Berapa besar sudut yang terbentuk dari dua garis tegak lurus?",
      audio: "assets/audio/quiz3.wav",
      visual: perpSVG,
      options: [
        { key: "A", text: "45°" },
        { key: "B", text: "90°" },
        { key: "C", text: "180°" }
      ],
      correct: 1,
      explain: "Dua garis tegak lurus berpotongan membentuk sudut siku-siku sebesar 90°."
    }
  ];

  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;
  let quizResults = [];
  let quizAudioTimer = null;

  function renderQuizDots() {
    const dots = $("#quizDots");
    dots.innerHTML = quizQuestions.map((_, i) => {
      let cls = "";
      if (i < quizResults.length) cls = quizResults[i] ? "correct" : "wrong";
      else if (i === quizIndex) cls = "active";
      return `<span class="${cls}"></span>`;
    }).join("");
  }

  function startQuiz() {
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    quizResults = [];
    $("#quizPlay").hidden = false;
    $("#quizResult").hidden = true;
    renderQuestion();
  }

  function renderQuestion() {
    clearTimeout(quizAudioTimer);
    quizAnswered = false;
    const q = quizQuestions[quizIndex];
    $("#quizNumber").textContent = `Soal 0${quizIndex + 1}`;
    $("#quizQuestion").textContent = q.question;
    $("#quizVisual").innerHTML = q.visual;
    const answers = $("#quizAnswers");
    answers.innerHTML = q.options.map((opt, i) => `<button class="answer-btn" type="button" data-index="${i}">
      <span class="ans-letter">${opt.key}</span>
      <span>${opt.text}</span>
      <span class="ans-mark" aria-hidden="true"></span>
    </button>`).join("");
    const feedback = $("#quizFeedback");
    feedback.hidden = true;
    feedback.className = "quiz-feedback";
    feedback.innerHTML = "";
    $("#btnNextQuestion").hidden = true;
    $("#btnNextQuestion").innerHTML = quizIndex === quizQuestions.length - 1
      ? `Lihat Hasil <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : `Soal Berikutnya <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    $("#btnQuizAudio").hidden = false;
    renderQuizDots();
    window.scrollTo(0, 0);

    if (state.sound) {
      quizAudioTimer = setTimeout(() => {
        if (currentRoute === "kuis" && !quizAnswered) playNarration(q.audio);
      }, 400);
    }
  }

  $("#quizAnswers").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".answer-btn");
    if (!btn || quizAnswered) return;
    quizAnswered = true;
    clearTimeout(quizAudioTimer);
    try { narration.pause(); } catch (err) { /* noop */ }
    const picked = Number(btn.dataset.index);
    const q = quizQuestions[quizIndex];
    const isCorrect = picked === q.correct;
    quizResults[quizIndex] = isCorrect;
    const buttons = $$(".answer-btn", $("#quizAnswers"));

    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === q.correct) {
        b.classList.add("correct");
        $(".ans-mark", b).textContent = "✓";
      }
      if (i === picked && !isCorrect) {
        b.classList.add("wrong");
        $(".ans-mark", b).textContent = "✕";
      }
    });

    const feedback = $("#quizFeedback");
    feedback.hidden = false;
    feedback.className = `quiz-feedback${isCorrect ? "" : " bad"}`;
    feedback.innerHTML = isCorrect
      ? `<b>Tepat!</b> ${q.explain}`
      : `<b>Belum tepat.</b> Jawaban yang benar: <b>${q.options[q.correct].text}</b>. ${q.explain}`;

    if (isCorrect) {
      quizScore += 1;
      sfx.correct();
      if (quizScore > state.quizBest) {
        state.quizBest = quizScore;
        saveState();
        updateHUD();
      }
    } else {
      sfx.wrong();
    }

    $("#btnNextQuestion").hidden = false;
    renderQuizDots();
  });

  $("#btnNextQuestion").addEventListener("click", () => {
    quizIndex += 1;
    if (quizIndex < quizQuestions.length) {
      renderQuestion();
    } else {
      showQuizResult();
    }
  });

  $("#btnQuizAudio").addEventListener("click", () => {
    const q = quizQuestions[quizIndex];
    if (q) playNarration(q.audio);
  });

  function showQuizResult() {
    clearTimeout(quizAudioTimer);
    $("#quizPlay").hidden = true;
    $("#quizResult").hidden = false;
    const score = quizScore;
    $("#resultStars").innerHTML = [0, 1, 2].map((i) => `<span class="${i < score ? "on" : ""}">★</span>`).join("");
    const titles = ["Jangan menyerah, Detektif!", "Terus berlatih, Detektif!", "Kerja bagus, Detektif!", "Sempurna, Detektif!"];
    const texts = [
      "Coba baca kembali rahasia sisi, sudut, dan garis, lalu ulangi kuisnya.",
      "Kamu sudah menemukan satu bintang. Ulangi materi dan kuis untuk bintang lainnya.",
      "Dua bintang! Sedikit lagi menuju kesempurnaan.",
      "Semua soal terjawab benar. Kamu benar-benar detektif geometri!"
    ];
    $("#resultTitle").textContent = titles[score];
    $("#resultText").textContent = texts[score];
    $("#resultScore").textContent = String(score);
    $("#resultKeys").textContent = String(missionCount());
    updateHUD();
    if (score >= 2) { sfx.complete(); confetti(50); } else { tone(330, 0.2, "sine", 0.04); }
    window.scrollTo(0, 0);
  }

  $("#btnRetryQuiz").addEventListener("click", () => {
    startQuiz();
  });

  /* ------------------------------------------------------------------ */
  /* Reward                                                              */
  /* ------------------------------------------------------------------ */

  function renderReward() {
    const name = state.name.trim() || "Detektif Cilik";
    const empty = missionCount() === 0 && state.quizBest === 0;
    $("#rewardHeadTitle").textContent = empty ? "Sertifikat Masih Kosong" : "Hebat! Kamu Detektif Geometri!";
    $("#certName").textContent = name;
    $("#certMissions").textContent = String(missionCount());
    $("#certScore").textContent = String(state.quizBest);
    $("#certStars").textContent = "★".repeat(state.quizBest) + "☆".repeat(3 - state.quizBest);
    $("#certDate").textContent = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    if (empty) {
      $("#rewardSub").textContent = "Selesaikan misi dan kuis untuk mengisi sertifikat ini.";
    } else if (missionCount() === 4) {
      $("#rewardSub").textContent = "Semua kunci rahasia berhasil kamu kumpulkan. Petualangan selesai!";
    } else {
      $("#rewardSub").textContent = "Teruskan petualangan untuk mengumpulkan semua kunci rahasia.";
    }
  }

  $("#btnPrint").addEventListener("click", () => {
    window.print();
  });

  $("#btnReplay").addEventListener("click", () => {
    const ok = window.confirm("Mulai ulang petualangan dari awal? Semua kunci dan bintang akan dihapus.");
    if (!ok) return;
    state = freshState();
    saveState();
    sessionNarrated.clear();
    m1.sides.persegi.clear(); m1.sides.segitiga.clear();
    m1.angles.persegi.clear(); m1.angles.segitiga.clear();
    m2.value = 35; m2.explored = false; m2.quiz = false;
    m3.angle = 45; m3.achieved = false;
    m4.solved.clear();
    rewardConfettiShown = false;
    $("#playerName").value = "";
    updateHUD();
    go("home");
  });

  /* ------------------------------------------------------------------ */
  /* Home input                                                          */
  /* ------------------------------------------------------------------ */

  const nameInput = $("#playerName");
  nameInput.value = state.name;
  nameInput.addEventListener("input", () => {
    state.name = nameInput.value.slice(0, 24);
    saveState();
    updateMenuTip();
  });

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  $("#btnMenuAudio").addEventListener("click", () => playNarration("assets/audio/menu.wav"));
  $("#btnTujuanAudio").addEventListener("click", () => playNarration("assets/audio/objectives.wav"));
  modalVideo.addEventListener("ended", () => {
    if (!state.watched.intro) {
      state.watched.intro = true;
      saveState();
      updateHUD();
      showToast("Video intro selesai ditonton.");
    }
  });

  updateSoundUI();
  updateHUD();
  renderM1();
  renderM2();
  renderM3();
  renderDetective();
  activate(routeFromHash());
})();