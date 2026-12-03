/* Prathamesh & Prajakta — interactive invitation.
 * Flow: glitter card (blow into the mic, or swipe / tap) -> Blender curtain video -> names written over the
 * turning-figurine loop -> scrolling sections. All text comes from js/details.js (from invitation_details.json).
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

  // ------------------------------------------------------------------ microphone (blow detection)
  async function openMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no mic api");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    await ac.resume();
    const an = ac.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.2;
    ac.createMediaStreamSource(stream).connect(an);
    const bins = new Float32Array(an.frequencyBinCount);
    const hz = ac.sampleRate / an.fftSize;
    const lo = Math.max(1, Math.round(40 / hz)), hi = Math.round(600 / hz);
    const t0 = performance.now();
    let floor = -120;
    return {
      // 0..1: how hard the guest is blowing (low-frequency rumble above the room's noise floor)
      level() {
        an.getFloatFrequencyData(bins);
        let s = 0;
        for (let i = lo; i <= hi; i++) s += Math.pow(10, bins[i] / 10);
        const db = 10 * Math.log10(s / (hi - lo + 1) + 1e-12);
        if (performance.now() - t0 < 700) { floor = Math.max(floor, db); return 0; }   // calibrate
        return Math.max(0, Math.min(1, (db - floor - 10) / 22));
      },
      stop() { stream.getTracks().forEach((t) => t.stop()); ac.close(); },
    };
  }

  // ------------------------------------------------------------------ intro sequence
  const body = document.body;
  const glitterEl = $("#glitter");
  const G = new Glitter($("#glitterCanvas"));
  const vCurtain = $("#vCurtain"), vLoop = $("#vLoop");
  const names = $("#names");
  let mic = null, started = false, opened = false, lastT = performance.now();
  body.classList.add("locked");

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (mic && !G.finishing) {
      const lv = mic.level();
      $("#gMeter").style.width = `${Math.round(Math.max(G.progress, lv * 0.4) * 100)}%`;
      if (lv > 0.05) G.blow(lv, dt);
    }
    if (!G.done || G.finishT < 3) G.step(dt);
    if (!G.done) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  async function start() {
    if (started) return;
    started = true;
    $("#gStart").hidden = true;
    // muted inline videos may autoplay, but warming them up inside the tap helps iOS
    [vCurtain, vLoop].forEach((v) => v.load());
    try {
      mic = await openMic();
      $("#gBlow").textContent = "Now blow gently";
      $("#gSub").textContent = "on the glitter, like a birthday candle";
    } catch (e) {
      $("#gBlow").textContent = "Swipe the glitter away";
      $("#gSub").textContent = "or tap anywhere";
      glitterEl.dataset.tapToOpen = "1";
    }
    setTimeout(() => { if (!G.finishing) $("#gSkip").hidden = false; }, 6000);
  }

  $("#gStart").addEventListener("click", (e) => { e.stopPropagation(); start(); });
  $("#gSkip").addEventListener("click", (e) => { e.stopPropagation(); G.finish(); });
  let lastPt = null, downAt = 0;
  glitterEl.addEventListener("pointerdown", (e) => { lastPt = { x: e.offsetX, y: e.offsetY }; downAt = performance.now(); });
  glitterEl.addEventListener("pointermove", (e) => {
    if (!lastPt) return;
    const dx = e.offsetX - lastPt.x, dy = e.offsetY - lastPt.y;
    G.swipe(e.offsetX, e.offsetY, dx, dy);
    lastPt = { x: e.offsetX, y: e.offsetY };
  });
  glitterEl.addEventListener("pointerup", () => {
    const tap = performance.now() - downAt < 250;
    lastPt = null;
    if (!tap) return;
    if (!started) start();
    else if (glitterEl.dataset.tapToOpen) G.finish();
  });

  G.onfinish = () => {
    glitterEl.classList.add("fly");
    setTimeout(openCurtains, reduced ? 0 : 1100);   // the closed curtains appear under the glitter, then part
  };
  G.ondone = () => {
    glitterEl.classList.add("gone");
    if (mic) { mic.stop(); mic = null; }
    setTimeout(() => { glitterEl.hidden = true; }, 1300);
  };

  function openCurtains() {
    if (opened) return;
    opened = true;
    names.classList.add("play");
    const toLoop = () => {
      vLoop.currentTime = 0;
      vLoop.play().catch(() => {});
      vLoop.classList.add("show");
    };
    vCurtain.addEventListener("ended", toLoop, { once: true });
    vCurtain.play().catch(toLoop);                // if the video can't play, go straight to the loop poster
    setTimeout(() => { body.classList.remove("locked"); $("#scrollHint").classList.add("on"); }, reduced ? 500 : 10500);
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

  // the varmala in the hall plays once when "Where" comes into view, stays on the garlanded couple, replays next time
  const venueVideo = $("#venueVideo");
  new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { venueVideo.currentTime = 0; venueVideo.play().catch(() => {}); }
    }
  }, { threshold: 0.6 }).observe(venueVideo);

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
    const text = `You're invited to the wedding of ${D.groom} & ${D.bride} ✨ Blow on the glitter to open:`;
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
