/* The couple's song: their file "Tenu Leke", cut from 0:56 of the track (two bars before the singing starts) to the
 * end (assets/audio/song.mp3). It starts with the guest's opening tap and loops; the button turns it off and on, and
 * the choice is remembered on that phone.
 *
 * A plain audio element, no Web Audio: on iPhones an audio element plays even with the ring/silent switch on silent
 * (Web Audio is muted there on many phones), and it starts reliably from a tap. On computers and Android it fades in
 * softly to 70 %; iPhones keep a page's volume at the phone's own, so there it simply plays (a page can't change the
 * phone's volume either way).
 */
(() => {
  "use strict";
  const SRC = "assets/audio/song.mp3", LEVEL = 0.7, FADE_IN = 4, KEY = "pp-music-off";
  const btn = document.getElementById("sound");
  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.setAttribute("playsinline", "");
  audio.src = SRC;
  let on = true, wanted = false, fadeTimer = 0;
  try { on = localStorage.getItem(KEY) !== "1"; } catch (e) { /* private mode */ }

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
    clearInterval(fadeTimer);                     // also cancels a fade-out that was about to pause it
    if (audio.paused) audio.volume = 0;
    const p = audio.play();
    if (p && p.then) p.then(() => fadeTo(LEVEL, fade), show);
    else fadeTo(LEVEL, fade);
  }
  function fadeOut(sec) { fadeTo(0, sec, () => audio.pause()); }

  function show() {
    if (!btn) return;
    const playing = on && !audio.paused;
    btn.classList.toggle("ask", wanted && on && audio.paused);   // pulses while the song waits for a tap
    btn.classList.toggle("off", !playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "Turn the music off" : "Turn the music on");
  }
  audio.addEventListener("play", show);
  audio.addEventListener("pause", show);

  // Browsers allow sound only inside a real tap (click, pointerup or touchend from a finger, a key; never pointerdown
  // or touchstart on a phone), and iPhones don't count every swipe as one. So once the guest has touched the glitter,
  // every tap anywhere starts the song if it isn't playing yet. Taps on the music button are left to the button.
  ["click", "pointerup", "touchend", "keydown"].forEach((g) => document.addEventListener(g, (e) => {
    if (!wanted || !on || !audio.paused || (btn && btn.contains(e.target))) return;
    play(FADE_IN);
  }, { capture: true, passive: true }));

  btn && btn.addEventListener("click", () => {
    wanted = true;
    on = !(on && !audio.paused);                  // playing -> off; off, or waiting for a tap -> on
    try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "1"); } catch (e) { /* private mode */ }
    on ? play(1.5) : fadeOut(0.6);
    show();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearInterval(fadeTimer); audio.pause(); }
    else if (wanted && on) play(1.5);             // may need the guest's next tap on a phone (handled above)
  });
  show();

  window.WeddingMusic = {
    // The guest's finger touched the glitter: the song is wanted, and their next real tap starts it.
    arm() { wanted = true; show(); },
    // From the opening tap or swipe (browsers allow sound only inside one): starts soft.
    start() { wanted = true; if (on && audio.paused) play(FADE_IN); },
    // Show the button once the invitation is open (tapping it also starts the song if the phone blocked it).
    showButton() { btn && btn.classList.add("on"); show(); },
  };
})();
