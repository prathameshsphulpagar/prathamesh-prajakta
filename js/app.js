/* Prathamesh & Prajakta — interactive invitation.
 * Flow: glitter card (swipe the glitter away or tap) -> the closed velvet (a Blender still) parts in two halves ->
 * names written over the realistic couple on the stage (a Blender still with drifting dust) -> scrolling sections
 * with a live countdown. All text comes from js/details.js (from invitation_details.json).
 */
(() => {
  "use strict";
  const D = window.INVITE;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  // ------------------------------------------------------------------ text from details
  $$("[data-k]").forEach((el) => {
    const v = get(D, el.dataset.k);
    if (v != null) el.textContent = v;
  });
  document.title = `${D.groom} & ${D.bride} · Wedding Invitation`;

  const toast = (msg) => {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast.h);
    toast.h = setTimeout(() => t.classList.remove("on"), 2600);
  };

  // ------------------------------------------------------------------ glitter
  class Glitter {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext("2d");
      this.parts = [];
      this.t = 0;
      this.progress = 0;
      this.finishing = false;
      this.done = false;
      this.finishT = 0;
      this.resize();
      addEventListener("resize", () => this.resize());
    }
    resize() {
      const r = this.c.getBoundingClientRect();
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      const ow = this.w, oh = this.h;
      this.w = r.width;
      this.h = r.height;
      this.c.width = Math.round(this.w * this.dpr);
      this.c.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.parts.length) this.spawn();
      else if (ow && oh) for (const p of this.parts) { p.x *= this.w / ow; p.y *= this.h / oh; }
    }
    spawn() {
      const n = Math.min(6500, Math.round((this.w * this.h) / 52));
      const groups = ["#ff4a4a", "#ff7a6e", "#ffd27a", "#ffeccc", "#dc283c"];
      this.groups = groups.map(() => []);
      for (let i = 0; i < n; i++) {
        const g = (Math.random() * groups.length) | 0;
        const p = { x: Math.random() * this.w, y: Math.random() * this.h, vx: 0, vy: 0, s: 0.7 + Math.random() * 1.9,
          ph: Math.random() * 6.283, sp: 1.2 + Math.random() * 4.5, live: 1, moving: false, delay: 0 };
        this.parts.push(p);
        this.groups[g].push(p);
      }
      this.colors = groups;
      this.total = n;
      this.alive = n;
    }
    kick(p, fx, fy) {
      p.vx += fx;
      p.vy += fy;
      p.moving = true;
    }
    // wind from the bottom of the screen: a front that rises as the guest keeps blowing
    blow(strength, dt) {
      if (this.finishing || strength <= 0) return;
      this.progress = Math.min(1, this.progress + strength * dt * 0.75);
      const front = this.h * (1 - this.progress * 1.2);
      for (const p of this.parts) {
        if (p.moving || p.y < front - Math.random() * 80) continue;
        const dx = (p.x - this.w / 2) / this.w;
        this.kick(p, dx * 260 * (0.5 + Math.random()) + (Math.random() - 0.5) * 90,
          -(220 + Math.random() * 380) * (0.6 + strength));
      }
      if (this.progress >= 0.85) this.finish();
    }
    swipe(x, y, dx, dy) {
      if (this.finishing) return;
      const r = 48;
      let hit = 0;
      for (const p of this.parts) {
        if (p.moving) continue;
        const ex = p.x - x, ey = p.y - y;
        if (ex * ex + ey * ey < r * r) { this.kick(p, dx * 12 + ex * 5, dy * 12 + ey * 5 - 140); hit++; }
      }
      this.progress = Math.min(1, this.progress + (hit / this.total) * 2.2);
      if (this.progress > 0.3) this.finish();
    }
    finish() {
      if (this.finishing) return;
      this.finishing = true;
      for (const p of this.parts) {
        if (p.moving) continue;
        const dx = (p.x - this.w / 2) / this.w;
        p.delay = ((this.h - p.y) / this.h) * 0.7 * Math.random();
        this.kick(p, dx * 320 + (Math.random() - 0.5) * 140, -(320 + Math.random() * 620));
      }
      this.onfinish && this.onfinish();
    }
    step(dt) {
      this.t += dt;
      if (this.finishing) this.finishT += dt;
      const { ctx, w, h } = this;
      ctx.clearRect(0, 0, w, h);
      // dark ruby card that thins out as the glitter leaves
      const card = this.finishing ? Math.max(0, 1 - this.finishT / 1.3) : 1 - this.progress * 0.35;
      if (card > 0) {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75);
        g.addColorStop(0, "#5a0a10");
        g.addColorStop(1, "#1c0204");
        ctx.globalAlpha = card;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      let alive = 0;
      for (let gi = 0; gi < this.groups.length; gi++) {
        ctx.fillStyle = this.colors[gi];
        for (const p of this.groups[gi]) {
          if (p.live <= 0) continue;
          if (p.moving) {
            if (p.delay > 0) p.delay -= dt;
            else {
              p.vx *= 0.985;
              p.vy = p.vy * 0.985 - 40 * dt;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.live -= dt * 0.55;
              if (p.y < -20 || p.x < -20 || p.x > w + 20) p.live = 0;
            }
          }
          if (p.live <= 0) continue;
          alive++;
          const tw = 0.18 + 0.82 * Math.pow(Math.max(0, Math.sin(this.t * p.sp + p.ph)), 6);
          ctx.globalAlpha = tw * Math.min(1, p.live);
          const s = p.s * (p.moving ? 0.6 + 0.4 * p.live : 1);
          ctx.fillRect(p.x, p.y, s, s);
          if (tw > 0.93 && !p.moving) {          // a little star glint
            ctx.globalAlpha = (tw - 0.93) * 8;
            ctx.fillRect(p.x - 2.5, p.y + s / 2 - 0.4, 5 + s, 0.8);
            ctx.fillRect(p.x + s / 2 - 0.4, p.y - 2.5, 0.8, 5 + s);
          }
        }
      }
      ctx.globalAlpha = 1;
      this.alive = alive;
      if (this.finishing && (alive < this.total * 0.01 || this.finishT > 2.6) && !this.done) {
        this.done = true;
        this.ondone && this.ondone();
      }
    }
  }

  // ------------------------------------------------------------------ intro sequence
  const body = document.body;
  const glitterEl = $("#glitter");
  const G = new Glitter($("#glitterCanvas"));
  const stage = $("#stage");
  const names = $("#names");
  const music = window.WeddingMusic || { arm() {}, start() {}, showButton() {} };   // js/music.js: the couple's song
  let opened = false, lastT = performance.now();
  body.classList.add("locked");

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!G.done || G.finishT < 3) G.step(dt);
    if (!G.done) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // swipe the glitter away; a tap opens straight away. The song starts softly with that first touch (browsers allow
  // sound only inside a tap: pointerdown counts for a mouse; a finger only arms it, and its pointerup / touchend
  // starts it, and if iOS didn't count the swipe, the guest's next tap anywhere does: see music.js).
  let lastPt = null, downAt = 0;
  glitterEl.addEventListener("pointerdown", (e) => {
    e.pointerType === "mouse" ? music.start() : music.arm();
    lastPt = { x: e.offsetX, y: e.offsetY };
    downAt = performance.now();
  });
  glitterEl.addEventListener("pointermove", (e) => {
    if (!lastPt) return;
    const dx = e.offsetX - lastPt.x, dy = e.offsetY - lastPt.y;
    G.swipe(e.offsetX, e.offsetY, dx, dy);
    lastPt = { x: e.offsetX, y: e.offsetY };
  });
  glitterEl.addEventListener("pointerup", () => {
    music.start();
    const tap = performance.now() - downAt < 250;
    lastPt = null;
    if (tap) G.finish();
  });

  G.onfinish = () => {
    glitterEl.classList.add("fly");
    setTimeout(openCurtains, reduced ? 0 : 900);   // the closed velvet shows under the glitter, then parts
  };
  G.ondone = () => {
    glitterEl.classList.add("gone");
    setTimeout(() => { glitterEl.hidden = true; }, 1300);
  };

  // the dance video (v_3, 2026-12-18: the 31.33 s AI tango, its 8.3 s opening played in 5 s; v_2's 2 s was "not
  // good"): its curtains open and the camera travels in once, then frame 150 (5.0 s, the dance's first step) to the
  // end loops seamlessly: the last 5 s glide back into that frame's hold (ai_research wedding README 3.23-3.25). The
  // web copy has a keyframe exactly there, so the jump back is a quick seek; it is made while the last frame shows
  // (requestVideoFrameCallback), so that frame is not held; `ended` as the fallback. 5.001 lies inside frame 150.
  const dance = $("#stOpen");
  const LOOP_FROM = 5.001;
  const loopBack = () => { dance.currentTime = LOOP_FROM; dance.play().catch(() => {}); unlock(); };
  dance.addEventListener("ended", loopBack);
  if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
    const watch = (now, meta) => {
      if (dance.duration && meta.mediaTime >= dance.duration - 0.05) loopBack();
      dance.requestVideoFrameCallback(watch);
    };
    dance.requestVideoFrameCallback(watch);
  }
  // The names are written on the waltz's bar lines (every 1.5 s of video time: 1.0, 2.5, 4.0 ... s, see style.css),
  // so they wait for the video to really play; on slow data they start after 2 s anyway, over the poster.
  function writeNames() {
    if (names.classList.contains("play")) return;
    names.classList.add("play");
    if (reduced) setTimeout(unlock, 500);
  }
  // v_2 (2026-12-18, user: "add one counter, after 25-30 seconds they can scroll ... we have to let them watch the
  // video and let them know scroll below too"): the page stays put while the dance plays through once (31 s), with a
  // ring at the bottom counting down; when the dance loops for the first time the "Scroll" hint takes its place and
  // the page starts bouncing. The count runs on the video's own clock (it waits while the video buffers); scrolling
  // opens anyway 40 s after the curtains, for slow connections. (Before: 9.5 s after the names began.)
  let unlocked = false;
  const count = $("#scrollCount"), countN = $("#scrollCountN"), arc = $("#scrollArc");
  const ARC = 100.53;                             // 2 pi r, r = 16
  function tick() {
    if (unlocked || !opened) return;
    const total = dance.duration || 31.33;
    const left = Math.max(0, total - dance.currentTime);
    countN.textContent = Math.max(1, Math.ceil(left));
    arc.style.strokeDashoffset = (ARC * (1 - left / total)).toFixed(2);
    count.classList.add("on");
  }
  dance.addEventListener("timeupdate", tick);
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    count.classList.remove("on");
    body.classList.remove("locked");
    $("#scrollHint").classList.add("on");
    nudge(0);
  }
  // When the opening is over, the whole page hops up and settles, so the next card peeks in from below: there is
  // more, scroll. Again every 6 s, three times at most, until the guest scrolls.
  const app = $("#app");
  function nudge(n) {
    if (reduced || n > 2 || scrollY > 20) return;
    app.classList.remove("nudge");
    void app.offsetWidth;                         // restart the animation
    app.classList.add("nudge");
    setTimeout(() => nudge(n + 1), 6000);
  }
  addEventListener("scroll", () => { if (scrollY > 20) app.classList.remove("nudge"); }, { passive: true });
  function openCurtains() {
    if (opened) return;
    opened = true;
    dance.addEventListener("playing", writeNames, { once: true });
    dance.play().catch(() => {});
    setTimeout(writeNames, 2000);
    setTimeout(unlock, 40000);                    // slow connections: the dance may not get through in time
    stage.classList.add("opened");
    music.showButton();
    startDust();
  }

  // dust drifting up through the light, in two bands beside the couple (they dance in the middle 25-78 % of the
  // width), so nothing is ever drawn across them
  function startDust() {
    if (reduced) return;
    const c = $("#dust"), ctx = c.getContext("2d");
    let w = 0, h = 0;
    const size = () => {
      const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    addEventListener("resize", size);
    const side = () => (Math.random() < 0.5 ? 0.04 + Math.random() * 0.15 : 0.81 + Math.random() * 0.15);
    const spawn = (anywhere) => ({ x: w * side(),
      y: anywhere ? h * (0.3 + Math.random() * 0.65) : h * (0.92 + Math.random() * 0.08),
      vx: (Math.random() - 0.5) * 3, vy: -(5 + Math.random() * 14), s: 0.6 + Math.random() * 1.5,
      ph: Math.random() * 6.283, sp: 1 + Math.random() * 3, age: 0 });
    const motes = Array.from({ length: 70 }, () => spawn(true));
    let t0 = performance.now();
    (function step(now) {
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#ffd9a6";
      for (const m of motes) {
        m.x += m.vx * dt; m.y += m.vy * dt; m.age += dt;
        const fadeTop = Math.max(0, Math.min(1, (m.y / h - 0.1) / 0.2));
        ctx.globalAlpha = (0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(now / 1000 * m.sp + m.ph)), 4)) *
          Math.min(1, m.age / 1.5) * fadeTop;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, 6.283); ctx.fill();
        if (m.y < h * 0.08 || m.x < 0 || m.x > w || (m.x > w * 0.22 && m.x < w * 0.78)) Object.assign(m, spawn(false));
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(step);
    })(t0);
  }
  $("#scrollHint").addEventListener("click", () => $("#letter").scrollIntoView({ behavior: "smooth" }));
  $("#replay").addEventListener("click", () => { scrollTo(0, 0); location.reload(); });

  // ------------------------------------------------------------------ calendar card (flip to the wedding month)
  const evDates = D.days.map((d) => new Date(d.date + "T00:00:00"));
  const target = evDates[0];
  const pagesEl = document.createElement("div");
  pagesEl.className = "cal-pages";
  $("#calendar").appendChild(pagesEl);
  const months = [-2, -1, 0].map((k) => new Date(target.getFullYear(), target.getMonth() + k, 1));
  months.reverse().forEach((m, i) => {        // wedding month at the bottom of the stack
    const pg = document.createElement("div");
    pg.className = "page paper";
    pg.style.zIndex = i + 1;
    const first = (m.getDay() + 6) % 7;          // Monday first
    const nd = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let cells = "MTWTFSS".split("").map((c) => `<span class="wd">${c}</span>`).join("");
    for (let k = 0; k < first; k++) cells += "<span></span>";
    for (let d = 1; d <= nd; d++) {
      const mark = evDates.some((e) => e.getFullYear() === m.getFullYear() && e.getMonth() === m.getMonth() && e.getDate() === d);
      cells += `<span class="d${mark ? " mark" : ""}">${d}${mark ? '<svg viewBox="0 0 46 38"><path d="M30 5C18 1 4 7 4 19s12 16 22 15 17-7 16-16S33 3 22 4"/></svg>' : ""}</span>`;
    }
    pg.innerHTML = `<h3>${m.toLocaleString("en-GB", { month: "long" })}</h3><p class="yr">${m.getFullYear()}</p><div class="grid">${cells}</div>`;
    pagesEl.appendChild(pg);
  });
  // "Turn the pages to our day": pages turn with the scroll (so fast scrolling still lands on February), finish by
  // themselves if the guest stops, and can be tapped. The wedding month never turns away.
  let flipped = 0, calTimer = null, drawn = false;
  const calPages = () => $$(".page", pagesEl).reverse();      // top page first
  const lastIdx = () => calPages().length - 1;
  function showUpTo(n) {
    const pgs = calPages();
    n = Math.min(n, pgs.length - 1);
    while (flipped < n) pgs[flipped++].classList.add("flip");
    if (flipped === pgs.length - 1 && !drawn) {
      drawn = true;
      clearInterval(calTimer);
      $$(".d.mark", pagesEl).forEach((d, i) => setTimeout(() => d.classList.add("draw"), 900 + i * 700));
    }
  }
  const turnPage = () => showUpTo(flipped + 1);
  function playCalendar() { if (!calTimer && !drawn) calTimer = setInterval(turnPage, 1400); }
  function calendarScroll() {
    const r = $("#calendar").getBoundingClientRect(), vh = innerHeight;
    if (r.top < vh * 0.9) playCalendar();                       // in view: keep turning on its own
    showUpTo(Math.floor(((vh - r.top) / (vh * 0.6)) * lastIdx()));   // bottom of screen -> 40 % from top: all turned
    if (r.bottom < vh * 0.5) showUpTo(lastIdx());               // scrolled past: always shows the wedding month
  }
  addEventListener("scroll", calendarScroll, { passive: true });
  calendarScroll();
  $("#calendar").addEventListener("click", turnPage);
  // a string of pearls hanging beside the calendar
  (() => {
    let svg = "";
    for (let i = 0; i < 34; i++) {
      const t = i / 33, x = 30 + 22 * Math.sin(t * Math.PI * 1.15) - 10 * t, y = 8 + 240 * t;
      svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.4 - 0.8 * Math.sin(t * Math.PI)).toFixed(2)}" fill="url(#pg)"/>`;
    }
    $("#pearls").innerHTML = '<defs><radialGradient id="pg" cx="35%" cy="30%"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f1e2c4"/><stop offset="1" stop-color="#a88a5a"/></radialGradient></defs>' + svg;
  })();

  // ------------------------------------------------------------------ countdown to the muhurta
  (() => {
    const el = $("#countdown");
    const end = new Date(D.countdown_to).getTime();
    const units = { d: $('[data-u="d"]', el), h: $('[data-u="h"]', el), m: $('[data-u="m"]', el), s: $('[data-u="s"]', el) };
    const pad = (n, k = 2) => String(n).padStart(k, "0");
    function tick() {
      const ms = end - Date.now();
      if (!(ms > 0)) {
        el.classList.add("done");
        $(".cd-title", el).textContent = D.countdown_done;
        return;
      }
      const v = { d: pad(Math.floor(ms / 864e5), 2), h: pad(Math.floor(ms / 36e5) % 24), m: pad(Math.floor(ms / 6e4) % 60),
        s: pad(Math.floor(ms / 1e3) % 60) };
      for (const k in v) {
        if (units[k].textContent === v[k]) continue;
        units[k].textContent = v[k];
        const flip = units[k].parentNode;    // .cd-flip
        flip.classList.remove("tick");
        void flip.offsetWidth;               // restart the flip
        flip.classList.add("tick");
      }
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    }
    tick();
  })();

  // ------------------------------------------------------------------ schedule
  $("#days").innerHTML = D.days.map((d) => `
    <div class="day reveal">
      <h3>${d.title}</h3><p>${d.label}</p>
      <ul class="timeline">${d.events.map((e, i) => `
        <li style="transition-delay:${0.25 + i * 0.35}s">
          <div class="t"><b>${e.time}</b><small>${e.ampm}</small></div><div class="dot"></div>
          <div class="e"><h4>${e.name}</h4><p>${e.note}</p></div>
        </li>`).join("")}</ul>
    </div>`).join("");

  // ------------------------------------------------------------------ venue
  const V = D.venue;
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${V.lat},${V.lng}`;
  $("#directions").href = dirUrl;

  // the letter card slides out of the envelope as the guest scrolls
  const env = $("#envelope");
  function pullLetter() {
    const r = env.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9) - 0.15));
    env.style.setProperty("--pull", (p * p * (3 - 2 * p)).toFixed(3));
  }
  addEventListener("scroll", pullLetter, { passive: true });
  pullLetter();

  // ------------------------------------------------------------------ reveal on scroll
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      en.target.classList.add("in");
      io.unobserve(en.target);
      if (en.target.contains($("#calendar"))) playCalendar();
    }
  }, { threshold: 0.18 });
  $$(".reveal").forEach((el) => io.observe(el));
  const mapIo = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      $("#map").src = `https://maps.google.com/maps?q=${V.lat},${V.lng}&z=15&output=embed`;
      mapIo.disconnect();
    }
  }, { rootMargin: "400px" });
  mapIo.observe($("#venue"));

  // petals drifting down beside and behind the arch (the canvas spans the arch's height, under it), only while on screen
  (() => {
    const arch = $("#venueArch"), frame = $("#venueFrame"), c = $("#petals"), ctx = c.getContext("2d");
    const vm = $("#varmala");                // the varmala starts when the hall comes into view, then loops:
    const vmFade = arch.querySelector(".vm-fade");
    // it ends on the garlanded couple: hold that last frame 0.5 s, dissolve to the opening frame, play again
    vm.addEventListener("ended", () => setTimeout(() => {
      vmFade.classList.add("on");
      setTimeout(() => { vm.currentTime = 0; vm.play().catch(() => {}); }, 750);
    }, 500));
    vm.addEventListener("playing", () => vmFade.classList.remove("on"));
    new IntersectionObserver((es, ob) => {
      if (es.some((e) => e.isIntersecting)) { vm.play().catch(() => {}); ob.disconnect(); }
    }, { threshold: 0.5 }).observe(arch);
    if (reduced) return;
    let w = 0, h = 0, run = false;
    const size = () => {
      c.style.top = Math.max(0, frame.offsetTop - 40) + "px";        // the gold frame's box, crest and all
      c.style.height = frame.offsetHeight + 80 + "px";
      const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const colors = ["#f2a33a", "#e8762c", "#c2263c", "#f6e7d8", "#d94a5c"];
    const spawn = (anywhere) => ({ x: Math.random() * w, y: anywhere ? Math.random() * h : -10,
      r: 2.5 + Math.random() * 3.5, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.5,
      vy: 14 + Math.random() * 22, sw: 6 + Math.random() * 12, ph: Math.random() * 6.28,
      c: colors[(Math.random() * colors.length) | 0] });
    let petals = [], t0 = 0;
    function step(now) {
      if (!run) return;
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.y += p.vy * dt; p.rot += p.vr * dt; p.ph += dt * 1.6;
        const x = p.x + Math.sin(p.ph) * p.sw;
        ctx.save(); ctx.translate(x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 0.9; ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.283); ctx.fill(); ctx.restore();
        if (p.y > h + 10) Object.assign(p, spawn(false));
      }
      requestAnimationFrame(step);
    }
    new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !run) {
          size();
          if (!petals.length) petals = Array.from({ length: 28 }, () => spawn(true));
          run = true; t0 = performance.now(); requestAnimationFrame(step);
        } else if (!e.isIntersecting) run = false;
      }
    }, { threshold: 0.2 }).observe(arch);
  })();

  // sticky reply button: visible between the intro and the reply section
  const sticky = $("#sticky");
  const vis = { intro: true, rsvp: false };
  const stickyIo = new IntersectionObserver((entries) => {
    for (const e of entries) vis[e.target.id] = e.isIntersecting;
    sticky.classList.toggle("on", !vis.intro && !vis.rsvp);
  }, { threshold: 0.05 });
  stickyIo.observe($("#intro"));
  stickyIo.observe($("#rsvp"));

  // ------------------------------------------------------------------ calendar files (with the right time zone)
  const ymd = (s) => s.replace(/-/g, "");
  const hm = (s) => s.replace(":", "") + "00";
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const fold = (line) => line.length <= 73 ? line : line.match(/.{1,73}/g).join("\r\n ");
  const evText = (d) => d.events.map((e) => `${e.time} ${e.ampm} ${e.name}`).join("\n");
  const title = (d) => `${D.groom} & ${D.bride}: ${d.events.map((e) => e.name).join(", ")}`;
  function ics() {
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PP Wedding//Invitation//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST",
      "DTSTART:19700101T000000", "END:STANDARD", "END:VTIMEZONE"];
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    D.days.forEach((d, i) => {
      L.push("BEGIN:VEVENT", `UID:pp-wedding-${d.date}-${i}@invitation`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${D.timezone}:${ymd(d.date)}T${hm(d.calendar_start)}`,
        `DTEND;TZID=${D.timezone}:${ymd(d.date)}T${hm(d.calendar_end)}`,
        fold(`SUMMARY:${esc(title(d))}`), fold(`LOCATION:${esc(V.name + ", " + V.address)}`),
        fold(`DESCRIPTION:${esc(evText(d) + "\n\nDirections: " + dirUrl)}`), "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }
  function google(d) {
    const q = new URLSearchParams({ action: "TEMPLATE", text: title(d),
      dates: `${ymd(d.date)}T${hm(d.calendar_start)}/${ymd(d.date)}T${hm(d.calendar_end)}`,
      ctz: D.timezone, location: `${V.name}, ${V.address}`, details: evText(d) });
    return `https://calendar.google.com/calendar/render?${q}`;
  }
  function openCalendar() {
    const url = URL.createObjectURL(new Blob([ics()], { type: "text/calendar" }));
    $("#calLinks").innerHTML =
      D.days.map((d) => `<a class="pill gold small" target="_blank" rel="noopener" href="${google(d)}">Google Calendar · ${d.label.split(",")[0]}</a>`).join("") +
      `<a class="pill gold small" href="${url}" download="${D.groom}-${D.bride}-wedding.ics">Apple / Outlook (.ics, both days)</a>`;
    $("#calDialog").showModal();
  }

  // ------------------------------------------------------------------ share + RSVP
  async function share() {
    const text = `You're invited to the wedding of ${D.groom} & ${D.bride} ✨ Swipe the glitter to open:`;
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text, url: location.href }); return; } catch (e) { return; }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + location.href)}`, "_blank", "noopener");
  }
  $$("[data-action]").forEach((b) => b.addEventListener("click", () =>
    (b.dataset.action === "calendar" ? openCalendar() : share())));
  $("#rsvpForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const choice = { yes: "Yes, with pleasure! 🎉", no: "Sadly, I can't come 🙏", later: "I'll reply a little later" }[f.get("come")];
    const msg = `Namaste! This is ${f.get("name")}.\nRSVP for ${D.groom} & ${D.bride}'s wedding: ${choice}` +
      (f.get("note") ? `\n\n${f.get("note")}` : "");
    const num = (D.rsvp_whatsapp || "").replace(/\D/g, "");
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    if (!num) toast("Choose the couple's chat in WhatsApp to send");
  });
})();
