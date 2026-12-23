/* The couple's song: their file "Tenu Leke", cut from 0:56 of the track (two bars before the singing starts) to the
 * end (assets/audio/song.mp3). It starts with the guest's opening tap and loops; the button turns it off and on, and
 * the choice is remembered on that phone.
 *
 * A plain audio element, no Web Audio: on iPhones an audio element plays even with the ring/silent switch on silent
 * (Web Audio is muted there on many phones), and it starts reliably from a tap. On computers and Android it comes in
 * at half its level and rises to 70 % in 1.5 s; iPhones keep a page's volume at the phone's own, so there it simply
 * plays (a page can't change the phone's volume either way).
 *
 * v_4 (2026-12-23): app.js calls start() inside the opening tap or swipe itself (v_3 only "armed" the song on a
 * finger's touch and needed its lift, or a second tap, to count), always on this one element. Should the phone still
 * hold it back, the button pulses with "Tap for music" under it, and the guest's next tap anywhere starts it. The
 * song downloads once the page has (3.7 MB, it raced the dance video before), or at that tap if it comes first.
 */
(() => {
  "use strict";
  const SRC = "assets/audio/song.mp3", LEVEL = 0.7, START = 0.35, KEY = "pp-music-off";
  const btn = document.getElementById("sound");
  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.setAttribute("playsinline", "");
  let on = true, wanted = false, fadeTimer = 0, ownPause = false;
  try { on = localStorage.getItem(KEY) !== "1"; } catch (e) { /* private mode */ }

  const load = () => { if (!audio.getAttribute("src")) audio.src = SRC; };
  addEventListener("load", () => setTimeout(load, 1500), { once: true });

  // Volume fades (ignored on iPhones, where the song just plays at the phone's volume).
  function fadeTo(to, sec, then) {
    clearInterval(fadeTimer);
    const from = audio.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (sec * 1000));
      audio.volume = from + (to - from) * k;
      if (k >= 1) { clearInterval(fadeTimer); if (then) then(); }
    }, 50);
  }
  function play(fade) {
    if (!on) return;
    load();
    clearInterval(fadeTimer);                     // also cancels a fade-out that was about to pause it
    if (audio.paused) audio.volume = START;
    audio.muted = false;
    const p = audio.play();
    if (p && p.then) p.then(() => fadeTo(LEVEL, fade), show);
    else fadeTo(LEVEL, fade);
    show();
  }
  function pause() { if (!audio.paused) { ownPause = true; audio.pause(); } }
  function fadeOut(sec) { fadeTo(0, sec, pause); }

  function show() {
    if (!btn) return;
    const playing = on && !audio.paused;
    btn.classList.toggle("ask", wanted && on && audio.paused);   // pulses, "Tap for music" under it (style.css)
    btn.classList.toggle("off", !playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "Turn the music off" : "Turn the music on");
  }
  audio.addEventListener("play", show);
  audio.addEventListener("pause", () => {
    // paused by the phone (a call, the lock-screen controls): taps on the page no longer bring it back, the button does
    if (!ownPause && !document.hidden) wanted = false;
    ownPause = false;
    show();
  });

  // Browsers allow sound only inside a real tap (click, pointerup or touchend from a finger, a key; never pointerdown
  // or touchstart on a phone). So once the song is wanted and held back, every tap anywhere starts it; scrolling or
  // tapping never restarts a song that plays. Taps on the music button are left to the button.
  ["click", "pointerup", "touchend", "keydown"].forEach((g) => document.addEventListener(g, (e) => {
    if (!wanted || !on || !audio.paused || (btn && btn.contains(e.target))) return;
    play(1.5);
  }, { capture: true, passive: true }));

  btn && btn.addEventListener("click", () => {
    wanted = true;
    on = !(on && !audio.paused);                  // playing -> off; off, or waiting for a tap -> on
    try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "1"); } catch (e) { /* private mode */ }
    on ? play(1.5) : fadeOut(0.6);
    show();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearInterval(fadeTimer); pause(); }
    else if (wanted && on) play(1.5);             // may need the guest's next tap on a phone (handled above)
  });
  show();

  window.WeddingMusic = {
    // From inside the opening tap or swipe (browsers allow sound only there).
    start() { wanted = true; if (on && audio.paused) play(1.5); },
    // Show the button once the invitation is open (tapping it also starts the song if the phone held it back).
    showButton() { btn && btn.classList.add("on"); show(); },
  };
})();
