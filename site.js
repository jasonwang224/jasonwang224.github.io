'use strict';

const page = document.documentElement;
const theme = document.querySelector('.theme');
const night = document.querySelector('.night');
const sound = document.querySelector('.sound');
const projects = document.querySelector('.projects');
const views = document.querySelector('.layouts');
const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const narrow = matchMedia('(max-width: 940px)');

document.querySelector('#year').textContent = new Date().getFullYear();

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
}

function setNight(isNight) {
  if (isNight) night.classList.add('ready');
  page.dataset.theme = isNight ? 'night' : 'day';
  document.querySelector('meta[name=theme-color]').content = isNight ? '#06163e' : '#a4d8ff';
  theme.setAttribute('aria-pressed', String(isNight));
  theme.title = isNight ? 'Switch to day' : 'Switch to night';
}
setNight(page.dataset.theme === 'night');
theme.hidden = false;
theme.addEventListener('pointerenter', () => night.classList.add('ready'), { once: true });
theme.addEventListener('click', () => {
  setNight(page.dataset.theme !== 'night');
  remember('jason-theme', page.dataset.theme);
});

// Place each glint on the lake in the coordinates of the full panorama.
const glints = document.querySelector('.glints');
[[25,76],[31,83],[36,79],[17,90],[44,86],[52,82],[58,81],[21,78],[28,86]]
  .forEach(([x, y], i) => {
    const star = document.createElement('i');
    star.style.left = x + '%';
    star.style.top = y + '%';
    star.style.animationDelay = (-i * 2.2) + 's';
    glints.appendChild(star);
  });

function chooseLayout(view) {
  projects.classList.toggle('list', view === 'list');
  for (const button of views.children) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
}
try { if (localStorage.getItem('jason-layout') === 'list') chooseLayout('list'); } catch {}
views.hidden = false;
views.addEventListener('click', event => {
  const view = event.target.closest('button')?.dataset.view;
  if (!view) return;
  chooseLayout(view);
  remember('jason-layout', view);
});

function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.hidden = false;
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  toggleMenu(open);
  if (open) nav.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!menu.contains(event.target) && !nav.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
narrow.addEventListener('change', () => toggleMenu(false));

// Sound is opt-in. Synthesize soft wind, a sparse melody, and distant birds locally.
function makeAmbience() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const wind = context.createBufferSource();
  wind.buffer = context.createBuffer(1, context.sampleRate * 7, context.sampleRate);
  const samples = wind.buffer.getChannelData(0);
  for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1;
  wind.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 430;
  const breeze = context.createOscillator();
  breeze.frequency.value = .085;
  const variation = context.createGain();
  variation.gain.value = 115;
  breeze.connect(variation).connect(filter.frequency);
  breeze.start();
  const level = context.createGain();
  level.gain.value = .13;
  wind.connect(filter).connect(level).connect(master);
  wind.start();

  function tone(from, to, time, length, volume) {
    const wave = context.createOscillator();
    const envelope = context.createGain();
    wave.frequency.setValueAtTime(from, time);
    wave.frequency.exponentialRampToValueAtTime(to, time + length);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + Math.min(length / 4, .09));
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length);
    wave.connect(envelope).connect(master);
    wave.start(time);
    wave.stop(time + length);
  }

  const chords = [[196,293.66,493.88],[146.83,220,369.99],[164.81,246.94,392],[130.81,196,329.63]];
  let index = 0;
  let timer;
  let stopped = false;
  function play() {
    if (stopped || document.hidden) return;
    const time = context.currentTime + .06;
    const chord = chords[index++ % chords.length];
    chord.forEach((pitch, i) => tone(pitch, pitch, time + .45 * i, 5.7, .037 - i * .006));
    if (index % 2 === 1) tone(chord[1]*2, chord[1]*2, time + 2.8, 3.5, .019);
    if (page.dataset.theme !== 'night' && index % 3 === 1) {
      tone(1580, 2490, time + 1.7, .19, .009);
      tone(2150, 1790, time + 1.94, .16, .007);
    }
    timer = setTimeout(play, 5600);
  }
  function visibility() {
    clearTimeout(timer);
    if (document.hidden) context.suspend();
    else { context.resume(); play(); }
  }
  document.addEventListener('visibilitychange', visibility);
  context.resume();
  master.gain.setTargetAtTime(.8, context.currentTime, .28);
  play();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', visibility);
    clearTimeout(timer);
    master.gain.setTargetAtTime(0, context.currentTime, .045);
    setTimeout(() => context.close(), 270);
  };
}

let stopSound;
function setSound(enabled) {
  stopSound?.();
  stopSound = enabled ? makeAmbience() : null;
  sound.setAttribute('aria-pressed', String(enabled));
  sound.title = enabled ? 'Mute ambient sound' : 'Play ambient sound';
}
if (window.AudioContext) {
  sound.hidden = false;
  sound.addEventListener('click', () => setSound(!stopSound));
  window.addEventListener('pagehide', () => setSound(false));
}
