/* The couple's song: their file "Tenu Leke", cut from 0:56 of the track (two bars before the singing starts) to the
 * end (assets/audio/song.mp3). It starts with the guest's opening tap or swipe and loops; the button pauses and
 * resumes it for the rest of the visit.
 *
 * A plain audio element, no Web Audio: on iPhones an audio element plays even with the ring/silent switch on silent
 * (Web Audio is muted there on many phones), and it starts reliably from a tap. On computers and Android it comes in
 * at half its level and rises to 70 % in 1.5 s; iPhones keep a page's volume at the phone's own, so there it simply
 * plays (a page can't change the phone's volume either way).
 *
 * v_4 (2026-12-23): app.js calls start() inside the opening tap or swipe itself, always on this one element. Should the
 * phone still hold it back, the button pulses with "Tap anywhere for music" under it, and the guest's next touch
 * starts it. The song downloads once the page has (3.7 MB, it raced the dance video before), or at the first touch.
 * v_4.2 fix (user: "the first swipe-up gesture that opens the invitation must ALSO start the background music"):
 *  - unlock(), from the finger landing on the glitter card: an iPhone counts a touchstart for an audio element but
 *    never the lift that ends a swipe (WebKit bug 212117), and once a touch has started this element, later starts
 *    need no gesture. So the swipe's lift can start the song after all;
 *  - the "off" choice is no longer remembered across visits: a phone that had once turned the song off (it was kept
 *    in localStorage) never heard it again at the opening, only after pressing the button;
 *  - a pause the page did not make clears the wish for the song only once it has really played; a song that failed
 *    to load is fetched again at the next attempt.
 */
(() => {
  "use strict";
  const SRC = "assets/audio/song.mp3", LEVEL = 0.7, START = 0.35;
  const btn = document.getElementById("sound");
  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.setAttribute("playsinline", "");
  let on = true, wanted = false, started = false, fadeTimer = 0, ownPause = false;
  try { localStorage.removeItem("pp-music-off"); } catch (e) { /* private mode */ }   // v_4.1 and before kept "off" here

  const load = () => {
    if (audio.error) { audio.removeAttribute("src"); audio.load(); }   // the last fetch failed: a fresh one
    if (!audio.getAttribute("src")) audio.src = SRC;
  };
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
    if (p && p.then) p.then(() => { if (on) fadeTo(LEVEL, fade); else show(); }, show);   // turned off while it loaded: stays off
    else fadeTo(LEVEL, fade);
    show();
  }
  function pause() { if (!audio.paused) { ownPause = true; audio.pause(); } }
  function fadeOut(sec) { fadeTo(0, sec, pause); }
  // Started and stopped at once, inside the touch: from then on the phone lets this element play without one.
  function unlock() {
    if (started || !audio.paused) return;
    load();
    const p = audio.play();
    if (p && p.catch) p.catch(() => {});
    pause();
  }

  const silent = () => audio.paused || !!audio.error;
  function show() {
    if (!btn) return;
    const playing = on && !silent();
    btn.classList.toggle("ask", wanted && on && silent());   // pulses, "Tap anywhere for music" under it (style.css)
    btn.classList.toggle("off", !playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "Turn the music off" : "Turn the music on");
  }
  audio.addEventListener("play", show);
  audio.addEventListener("playing", () => { started = true; show(); });
  audio.addEventListener("error", show);
  audio.addEventListener("pause", () => {
    // paused by the phone (a call, the lock-screen controls) once it has played: taps on the page no longer bring it
    // back, the button does
    if (!ownPause && !document.hidden && started) wanted = false;
    ownPause = false;
    show();
  });

  // Browsers allow sound only inside a guest's gesture: click, pointerup or touchend of a tap, a key; on an iPhone also
  // a touchstart (even one that begins a scroll); never a swipe's lift. So once the song is wanted and held back, the
  // next touch anywhere starts it; scrolling or tapping never restarts a song that plays. The button handles its own.
  ["touchstart", "click", "pointerup", "touchend", "keydown"].forEach((g) => document.addEventListener(g, (e) => {
    if (!wanted || !on || !silent() || (btn && btn.contains(e.target))) return;
    play(1.5);
  }, { capture: true, passive: true }));

  btn && btn.addEventListener("click", () => {
    if (!btn.classList.contains("on")) return;    // not shown yet (a keyboard can still reach it)
    wanted = true;
    on = !(on && !silent());                      // playing -> off; off, or waiting for a tap -> on (for this visit)
    on ? play(1.5) : fadeOut(0.6);
    show();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearInterval(fadeTimer); pause(); }
    else if (wanted && on) play(1.5);             // may need the guest's next touch on a phone (handled above)
  });
  show();

  window.WeddingMusic = {
    // From the finger landing on the glitter card (before the invitation opens).
    unlock,
    // From inside the opening tap or swipe.
    start() { wanted = true; if (on && silent()) play(1.5); },
    // Show the button once the invitation is open (tapping it also starts the song if the phone held it back).
    showButton() { btn && btn.classList.add("on"); show(); },
  };
})();
