/* The couple's song: their file "Tenu Leke", cut from 0:56 of the track (two bars before the singing starts) to the
 * end (assets/audio/song.mp3). It starts with the guest's opening tap, fades in softly over 4 s and plays at 70 % of
 * the phone's volume (a web page can't change the phone's own volume). At the end it fades back in from the start
 * of the clip. The button turns it off and on; the choice is remembered on that phone.
 */
(() => {
  "use strict";
  const SRC = "assets/audio/song.mp3", LEVEL = 0.7, FADE_IN = 4, KEY = "pp-music-off";
  const btn = document.getElementById("sound");
  const audio = new Audio();
  audio.preload = "auto";
  audio.src = SRC;
  let ctx = null, gain = null, stopTimer = 0;
  let on = true;
  try { on = localStorage.getItem(KEY) !== "1"; } catch (e) { /* private mode */ }

  // The level goes through Web Audio: on iPhones an audio element's own volume can't be set.
  function graph() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // iPhones mute Web Audio while the ring/silent switch is on silent; "playback" makes the song behave like any
    // video or music (Safari 16.4+). No page can raise the phone's volume itself: the glitter screen asks the guest.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older Safari */ }
    ctx = new AC();
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(audio).connect(gain);
    gain.connect(ctx.destination);
  }
  function ramp(to, sec) {
    if (!gain) { audio.volume = to; return; }
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(to, t + sec);
  }
  function play(fade) {
    clearTimeout(stopTimer);
    graph();
    if (ctx && ctx.state !== "running") {
      ctx.resume().catch(() => {});
      // iPhones wake Web Audio only when a sound starts inside the tap itself: a one-sample silent buffer does it.
      try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* old Safari */ }
    }
    if (audio.paused) ramp(0, 0.01);
    return audio.play().then(() => ramp(LEVEL, fade)).catch(() => {});
  }
  function fadeOut(sec) {
    ramp(0, sec);
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => audio.pause(), sec * 1000 + 60);
  }

  // iPhones allow sound only inside a real tap (touchend, pointerup from a finger, click or a key; never pointerdown
  // or touchstart) and don't count every swipe as one. So once the guest has touched the glitter, every tap anywhere
  // tries again until the song is really playing: if the opening swipe didn't count, their next touch starts it.
  let wanted = false;
  const TAPS = ["touchend", "pointerup", "click", "keydown"];
  function retry() {
    if (!wanted || !on) return;
    if (!audio.paused && ctx && ctx.state === "running") { TAPS.forEach((g) => document.removeEventListener(g, retry, true)); return; }
    play(FADE_IN);
  }
  TAPS.forEach((g) => document.addEventListener(g, retry, true));

  function show() {
    if (!btn) return;
    const playing = !audio.paused;
    btn.classList.toggle("ask", wanted && on && !playing);   // gently pulses while the song waits for a tap
    btn.classList.toggle("off", !playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "Turn the music off" : "Turn the music on");
  }
  audio.addEventListener("play", show);
  audio.addEventListener("pause", show);
  audio.addEventListener("ended", () => { audio.currentTime = 0; play(2); });
  btn && btn.addEventListener("click", () => {
    on = audio.paused;
    try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "1"); } catch (e) { /* private mode */ }
    on ? play(1.5) : fadeOut(0.6);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearTimeout(stopTimer); audio.pause(); }
    else if (on && btn && btn.classList.contains("on")) play(1.5);
  });
  show();

  window.WeddingMusic = {
    // The guest's finger touched the glitter: the song is wanted, and the next real tap (see retry) starts it.
    arm() { wanted = true; },
    // From the opening tap or swipe (browsers allow sound only inside one): starts soft.
    start() { wanted = true; if (on && audio.paused) play(FADE_IN); },
    // Show the button once the invitation is open (it also starts the song if the browser blocked it).
    showButton() { btn && btn.classList.add("on"); show(); },
  };
})();
