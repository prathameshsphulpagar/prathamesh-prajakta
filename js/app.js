/* Prathamesh & Prajakta — interactive invitation.
 * Flow: glitter card (swipe the glitter away or tap) -> the dance video opens its velvet curtains -> names written
 * over the dancing couple, drifting dust -> scrolling sections with a live countdown. All text comes from
 * js/details.js (from invitation_details.json). v_4 (2026-12-23): the opening as a state machine, see "intro sequence".
 */
(() => {
  "use strict";
  const D = window.INVITE || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // v_4: a reload starts at the glitter, never locked half-way down the page (on a #rsvp left by the Reply button)
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  try { scrollTo({ top: 0, left: 0, behavior: "instant" }); } catch (e) { scrollTo(0, 0); }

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
      if (this.progress > 0.22) this.finish();          // v_4: a fifth (was 0.3), one ordinary swipe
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
  // v_4 (2026-12-23, from the guest's iPhone: "sometimes, if the user taps or swipes too early, the invitation becomes
  // stuck at the curtains"): one state machine, INTRO -> OPENING -> INVITATION, moved on only by the guest's own tap,
  // swipe or key, and never back.
  //  - The song and the dance both start inside that gesture, the one place phones are sure to allow it (an iPhone
  //    in Low Power or Low Data Mode refuses even a muted video anywhere else). v_3 started the dance 0.9 s later from
  //    a timer, and a swipe opened on pointermove, which no browser counts as a tap: the dance could stay on its first
  //    frame, the closed curtains, with the page locked for 40 s.
  //  - The glitter lets taps through at once and leaves by a CSS fade, a timer as the backstop: it no longer waits for
  //    animation frames, which a phone slows down to save power.
  //  - Any later tap only retries what is still not playing (the song in music.js, the videos below).
  const body = document.body;
  const glitterEl = $("#glitter");
  const G = new Glitter($("#glitterCanvas"));
  const stage = $("#stage");
  const names = $("#names");
  const dance = $("#stOpen");
  const music = window.WeddingMusic || { unlock() {}, start() {}, showButton() {} };   // js/music.js: the couple's song
  let state = "intro";                            // -> "opening" (the gesture) -> "invitation" (0.9 s later)
  let lastT = performance.now();
  body.classList.add("locked");

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    G.step(dt);
    glitterEl.classList.add("live");              // the canvas draws the card from now on (style.css did until here)
    if (!G.done && !glitterEl.hidden) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // A tap opens at once; a swipe brushes the glitter aside and opens as the finger lifts (a mouse alike; Enter or Space
  // from a keyboard; a click anywhere on the page too). A slow little brush that clears too little glitter waits for more.
  // v_4.2 fix (2026-12-23, user: "the first swipe-up gesture that opens the invitation must ALSO start the background
  // music"): an iPhone never counts the lift that ends a swipe as a tap that may start sound (only a lift within 45 pt
  // and 0.75 s of the touch: WebKit bug 212117), and sends no click after it; but it does count the finger landing
  // (touchstart) for an audio element. So the song is unlocked the moment a finger touches the card (music.unlock:
  // started and stopped at once, which lifts the phone's restriction on that one element for good) and the opening, at
  // the lift, starts it for real, tap or swipe alike. Android counts the lift itself. The dance is unlocked the same
  // way, for a phone in Low Power Mode, which treats even a muted video like that.
  let lastPt = null, downAt = 0, moved = 0, danceUnlocked = false;
  const unlockSong = () => {
    if (state !== "intro") return;
    music.unlock();
    if (danceUnlocked || !dance.paused) return;
    danceUnlocked = true;
    const p = dance.play();
    if (p && p.catch) p.catch((err) => { if (err && err.name === "NotAllowedError") danceUnlocked = false; });   // the lift will
    dance.pause();
  };
  glitterEl.addEventListener("touchstart", unlockSong, { passive: true });
  glitterEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") unlockSong();
    lastPt = { x: e.offsetX, y: e.offsetY };
    downAt = performance.now();
    moved = 0;
    try { glitterEl.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
  });
  glitterEl.addEventListener("pointermove", (e) => {
    if (!lastPt || state !== "intro") return;
    if (e.pointerType === "mouse" && !(e.buttons & 1)) { lastPt = null; return; }   // released outside the page
    const dx = e.offsetX - lastPt.x, dy = e.offsetY - lastPt.y;
    moved += Math.abs(dx) + Math.abs(dy);
    G.swipe(e.offsetX, e.offsetY, dx, dy);        // past a fifth of the glitter, the rest flies off (G.finish)
    lastPt = { x: e.offsetX, y: e.offsetY };
  });
  // the lift opens, from whichever of its events comes first; a swipe the phone takes over (pointercancel /
  // touchcancel) still opens once it has cleared enough glitter (the song then waits for the next touch)
  const lift = () => { if (lastPt && (moved < 14 || performance.now() - downAt < 250 || G.finishing)) open(); };
  const cancel = () => { if (G.finishing) open(); lastPt = null; };
  glitterEl.addEventListener("pointerup", () => { lift(); lastPt = null; });
  glitterEl.addEventListener("touchend", lift);
  glitterEl.addEventListener("pointercancel", cancel);
  glitterEl.addEventListener("touchcancel", cancel);
  glitterEl.addEventListener("click", open);
  document.addEventListener("click", (e) => {      // "tap anywhere to open" (not a click meant for another control)
    if (state === "intro" && !(e.target.closest && e.target.closest("button, a, input, textarea, select, label"))) open();
  }, true);
  glitterEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });
  G.onfinish = () => glitterEl.classList.add("fly");      // its words fade as the sparkles fly off
  // the card leaves only once the invitation is open: until then it stays to take the tap that opens it (v_4.2 fix: a
  // swipe whose lift never came used to leave the closed curtains with nothing to open them)
  G.ondone = () => { if (state !== "intro") hideGlitter(); else glitterEl.classList.remove("fly"); };

  // INTRO -> OPENING, inside the guest's gesture. Any later call does nothing (the retries are below and in music.js).
  function open() {
    if (state !== "intro") return;
    state = "opening";
    music.start();                                // the song,
    stage.classList.add("hold");                  // the dance (hidden on its closed curtains while the glitter flies),
    playDance();
    G.finish();                                   // the glitter a swipe left flies off too,
    // and lets every tap through from now on: a moment later, so a tap's own click (which an iPhone sends only to an
    // element that listens for it) still lands on the card and can retry the song
    setTimeout(() => glitterEl.classList.add("open"), 400);
    if (G.done) hideGlitter();
    if (document.activeElement === glitterEl) glitterEl.blur();
    glitterEl.removeAttribute("tabindex");
    glitterEl.setAttribute("aria-hidden", "true");
    setTimeout(rollCurtains, reduced ? 0 : 900);
    setTimeout(hideGlitter, 3200);                // backstop for the canvas's own end (G.ondone)
  }
  function hideGlitter() {
    if (glitterEl.classList.contains("gone")) return;
    glitterEl.classList.add("gone");              // style.css fades it out in 1.2 s
    const drop = () => { glitterEl.hidden = true; };
    glitterEl.addEventListener("transitionend", (e) => { if (e.target === glitterEl) drop(); });
    setTimeout(drop, 1400);
  }

  // Phones may refuse to start a video outside a tap (an iPhone in Low Power or Low Data Mode, even a muted one): a
  // refused video is started again inside the guest's next tap, wherever it lands.
  const retries = new Map();                      // refused video -> how to start it again
  function playVideo(v, retry, refused) {
    const p = v.play();
    if (p && p.catch) p.catch((err) => {
      if ((err && err.name === "AbortError") || !v.paused) return;   // a pause, or a newer play() that went through
      retries.set(v, retry);
      if (refused) refused();
    });
  }
  // (v_4.2: also the touchstart that begins a scroll, which an iPhone counts for media)
  ["touchstart", "pointerup", "touchend", "click", "keydown"].forEach((t) => document.addEventListener(t, () => {
    if (state === "opening" && dance.paused) retries.set(dance, playDance);   // refused a moment ago, in this same lift
    if (!retries.size) return;
    const again = [...retries.values()];
    retries.clear();
    again.forEach((f) => f());
  }, { capture: true, passive: true }));

  // the dance (v_3, 2026-12-18: the 31.33 s AI tango, its 8.3 s opening played in 5 s; v_2's 2 s was "not
  // good"): its curtains open and the camera travels in once, then frame 150 (5.0 s, the dance's first step) to the
  // end loops seamlessly: the last 5 s glide back into that frame's hold (ai_research wedding README 3.23-3.25). The
  // web copy has a keyframe exactly there, so the jump back is a quick seek; it is made while the last frame shows
  // (requestVideoFrameCallback), so that frame is not held; the film's own loop as the fallback (v_6.1, below). 5.001
  // lies inside frame 150.
  // v_4: the opening gesture starts it hidden (.hold, the stage showing the same closed curtains as its background);
  // 0.9 s on it goes back to its first frame and shows, so the curtains part just as before. A playing video needs no
  // further permission, so no timer can be refused. Should the phone refuse it all the same, the stage shows the
  // dance's first step as a still (.still) rather than the closed curtains, the page opens after 4 s, and the next tap
  // plays the dance from that step.
  // v_6.1 (2026-12-25; reported: left open about 3 minutes, the dance froze and stopped looping): the film never ends
  // any more. The jump back needs a frame callback for the last frame, which is on screen for 33 ms; whenever none came
  // (frames dropped or throttled; in Safari a callback asked for just after a seek may never come, WebKit bug 283662,
  // which left every later loop to the fallback), the film ran into its end, where the browser pauses it, and `ended`
  // had to start it again from here, outside any tap: refused, the stage froze on the still until a tap; cut short
  // (AbortError, ignored), the dance stood still for good, nothing looked at it again. Any loop could fall into it, so
  // it could hold for a few loops, then stop. A late callback races the end as well (seen in a slowed-down test: the
  // player had ended when the jump came). Now the film has `loop`: past its end the browser goes back to 0 and plays
  // on by itself, never paused, and that seek is turned at once to the first step; half a second after each seek the
  // playhead must have moved, or the dance is started again; the watcher asks for its next frame before it seeks, and
  // again after a seek that left it without frames, and while its callbacks come only every few frames it jumps from
  // the last one before the end; a pause the page did not make, while the page is on screen, is undone a moment later.
  const LOOP_FROM = 5.001;
  dance.loop = true;
  const playDance = () => playVideo(dance, resumeDance, () => { if (state === "invitation") stillStage(); });
  function resumeDance() {
    if (dance.error || dance.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) dance.load();   // a failed fetch: anew
    if (stage.classList.contains("still")) {
      if (dance.currentTime < LOOP_FROM) dance.currentTime = LOOP_FROM;
      dance.addEventListener("playing", () => stage.classList.remove("still"), { once: true });
    }
    playDance();
  }
  function stillStage() {
    if (stage.classList.contains("still") || !dance.paused) return;
    stage.classList.add("still");
    stage.classList.remove("hold");
    writeNames();
    setTimeout(unlock, 4000);
  }
  const loopBack = () => { dance.currentTime = LOOP_FROM; playDance(); unlock(); };
  // v_6.1: once the dance is past its opening, any seek back into it (the film's own loop, at its end) goes on to the
  // first step instead
  let danceOn = false;
  dance.addEventListener("timeupdate", () => {
    if (dance.currentTime >= LOOP_FROM && !stage.classList.contains("hold")) danceOn = true;
  });
  // (at most once a second: a seek the browser cannot make, with no data at the first step yet, falls back to 0 and would
  // come straight back here, seek after seek, for ever; then the film plays on from its opening, still looping)
  let redirected = -1e9;
  dance.addEventListener("seeking", () => {
    if (!danceOn || dance.currentTime >= LOOP_FROM - 0.5 || performance.now() - redirected < 1000) return;
    redirected = performance.now();
    loopBack();
  });
  let rearm = null;
  if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
    let ask = 0, seen = 0, lastMT = 0;
    const watch = (now, meta) => {
      seen = performance.now();
      ask = dance.requestVideoFrameCallback(watch);   // v_6.1: asked before the seek below, not just after it
      // v_6.1: the last frame, or, while the callbacks come only every few frames (a busy phone), the last one before
      // the end (a frame or two early, rather than the end); the playhead too must be there, so that a stale frame
      // time after a seek never jumps again
      const step = Math.min(0.12, Math.max(0, meta.mediaTime - lastMT));
      lastMT = meta.mediaTime;
      if (dance.duration && meta.mediaTime >= dance.duration - Math.max(0.05, step + 0.01) &&
          dance.currentTime > dance.duration - 0.5) loopBack();
    };
    ask = dance.requestVideoFrameCallback(watch);
    rearm = () => {                               // no frame for a while, though it plays: the callback was lost
      if (performance.now() - seen < 250) return;
      if (dance.cancelVideoFrameCallback) dance.cancelVideoFrameCallback(ask);
      ask = dance.requestVideoFrameCallback(watch);
    };
  }
  // v_6.1: half a second after a seek, playing with data to play, the playhead must have moved (a jump that lost the
  // race with the end can leave a phone's player stopped while the page still counts it as playing)
  dance.addEventListener("seeked", () => {
    const at = dance.currentTime;
    setTimeout(() => {
      if (dance.paused || dance.seeking || document.hidden) return;
      if (dance.readyState > 2 && Math.abs(dance.currentTime - at) < 0.05) { dance.pause(); playDance(); }
      if (rearm) rearm();
    }, 500);
  });
  // back from another app or tab, the dance carries on (should the phone want a tap for that, the retry takes it);
  // v_6.1: so it does a moment after any pause the page did not make while it is on screen
  const carryOn = () => { if (!document.hidden && state === "invitation" && dance.paused && !retries.has(dance)) playDance(); };
  document.addEventListener("visibilitychange", carryOn);
  dance.addEventListener("pause", () => setTimeout(carryOn, 400));

  // OPENING -> INVITATION, 0.9 s after the gesture: the curtains part, the names come on the dance's bar lines, the
  // song's button shows; the page may scroll on at the dance's first loop (counted down in the corner), and in any
  // case 40 s on, or 9 s on if the dance hasn't got going (slow data).
  function rollCurtains() {
    if (state !== "opening") return;
    state = "invitation";
    stage.classList.add("opened");
    music.showButton();
    startDust();
    setTimeout(writeNames, 2000);                 // slow data: the names come over the poster anyway
    setTimeout(unlock, 40000);
    setTimeout(() => { if (dance.currentTime < 1) unlock(); }, 9000);
    if (retries.has(dance) && dance.paused) { stillStage(); return; }
    const show = () => {
      if (!stage.classList.contains("hold")) return;
      stage.classList.remove("hold");
      if (!dance.paused && dance.readyState > 2) writeNames();
      else dance.addEventListener("playing", writeNames, { once: true });
    };
    if (dance.currentTime > 0.04) {               // it ran under the glitter: back to the closed curtains, then show
      dance.addEventListener("seeked", show, { once: true });
      dance.currentTime = 0;
      setTimeout(show, 700);
    } else show();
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
  // the page starts bouncing. The count runs on the video's own clock (it waits while the video buffers).
  let unlocked = false;
  const count = $("#scrollCount"), countN = $("#scrollCountN"), arc = $("#scrollArc");
  const ARC = 100.53;                             // 2 pi r, r = 16
  function tick() {
    if (unlocked || state !== "invitation" || stage.classList.contains("hold")) return;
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

  // dust drifting up through the light, in two bands beside the couple (they dance in the middle 25-78 % of the
  // width), so nothing is ever drawn across them; v_4: only while the stage is on screen
  function startDust() {
    if (reduced || startDust.on) return;
    startDust.on = true;
    const c = $("#dust"), ctx = c.getContext("2d");
    let w = 0, h = 0, run = false, t0 = 0;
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
    function step(now) {
      if (!run) return;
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
    }
    new IntersectionObserver((entries) => {
      const on = entries[entries.length - 1].isIntersecting;
      if (on && !run) { run = true; t0 = performance.now(); requestAnimationFrame(step); }
      run = on;
    }).observe(stage);
  }
  $("#scrollHint").addEventListener("click", () => $("#letter").scrollIntoView({ behavior: "smooth" }));
  $("#replay").addEventListener("click", () => { scrollTo(0, 0); location.reload(); });

  // ------------------------------------------------------------------ calendar (v_5: a medallion that twirls to our day)
  // v_5 (2026-12-24, user: "chnage the calander shaped its too square i dont like this / make new calander that should
  // match the vibe of western theme dance and all still have bit indian touch / take help from agnes to render"): the
  // months sit in an oval gilt ballroom medallion (Agnes: rococo scrolls, a lotus crest, a lotus-bud foot, rubies) that
  // stands on the opening's gold ring stage, an Agnes rangoli inlaid in its floor, under a follow-spot. Each change of
  // month is one waltz bar, counted ek - don - teen: it sinks and winds back, spins a full turn (the couple in gold on its
  // back flashes past), overshoots and settles; a natural turn into January, a reverse turn into February. February
  // curtsies, red ink circles the 9th and the 10th, and marigold petals fall at its feet.
  // One flat element turns, with perspective() in its own transform: no preserve-3d and no backface-visibility (Safari's
  // engine, WebKit, showed the backs of nested 3D pages over their fronts, 3.33). The face drawn is chosen from the
  // angle and changes only edge-on, where the medallion is a line; at rest every transform is cleared (crisp text).
  const evDates = D.days.map((d) => new Date(d.date + "T00:00:00"));
  const target = evDates[0];
  const months = [-2, -1, 0].map((k) => new Date(target.getFullYear(), target.getMonth() + k, 1));   // December, January, February
  const calEl = $("#calendar"), track = $("#calTrack"), stickyEl = $("#calSticky"), stageEl = $("#calStage"), datesEl = $("#dates"), hintEl = $("#calHint");
  const backdropEl = $("#calBackdrop");
  const dancer = $(".tw-dancer", calEl), medal = $(".tw-body", calEl), plaque = $(".tw-plaque", calEl), backEl = $(".tw-back", calEl);
  const shadeEl = $(".tw-shade", calEl), rim = $(".tw-rim", calEl), glint = $(".tw-glint", calEl), beam = $(".tw-beam", calEl);
  const slabEl = $(".tw-slab", calEl), gloss = $(".tw-gloss", calEl);
  // v_5.2 (user: "it is not looking like mirror at all / gave some thickness to it / it should look like morror is
  // rotating"): the medallion's depth, SLABS layers of its silhouette from the back of the frame to just behind its face,
  // deepest first (painted first), lit like a rounded gold edge: dark at the back and front, bright in the middle
  const SLABS = 10, slabs = [];
  for (let i = 0; i < SLABS; i++) {
    const e = document.createElement("i"), u = (i + 0.5) / SLABS, lit = Math.sin(Math.PI * u);
    const mix = (c0, c1, t) => c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
    e.style.backgroundColor = `rgb(${mix([74, 48, 12], [240, 210, 140], lit * 0.9).join(",")})`;
    slabEl.appendChild(e);
    slabs.push(e);
  }
  const rangoli = $(".tw-rangoli", calEl), spark = $(".tw-spark", calEl), hems = $$(".tw-hem", calEl), shadowEl = $(".tw-shadow", calEl);
  const petalsEl = $(".tw-petals", calEl);
  // the muhurta (the event the details call the auspicious muhurta: 11:30 on the wedding day), never countdown_to
  const muh = (() => { for (const d of D.days) for (const e of d.events || []) if (/muhurta/i.test(e.note || "")) return { day: d, e }; return null; })();
  const faces = months.map((m, i) => {
    const first = (m.getDay() + 6) % 7;                    // Monday first
    const nd = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let cells = "MTWTFSS".split("").map((c, k) => `<span class="wd${k === 6 ? " su" : ""}">${c}</span>`).join("");
    for (let k = 0; k < first; k++) cells += "<span></span>";
    for (let d = 1; d <= nd; d++) {
      const mark = evDates.some((e) => e.getFullYear() === m.getFullYear() && e.getMonth() === m.getMonth() && e.getDate() === d);
      const su = (first + d - 1) % 7 === 6 ? " su" : "";
      cells += `<span class="d${su}${mark ? " mark" : ""}">${mark ? '<i class="glow"></i>' : ""}${d}${mark ? '<svg viewBox="0 0 46 38"><path pathLength="140" d="M30 5C18 1 4 7 4 19s12 16 22 15 17-7 16-16S33 3 22 4"/></svg>' : ""}</span>`;
    }
    const note = i === months.length - 1 ? `<p class="tw-note">${D.days.map((d) => `<b>${+d.date.slice(8)}</b> · ${d.cal_note || d.title}`).join("<br>")}</p>` : "";
    const el = document.createElement("div");
    el.className = "tw-month" + (i ? "" : " on");
    el.innerHTML = `<svg class="tw-lotus" aria-hidden="true"><use href="#invLotus"/></svg><h3>${m.toLocaleString("en-GB", { month: "long" })}</h3>` +
      `<p class="yr"><b>${m.getFullYear()}</b></p><i class="tw-rule"></i>` +
      `<div class="tw-grid">${cells}</div>${note}`;
    plaque.insertBefore(el, backEl);
    return el;
  });
  // role="img": what a screen reader says instead of three grids
  calEl.setAttribute("aria-label", `${D.save_title}: ` + D.days.map((d) => `${d.label}, ${(d.cal_note || d.title).toLowerCase()}` +
    (muh && muh.day === d ? `, muhurta ${muh.e.time} ${muh.e.ampm}` : "")).join("; "));
  const circles = $$(".d.mark path", plaque), glows = $$(".d.mark .glow", plaque), noteEl = $(".tw-note", plaque);
  // marigold petals and gold sparks: fixed lanes and rest places, so where each one is is a pure function of the scroll.
  // v_5.1 (user: "the flowers are falling when date came to feb increase it bit more take help from agen"): 32 instead of
  // 16, real petals cut from an Agnes flat lay (petals.webp: 12 cells, marigold orange, yellow, rose red), sizes varied
  const PET = [];
  for (let i = 0; i < 32; i++) {
    const e = document.createElement("i");
    const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    if (i % 6 === 5) e.className = "g";                   // a gold spark
    else {
      const px = Math.round(14 + 9 * r(7));
      e.style.cssText = `width:${px}px;height:${px}px;margin:${-px / 2}px 0 0 ${-px / 2}px;background-position:${(Math.floor(r(8) * 12) * 100 / 11).toFixed(3)}% 0`;
    }
    petalsEl.appendChild(e);
    PET.push({ e, a: Math.PI * (0.06 + 0.88 * ((i * 0.618) % 1)), rr: 0.45 + 0.5 * ((i * 0.37) % 1), lane: r(1), d: 0.66 * ((i * 0.381) % 1),
      sw: 5 + 7 * r(4), ph: 6.28 * r(5), rot: 200 + 300 * r(6) });
  }
  // "Turn the pages to our day". v_4.2 (2026-12-23, user: "Implement Apple-Style Scroll-Driven Calendar Animation ...
  // it should feel like I am controlling a video using the scroll wheel"): the calendar has its own stretch of the page
  // (#calTrack). While the guest scrolls through it, the velvet, the title and the calendar stay pinned on screen
  // (position: sticky, style.css) and the scroll position itself drives the dance; scrolling up plays it backwards. Each
  // frame reads the scroll progress once and eases toward it (no CSS transitions, no timers, nothing to tap). Without
  // sticky and overflow: clip (old browsers), or when the calendar would not fit the screen, the same progress follows the
  // calendar across the screen; with reduced motion it simply shows the wedding month, dates circled, petals at its feet.
  const RAD = Math.PI / 180;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (t) => t * t * (3 - 2 * t);
  const canPin = !reduced && !!window.CSS && CSS.supports("position", "sticky") && CSS.supports("overflow", "clip");
  // the 3D turn; ?calflat draws the same dance flat (scaleX), should a phone ever draw the 3D one wrong
  const CAL_3D = !/[?&]calflat\b/.test(location.search) && !!window.CSS && CSS.supports("transform", "perspective(10px) rotateY(10deg)");
  // v_5.1 (user: "the mirror rotation is happning so fast / make it in controlled way it should look plesent"): longer
  // bars on a longer stretch (style.css 440svh), a gentle sine turn instead of the dancer's fast spotting, and the frame
  // loop below never runs the whole stretch in under about 6 s
  const BARS = [[0.05, 0.37, 1], [0.43, 0.75, -1]];      // [start, end, direction]: a natural turn, then a reverse turn
  const BOW = [0.75, 0.80], FIN = [0.80, 0.97];           // February's curtsy; the circles, the note, the petals
  const HOLD = 0.6;                                        // the rest on February: 0.6 of a screen (style.css 440svh)
  let pinned = false, stickyH = 0, holdPx = 0, K = 0.39, MW = 300, PERSP = 1200, FL = { rx: 1, ry: 1 };
  function calMeasure() {
    pinned = canPin && stageEl.offsetHeight + 52 <= document.documentElement.clientHeight * 0.97;   // + the Reply button
    datesEl.classList.toggle("scrub", pinned);
    stickyH = stickyEl.offsetHeight;
    holdPx = HOLD * stickyH;                                // the rest on February at the end of the stretch
    // the medallion's scale (CSS px per px of medallion.webp) and everything the frames need, so they read no layout
    K = calEl.offsetWidth / 784; MW = 768 * K; PERSP = 4 * MW;
    const cx = calEl.offsetWidth / 2, cy = 1094 * K;
    FL = { rx: 0.59 * MW * 0.96, ry: 0.085 * MW * 0.96 };   // the ring of light, where the light runs round
    PET.forEach((q) => {
      q.ex = cx + Math.cos(q.a) * 0.59 * MW * 0.92 * q.rr; q.ey = cy + Math.sin(q.a) * 0.085 * MW * 0.92 * q.rr;   // on the floor, in front
      q.x0 = cx + (Math.cos(q.a) < 0 ? -1 : 1) * (0.40 + 0.2 * q.lane) * calEl.offsetWidth;   // beside the plaque, over the gilt and the velvet
      q.y0 = -0.75 * MW; q.yb = 970 * K;                     // from above the screen; drifting in only below the plaque
    });
    calShown = -1;                                          // draw again with the new sizes
  }
  function calProgress() {
    if (pinned) {
      const r = track.getBoundingClientRect();
      return clamp01(-r.top / Math.max(1, r.height - stickyH - holdPx));   // February from the start of the rest on
    }
    const r = calEl.getBoundingClientRect(), vh = document.documentElement.clientHeight;
    return clamp01((vh * 0.8 - r.top) / (vh * 0.6));      // unpinned: from its top at 80 % of the screen to 20 %
  }
  // one waltz bar (t 0..1): ek - sink and wind back 10 deg; don - a full turn that starts and ends softly (a sine ease,
  // at most 1.6 x its average speed), rising; teen - overshoot 5 deg and settle
  function bar(t) {
    const prep = clamp01(t / 0.15), turn = clamp01((t - 0.15) / 0.7), close = clamp01((t - 0.85) / 0.15);
    const ease = (1 - Math.cos(Math.PI * turn)) / 2;
    const wind = -10 * smooth(prep) * (1 - smooth(clamp01(turn * 2.5)));
    return { a: 360 * ease + wind + 5 * Math.sin(Math.PI * close), rise: Math.sin(Math.PI * turn), sink: Math.sin(Math.PI * prep) * (1 - turn), turn };
  }
  const put = (el, prop, v) => {                          // write a style only when it changes
    const c = el._tw || (el._tw = {});
    if (c[prop] !== v) { c[prop] = v; el.style[prop] = v; }
  };
  let calShown = -1, faceOn = 0;
  function calRender(p) {
    if (Math.abs(p - calShown) < 0.0002) return;
    calShown = p;
    let a = 0, dir = 1, from = 0, rise = 0, sink = 0, turn = 0, active = false, cum = 0;
    BARS.forEach(([s, e, dr], i) => {
      const t = clamp01((p - s) / (e - s));
      if (t >= 1) { from = i + 1; cum += dr * 360; }
      else if (t > 0) { const b = bar(t); a = b.a; dir = dr; from = i; rise = b.rise; sink = b.sink; turn = b.turn; active = true; cum += dr * b.a; }
    });
    const bw = clamp01((p - BOW[0]) / (BOW[1] - BOW[0])), bow = bw > 0 && bw < 1 ? Math.sin(Math.PI * bw) : 0;
    // the face toward the guest: the month it turns from until edge-on (90 deg), the back (the couple) until 270, then
    // the month it turns to; the angle drawn is folded into -90..90, so nothing is ever seen from behind
    const face = a < 90 ? from : a < 270 ? 3 : from + 1;
    const th = dir * (a < 90 ? a : a < 270 ? a - 180 : a - 360);
    if (face !== faceOn) {
      faces.forEach((f, i) => f.classList.toggle("on", i === face));
      backEl.classList.toggle("on", face === 3);
      faceOn = face;
    }
    const sn = Math.abs(Math.sin(a * RAD)), cs = Math.abs(Math.cos(a * RAD));
    // the dancer: down on ek, up through don, lower on teen, leaning into the turn; February's curtsy dips it (2D only)
    const ty = (6 * sink - 11 * rise + 5 * bow) * MW / 300, lean = -2.4 * dir * rise;
    put(dancer, "transform", Math.abs(ty) > 0.01 || Math.abs(lean) > 0.01 ? `translate3d(0,${ty.toFixed(2)}px,0) rotate(${lean.toFixed(2)}deg)` : "");
    const rest = Math.abs(th) < 0.01 && bow === 0;
    // the solid medallion turns about the middle of its thickness: the face shown sits half the thickness in front of the
    // axis (eased in over the first 25 deg, so nothing jumps as a turn starts) and its depth layers behind it; the same
    // holds for either face, so the edge stays put as the face changes edge-on
    const TH = 0.08 * MW, s1 = Math.sin(th * RAD), c1 = Math.cos(th * RAD);
    const zf = rest ? 0 : (TH / 2) * smooth(clamp01(Math.abs(th) / 25));
    const at = (z) => CAL_3D ? `perspective(${PERSP.toFixed(0)}px) ${bow ? `rotateX(${(-8 * bow).toFixed(2)}deg) ` : ""}rotateY(${th.toFixed(2)}deg)` +
      (Math.abs(z) > 0.005 ? ` translateZ(${z.toFixed(2)}px)` : "") : `translateX(${(z * s1).toFixed(2)}px) scaleX(${Math.max(0.002, c1).toFixed(4)})`;
    const turnT = rest ? "" : at(zf);
    put(medal, "transform", turnT);
    put(shadeEl, "transform", turnT);
    put(shadeEl, "opacity", (0.5 * (1 - cs)).toFixed(3));   // darker as it turns from the light
    const deep = !rest && Math.abs(s1) > 0.02;              // the depth shows only while it is turned
    put(slabEl, "visibility", deep ? "visible" : "");
    slabs.forEach((e, i) => put(e, "transform", deep ? at(zf - TH * (SLABS - i) / SLABS) : ""));
    // light slides over the glass as it turns
    put(gloss, "opacity", deep ? (0.75 * Math.pow(Math.abs(s1), 0.7)).toFixed(3) : "0");
    put(gloss, "backgroundPosition", `${(50 - 45 * s1).toFixed(1)}% 0`);
    // edge-on, where the depth layers are lines, the rim fills the gold side: a plane across the middle of the thickness
    const rimO = active ? smooth(clamp01((sn - 0.975) / 0.022)) : 0;
    put(rim, "opacity", rimO.toFixed(3));
    put(rim, "transform", rimO === 0 ? "" : CAL_3D ? `perspective(${PERSP.toFixed(0)}px) rotateY(${th.toFixed(2)}deg) translateZ(${(zf - TH / 2).toFixed(2)}px) rotateY(90deg)`
      : `translateX(${((zf - TH / 2) * s1).toFixed(2)}px) scaleX(${Math.max(0.002, Math.abs(s1)).toFixed(4)})`);
    const g = active && a > 0 ? clamp01(1 - Math.abs(90 - (a % 180)) / 30) : 0;
    put(glint, "opacity", smooth(g).toFixed(3));
    put(glint, "transform", g > 0 ? `rotate(${(45 * g).toFixed(1)}deg) scale(${(0.5 + 0.7 * g).toFixed(3)})` : "");
    // the stage: the light runs round the ring with the turn, a hem of light flares out, the rangoli turns, the shadow
    // narrows with the medallion
    const phi = (dir * a + 90) * RAD;
    put(spark, "opacity", (rise * (0.5 + 0.5 * Math.sin(phi))).toFixed(3));
    put(spark, "transform", rise > 0 ? `translate3d(${(FL.rx * Math.cos(phi)).toFixed(1)}px,${(FL.ry * Math.sin(phi)).toFixed(1)}px,0)` : "");
    hems.forEach((h, i) => {
      const u = active ? clamp01(turn * 1.25 - i * 0.25) : 0;
      put(h, "opacity", (0.8 * Math.sin(Math.PI * u)).toFixed(3));
      put(h, "transform", u > 0 && u < 1 ? `scale(${(1 + 0.22 * u).toFixed(3)})` : "");
    });
    put(rangoli, "transform", `scaleY(.1545) rotate(${(-0.5 * cum).toFixed(2)}deg)`);
    put(shadowEl, "transform", active ? `scale(${(Math.max(0.2, cs) * (1 - 0.25 * rise)).toFixed(3)},${(1 - 0.25 * rise).toFixed(3)})` : "");
    put(shadowEl, "opacity", (1 - 0.4 * rise).toFixed(3));
    // the finale: red ink round the 9th, then the 10th, each with its gold glow; the note; the spotlight opens; petals
    const d = clamp01((p - FIN[0]) / (FIN[1] - FIN[0])), m = circles.length;
    circles.forEach((c, k) => {                           // the circles overlap a little, one after the other
      const t = smooth(clamp01((d - k / (m + 1)) / (2 / (m + 1))));
      put(c, "strokeDashoffset", (140 * (1 - t)).toFixed(1));
      put(c, "visibility", t > 0 ? "visible" : "");          // an undrawn round-capped line still shows a dot
      if (glows[k]) put(glows[k], "opacity", t.toFixed(3));
    });
    if (noteEl) put(noteEl, "opacity", smooth(clamp01((p - 0.89) / 0.07)).toFixed(3));
    // v_6: "Keep scrolling" fades out as February turns to the front (its face shows from p 0.63, the turn ends at 0.75)
    if (hintEl) put(hintEl, "opacity", (1 - smooth(clamp01((p - 0.6) / 0.1))).toFixed(3));
    put(beam, "opacity", (0.62 + 0.15 * rise + 0.23 * smooth(clamp01((p - 0.85) / 0.12))).toFixed(3));
    const pd = clamp01((p - 0.76) / 0.21);                 // from February's arrival
    PET.forEach((q) => {
      const t = clamp01((pd - q.d) / 0.38);
      put(q.e, "opacity", t > 0 ? Math.min(1, t * 8).toFixed(3) : "0");
      if (t <= 0) { put(q.e, "transform", ""); return; }
      const y = q.y0 + (q.ey - q.y0) * Math.pow(t, 1.15);
      const k = smooth(clamp01((y - q.yb) / Math.max(1, q.ey - q.yb)));      // 0 beside the plaque, 1 at rest on the floor
      const x = q.x0 + (q.ex - q.x0) * k + q.sw * Math.sin(q.ph + t * 7) * (1 - k);
      put(q.e, "transform", `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(q.rot * t).toFixed(0)}deg) scaleY(${(1 - 0.45 * k).toFixed(3)})`);
    });
    put(backdropEl, "transform", "translate3d(0," + (-28 * p).toFixed(1) + "px,0) scale(1.08)");
  }
  // one frame loop, only while scrolling near the calendar: it eases toward the scroll position (a time constant of
  // 200 ms) at no more than MAXRATE of the stretch per second, so a quick swipe still shows an unhurried twirl (about
  // 1.7 s a turn); only when the guest is more than a quarter of the stretch ahead does it speed up, so a fast scroller
  // still reaches February; it stops once it has arrived
  const MAXRATE = 0.12;
  let calCur = -1, calRaf = 0, calT = 0, calNear = false;
  function calFrame(now) {
    const goal = calProgress();
    const dt = calT ? Math.min(64, now - calT) : 16;
    calT = now;
    if (calCur < 0) calCur = goal;
    else {
      const fast = goal >= 0.999 ? 1.5 : 1;                 // resting at the end, held: February comes a little sooner
      const cap = MAXRATE * fast * (1 + 3 * Math.max(0, Math.abs(goal - calCur) - 0.25)) * dt / 1000;
      calCur += Math.max(-cap, Math.min(cap, (goal - calCur) * (1 - Math.exp(-dt / 200))));
    }
    if (Math.abs(goal - calCur) < 0.0008) { calCur = goal; calShown = -1; }   // arrived: draw exactly this point (same picture both ways)
    calRender(calCur);
    calRaf = calCur !== goal ? requestAnimationFrame(calFrame) : 0;
    if (!calRaf) calT = 0;
  }
  const calKick = () => { if (calNear && !calRaf) calRaf = requestAnimationFrame(calFrame); };
  // v_5.3 (user: "issue is if we scroll to fast it is locking ok but once feb is there it take same momentum and fastly
  // go down ... even someone scroll too fast and feb came then it should stop there and they again need to scroll"): a
  // fence at the end of the stretch. A scroll that would carry the page past it while the dance is still behind (February
  // not yet finished on screen) is stopped there: the page is put back exactly at the end and held for a moment (on a
  // touch screen the page is briefly made unscrollable, which ends the fling); the dance plays on to February, and the
  // guest scrolls again to go on. Once the dance has caught up, nothing is stopped. Not a CSS scroll snap: on iPhones
  // scroll-snap-stop has been passed over during momentum, and snapping the page can end momentum everywhere (WebKit bugs
  // 228686, 243582). The site's own jumps past it (the Reply link, keyboard Tab) pass freely.
  // v_5.4 (user, with a screen recording: "when i scroll down it start to vibrate"): the v_5.3 fence sat exactly where
  // the calendar unpins, so each fling went a few pixels past it, the scene moved up and was snapped back, again and again
  // while the dance finished: the shaking. And its place was measured once at load, before the envelope picture above
  // had arrived, so on a phone it sat too high, in January. Now the end is read live at every scroll, and the stretch
  // ends in a rest (HOLD screens, style.css) where the scene stays pinned on February: the fence turns the page back
  // into that rest well before anything on screen has moved, so the turn-back cannot be seen even if a phone's fling
  // keeps pushing (nothing else is done to the page: making it briefly unscrollable can resize Safari's bars)
  let fencePass = 0;
  const rootEl = document.documentElement;
  const jumpTo = (y) => {                                  // at once, whatever html's smooth scroll-behavior says
    rootEl.style.scrollBehavior = "auto";
    scrollTo(0, y);
    rootEl.style.scrollBehavior = "";
  };
  function calFence() {
    if (!pinned || !(calCur >= 0 && calCur < 0.995) || performance.now() < fencePass) return;   // the dance is not behind
    const left = track.getBoundingClientRect().bottom - stickyH;   // how much rest is still below; under 0 it unpins
    if (left >= holdPx * 0.45) return;
    jumpTo(scrollY - (holdPx * 0.85 - left));             // back into the rest: the same picture on screen
    calKick();
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest('a[href^="#"]')) fencePass = performance.now() + 4000; }, true);
  addEventListener("keydown", (e) => { if (e.key === "Tab") fencePass = performance.now() + 1500; });
  // the medallion, the rangoli, the couple and the velvet load once the guest is about a screen away (not with the
  // opening), decoded before they show, so the first turn never waits on a picture
  const ART = ["assets/img/cal/medallion.webp", "assets/img/cal/medallion_solid.webp", "assets/img/cal/floor_mask.webp", "assets/img/cal/couple.webp",
    "assets/img/cal/petals.webp"];
  let artAsked = false;
  const loadArt = () => {
    if (artAsked) return;
    artAsked = true;
    Promise.all(ART.map((src) => { const im = new Image(); im.src = src; return im.decode ? im.decode().catch(() => 0) : 0; }))
      .then(() => datesEl.classList.add("art"));
  };
  new IntersectionObserver((entries) => { if (entries[entries.length - 1].isIntersecting) loadArt(); },
    { rootMargin: "120% 0px" }).observe(track);
  calMeasure();
  if (reduced) {
    calRender(1);
    addEventListener("resize", () => { calMeasure(); calRender(1); });
  } else {
    addEventListener("scroll", () => { calFence(); calKick(); }, { passive: true });
    addEventListener("resize", () => { calMeasure(); calKick(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { calMeasure(); calKick(); });
    new IntersectionObserver((entries) => {
      calNear = entries[entries.length - 1].isIntersecting;
      calEl.classList.toggle("near", calNear);               // the layers exist before the guest gets there
      calKick();
    }, { rootMargin: "60% 0px" }).observe(track);
  }

  // ------------------------------------------------------------------ countdown to the muhurta, then the time since
  // v_5 (2026-12-24, user: "i want it in the format like minus year,month,day,hours,minites,seconds / after the 11.30
  // at 10 feb 2027 it should become + time / and at this time marrage is complete so something like hearwelming text
  // it should apear"): years, months, days, hours, minutes, seconds, counted as on a calendar in India's time (the
  // muhurta's own clock, +05:30, no daylight saving): "−" until countdown_to, "+" from then on, when the title turns
  // to countdown_done and countdown_married rises into view
  (() => {
    const el = $("#countdown");
    const end = new Date(D.countdown_to).getTime();
    const IST = 330 * 6e4;
    const units = {};
    $$("[data-u]", el).forEach((n) => { units[n.dataset.u] = n; });
    const signEl = $("#cdSign"), marriedEl = $("#cdMarried"), titleEl = $(".cd-title", el);
    // from a to b (a <= b, ms): whole calendar months first (a day that a shorter month lacks becomes its last day),
    // then what is left in days, hours, minutes and seconds
    function span(a, b) {
      const A = new Date(a + IST), B = b + IST;            // read with getUTC*: the wall clock in India
      const plus = (k) => {
        const t = new Date(A.getTime()), day = t.getUTCDate();
        t.setUTCDate(1);
        t.setUTCMonth(t.getUTCMonth() + k);
        t.setUTCDate(Math.min(day, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()));
        return t.getTime();
      };
      const Bd = new Date(B);
      let months = (Bd.getUTCFullYear() - A.getUTCFullYear()) * 12 + Bd.getUTCMonth() - A.getUTCMonth();
      let from = plus(months);
      while (months > 0 && from > B) from = plus(--months);
      const s = Math.floor((B - from) / 1000);
      return { y: Math.floor(months / 12), mo: months % 12, d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24,
        m: Math.floor(s / 60) % 60, s: s % 60 };
    }
    let wed = null;
    function tick() {
      const now = Date.now(), after = now >= end;
      if (after !== wed) {                                  // the first tick, and the moment itself
        signEl.textContent = after ? "+" : "−";
        titleEl.textContent = after ? D.countdown_done : D.countdown_title;
        el.classList.toggle("wed", after);
        if (after && D.countdown_married) { marriedEl.textContent = D.countdown_married; marriedEl.hidden = false; }
        wed = after;
      }
      const t = after ? span(end, now) : span(now, end);
      const v = { y: String(t.y), mo: String(t.mo), d: String(t.d), h: String(t.h), m: String(t.m), s: String(t.s) };   // no leading zeros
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
  // v_5.5 (2026-12-24, user: "chnage the the celbiration page completely / it should have more vibe / take help from the
  // agen / think how we can more make it beautiful"): the two days as night and morning. The evening before opens under
  // the stars, an Agnes garden of fairy lights and lanterns in a gold arch with lights twinkling over it; the wedding day
  // in the morning sun, an Agnes mandap with slow rays. Between them the sky turns from night to dawn and a sun rises.
  // Each event hangs on a gold thread in a gold medallion with its own Agnes watercolour; the muhurta's medallion glows.
  // v_6.1 (2026-12-25, user: "return to old 4 piller image attach that to website and publish / remove the supari vedio
  // too"): v_6's Saptapadi film (pheras_v6.mp4) is off the page again; the wedding day has its four-pillar mandap back
  const CEL_ART = ["sakharpuda", "engagement", "sangeet", "haldi", "saptapadi", "wedding"];
  const twinkles = Array.from({ length: 16 }, (_, i) => {
    const r = (n) => { const x = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return x - Math.floor(x); };
    return `<i class="cel-tw" style="left:${(4 + 92 * r(1)).toFixed(1)}%;top:${(6 + 70 * r(2)).toFixed(1)}%;animation-delay:${(-3 * r(3)).toFixed(2)}s;animation-duration:${(2.2 + 1.8 * r(4)).toFixed(2)}s"></i>`;
  }).join("");
  $("#days").innerHTML = D.days.map((d, k) => {
    const night = k === 0;
    return `
    <article class="cel-day ${night ? "cel-night" : "cel-morning"}">
      <div class="cel-hero reveal"><img src="assets/img/cel/${night ? "night" : "morning"}.webp" alt="" loading="lazy" decoding="async">${night ? twinkles : '<i class="cel-rays"></i>'}</div>
      <h3 class="cel-title reveal">${d.title}</h3><p class="cel-date reveal">${d.label}</p>
      <ol class="cel-events reveal">${d.events.map((e) => {
        const art = CEL_ART.includes(e.name.toLowerCase()) ? e.name.toLowerCase() : "";
        const muh = /muhurta/i.test(e.note || "");
        return `
        <li class="cel-ev reveal${muh ? " cel-muh" : ""}">
          <span class="cel-medal">${art ? `<img src="assets/img/cel/${art}.webp" alt="" loading="lazy" decoding="async">` : ""}</span>
          <div class="cel-card"><p class="cel-time"><b>${e.time}</b> ${e.ampm}</p><h4>${e.name}</h4><p class="cel-note">${e.note}</p></div>
        </li>`;
      }).join("")}</ol>
    </article>`;
  }).join('\n    <div class="cel-dawn reveal" aria-hidden="true"><i class="cel-sun"></i></div>');

  // ------------------------------------------------------------------ venue
  const V = D.venue;
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${V.lat},${V.lng}`;
  $("#directions").href = dirUrl;

  // the letter card slides out of the envelope as the guest scrolls; v_4.2 fix: it is all the way out once the pocket
  // (the front with the seal) is 85 % down the screen, so it is seen coming out of it (it used to need the envelope's
  // top at the very top of the screen, leaving 200-460 px of empty satin above the card)
  const env = $("#envelope"), pocket = env.querySelector(".env-front");
  function pullLetter() {
    const r = env.getBoundingClientRect(), vh = innerHeight;
    const toPocket = pocket.getBoundingClientRect().top - r.top;
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.15 + toPocket)));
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
    const vm = $("#varmala");                // the varmala plays while the hall is in view, and loops:
    const vmFade = arch.querySelector(".vm-fade");
    // v_4: the film and its poster load only as the hall nears (they came with the page before).
    // v_4.1 (user, on an iPhone, in Safari too: "varmala video start to play when i click on it, instead it should
    // automatically played"): Safari may refuse to start a video by itself (Low Power Mode always does, even a muted
    // one), but never again once a tap has started that video: WebKit lifts a video's tap restrictions for good the
    // first time it plays inside one. So the film has no source until the hall is near, and every tap until then (the
    // opening tap first) starts and stops it while it is empty: nothing loads, and later it plays by itself.
    const loadVm = () => {
      if (vm.getAttribute("src")) return;
      vm.poster = vm.dataset.poster;
      vm.preload = "auto";
      vm.src = vm.dataset.src;
    };
    const primeVm = () => {
      if (vm.getAttribute("src")) return;
      const p = vm.play();
      if (p && p.catch) p.catch(() => {});
      vm.pause();
    };
    ["touchstart", "pointerup", "touchend", "click", "keydown"].forEach((t) =>
      document.addEventListener(t, primeVm, { capture: true, passive: true }));
    let seen = false;
    const playVm = () => { loadVm(); playVideo(vm, () => { if (seen) playVm(); }); };   // (still refused: the next tap)
    // it ends on the garlanded couple: hold that last frame 0.5 s, dissolve to the opening frame, play again
    vm.addEventListener("ended", () => setTimeout(() => {
      if (!vm.ended) return;                      // played on meanwhile (scrolled away and back)
      vmFade.classList.add("on");
      setTimeout(() => {
        if (!vm.ended) { vmFade.classList.remove("on"); return; }
        vm.currentTime = 0;
        if (seen) playVm();
      }, 750);
    }, 500));
    vm.addEventListener("playing", () => vmFade.classList.remove("on"));
    new IntersectionObserver((es, ob) => {
      if (!es.some((e) => e.isIntersecting)) return;
      ob.disconnect();
      loadVm();
    }, { rootMargin: "150% 0px" }).observe(arch);
    // v_4.1: it plays while a third of the arch is on screen and rests when the guest has scrolled on
    new IntersectionObserver((es) => {
      seen = es[es.length - 1].isIntersecting;
      if (seen) playVm();
      else if (!vm.paused) vm.pause();
    }, { threshold: 0.35 }).observe(arch);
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
  // v_4.2 (2026-12-23, user: "will you join us have no data base to store the feedback ... free like drive"): a reply
  // becomes a row of the couple's own Google Sheet, through their small Apps Script web app (web/rsvp_google_sheet.gs;
  // set-up: ai_research outputs/2026/wedding-invitation/rsvp-setup/RSVP_SETUP.md; its address is rsvp_sheet_url in
  // invitation_details.json). A reply that can't get through waits on the phone and goes at the next visit; the phone
  // remembers a sent reply and shows it, with "Change my reply". Without an address the reply goes by WhatsApp, as before.
  const form = $("#rsvpForm"), fields = $("#rsvpFields"), done = $("#rsvpDone"), sendBtn = $("button[type=submit]", form);
  const SENT = "pp-rsvp", PENDING = "pp-rsvp-pending";
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const COMING = { yes: "Yes", no: "No", later: "Later" };
  const SAID = { Yes: "We can't wait to celebrate with you!", No: "You will be missed. Thank you for letting us know.",
    Later: "Reply again whenever you know." };
  function showDone(r) {
    $("#rsvpThanks").textContent = `Thank you, ${r.name.split(/\s+/)[0]}!`;
    $("#rsvpSaid").textContent = SAID[r.coming] || "";
    fields.hidden = true;
    done.hidden = false;
    sticky.hidden = true;                         // the "Reply" button has nothing left to do
  }
  $("#rsvpAgain").addEventListener("click", () => {
    done.hidden = true;
    fields.hidden = false;
    $("input[name=name]", form).focus();
  });
  async function save(r) {
    const ctl = window.AbortController ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), 15000);   // a stalled connection: kept for later, not waited on
    try {
      const res = await fetch(D.rsvp_sheet_url, { method: "POST", body: new URLSearchParams(r), signal: ctl && ctl.signal });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j || j.ok !== true) throw new Error("not saved");   // only the sheet's own "ok" counts
    } finally {
      clearTimeout(t);
    }
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    if (f.get("website")) return;                 // only bots fill the hidden field
    const r = { name: String(f.get("name")).trim(), coming: COMING[f.get("come")], note: String(f.get("note") || "").trim() };
    if (!r.name) { toast("Please write your name"); return; }
    if (!D.rsvp_sheet_url) { whatsapp(r); return; }
    const label = sendBtn.textContent;
    sendBtn.disabled = true;
    sendBtn.textContent = "Sending…";
    try {
      await save(r);
      store.set(PENDING, null);
      store.set(SENT, r);
      showDone(r);
    } catch (err) {
      store.set(PENDING, r);
      toast("No connection just now: your reply is kept and goes next time");
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = label;
    }
  });
  // a reply kept on the phone goes now, or when the phone is back online; a sent one shows as sent, fields filled in
  const sent = store.get(SENT);
  if (sent && sent.name) {
    form.elements.name.value = sent.name;
    const opt = Object.keys(COMING).find((k) => COMING[k] === sent.coming);
    if (opt) form.elements.come.value = opt;
    form.elements.note.value = sent.note || "";
    showDone(sent);
  }
  const retryPending = () => {
    const r = store.get(PENDING);
    if (!r || !D.rsvp_sheet_url) return;
    save(r).then(() => { store.set(PENDING, null); store.set(SENT, r); showDone(r); }, () => {});
  };
  retryPending();
  addEventListener("online", retryPending);
  function whatsapp(r) {
    const choice = { Yes: "Yes, with pleasure! 🎉", No: "Sadly, I can't come 🙏", Later: "I'll reply a little later" }[r.coming];
    const msg = `Namaste! This is ${r.name}.\nRSVP for ${D.groom} & ${D.bride}'s wedding: ${choice}` +
      (r.note ? `\n\n${r.note}` : "");
    const num = (D.rsvp_whatsapp || "").replace(/\D/g, "");
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    if (!num) toast("Choose the couple's chat in WhatsApp to send");
  }
})();
