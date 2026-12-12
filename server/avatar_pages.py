"""Pagina cu cangurul 3D (`docs/04-avatar.md`, §3.5).

- /avatar/scene          cangurul, de pus în aplicație într-un WebView sau deschis în browser;
- /avatar/scene?edit=1   același cangur, cu reglajele lângă el (și planșa de probă pentru extreme).

Parametri în adresă: `config` (JSON, forma din `04-avatar.md` §3.7), `view` = `full` | `head`,
`bg` = `none` pentru fond transparent, `lang` = `ro` | `en`.

Pagina primește `{type: "avatar:set", config}` și `{type: "avatar:snapshot", size}` prin `postMessage`
și răspunde cu `avatar:ready`, `avatar:change`, `avatar:snapshot` sau `avatar:error`.

Cangurul e făcut din forme, în cod, fără fișiere de model. three.js stă pe server (`static/vendor/three`),
nu pe un CDN, ca pagina să meargă și fără internet.
"""

import json

from avatar import FURS

_SCENE_PAGE = r"""<!doctype html>
<html lang="__LANG__">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Cangurul</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #0C0A1F; color: #F4F2FF;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  body.clear { background: transparent; }
  #stage { position: absolute; inset: 0; touch-action: none; cursor: grab; }
  canvas { display: block; }
  #panel { display: none; position: absolute; left: 0; right: 0; bottom: 0; height: 46%; overflow-y: auto;
    box-sizing: border-box; padding: 8px 14px 18px; background: #15122E; border-top: 1px solid #2E2A55; }
  body.edit #stage { bottom: 46%; }
  body.edit #panel { display: block; }
  @media (min-width: 760px) {
    body.edit #stage { bottom: 0; right: 340px; }
    #panel { left: auto; top: 0; width: 340px; height: auto; border-top: 0; border-left: 1px solid #2E2A55; }
  }
  h2 { margin: 12px 0 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #9D98C7; }
  .row { display: grid; grid-template-columns: 128px 1fr 24px; align-items: center; gap: 8px; margin: 6px 0;
    font-size: 13px; }
  .row output { text-align: right; color: #C6FF3D; font-variant-numeric: tabular-nums; }
  input[type=range] { width: 100%; accent-color: #C6FF3D; }
  select { grid-column: 2 / 4; padding: 6px; font-size: 13px; color: #F4F2FF; background: #0C0A1F;
    border: 1px solid #2E2A55; border-radius: 8px; }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  button { padding: 7px 10px; font-size: 12px; font-weight: 700; color: #F4F2FF; background: #0C0A1F;
    border: 1px solid #2E2A55; border-radius: 999px; }
  #err { display: none; position: absolute; inset: 0; padding: 24px; text-align: center; align-content: center;
    font-size: 14px; color: #9D98C7; }
</style>
</head>
<body>
<div id="stage"></div>
<div id="panel"></div>
<div id="err"></div>
<script type="module">
import * as THREE from '/static/vendor/three/three.module.js';

const FURS = __FURS__;
const RO = '__LANG__' !== 'en';
const q = new URLSearchParams(location.search);

// Cele zece numere (trepte de la -2 la +2) și cele patru alegeri din docs/04-avatar.md, §3.3.
const TRAITS = ['face_width', 'jaw', 'chin', 'eye_size', 'eye_spacing', 'eye_tilt', 'brow', 'nose', 'mouth', 'ear_size'];
const HAIR = { black: '#1B1512', brown_dark: '#3A2618', brown: '#6B4426', brown_light: '#9A6B3F',
  blonde_dark: '#B58A4A', blonde: '#E3C27A', red: '#B5482A', ginger: '#D9773A', grey: '#9A9A9A', white: '#EDEAE4' };
const EYES = { brown_dark: '#3B2414', brown: '#6E4424', hazel: '#8A6B2E', green: '#4E8B4A', blue: '#3F78C2',
  grey: '#7C8894' };
const CHOICES = { hair_color: Object.keys(HAIR), eye_color: Object.keys(EYES),
  hair_style: ['none', 'short', 'medium', 'long', 'curly', 'tied'],
  facial_hair: ['none', 'stubble', 'beard', 'moustache'] };
const DEFAULTS = { hair_color: 'brown_dark', eye_color: 'brown', hair_style: 'short', facial_hair: 'none' };

const TEXT = RO ? {
  face_width: 'Lățimea feței', jaw: 'Obraji', chin: 'Lungimea botului', eye_size: 'Mărimea ochilor',
  eye_spacing: 'Distanța dintre ochi', eye_tilt: 'Înclinarea ochilor', brow: 'Sprâncene', nose: 'Nas',
  mouth: 'Gură', ear_size: 'Urechi', fur: 'Blăniță', hair_color: 'Culoarea părului',
  eye_color: 'Culoarea ochilor', hair_style: 'Păr', facial_hair: 'Barbă',
  shape: 'Trăsături', look: 'Culori și păr', reset: 'Standard', random: 'La întâmplare', min: 'Toate −2',
  max: 'Toate +2', nogl: 'Cangurul 3D nu poate fi desenat pe acest dispozitiv.',
  none: 'fără', short: 'scurt', medium: 'mediu', long: 'lung', curly: 'creț', tied: 'prins',
  stubble: 'scurtă', beard: 'barbă', moustache: 'mustață', black: 'negru', brown_dark: 'șaten închis',
  brown: 'șaten', brown_light: 'șaten deschis', blonde_dark: 'blond închis', blonde: 'blond', red: 'roșcat',
  ginger: 'arămiu', grey: 'gri', white: 'alb', hazel: 'căprui deschis', green: 'verde', blue: 'albastru',
  'eye_color:brown_dark': 'căprui închis', 'eye_color:brown': 'căprui',
} : {
  face_width: 'Face width', jaw: 'Cheeks', chin: 'Snout length', eye_size: 'Eye size',
  eye_spacing: 'Eye spacing', eye_tilt: 'Eye tilt', brow: 'Brows', nose: 'Nose', mouth: 'Mouth',
  ear_size: 'Ears', fur: 'Fur', hair_color: 'Hair colour', eye_color: 'Eye colour', hair_style: 'Hair',
  facial_hair: 'Facial hair', shape: 'Features', look: 'Colours and hair', reset: 'Standard',
  random: 'Random', min: 'All −2', max: 'All +2', nogl: 'The 3D kangaroo cannot be drawn on this device.',
  brown_dark: 'dark brown', brown_light: 'light brown', blonde_dark: 'dark blonde',
};
const label = (key, value) => TEXT[key + ':' + value] ?? TEXT[value] ?? String(value).replace('_', ' ');

function norm(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const src = raw.traits && typeof raw.traits === 'object' ? raw.traits : {};
  const traits = {};
  for (const k of TRAITS) {
    const n = Math.round(Number(src[k]));
    traits[k] = Number.isFinite(n) ? Math.max(-2, Math.min(2, n)) : 0;
  }
  for (const k in CHOICES) traits[k] = CHOICES[k].includes(src[k]) ? src[k] : DEFAULTS[k];
  const wear = raw.wear && typeof raw.wear === 'object' ? raw.wear
    : { outfit: raw.outfit ?? null, hat: raw.hat ?? null, glasses: raw.glasses ?? null, accessory: raw.accessory ?? null };
  return { v: 2, fur: FURS[raw.fur] ? raw.fur : 'rust', traits, wear };
}

function post(message) {
  const text = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
  else if (window.parent !== window) window.parent.postMessage(message, '*');
}

// ---------- materiale și forme comune ----------

const RAMP = new THREE.DataTexture(new Uint8Array([135, 205, 255]), 3, 1, THREE.RedFormat);
RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter;
RAMP.needsUpdate = true;
const SPHERE = new THREE.SphereGeometry(1, 32, 24);
const ARM = new THREE.CapsuleGeometry(0.09, 0.26, 6, 14);
const TAIL = new THREE.ConeGeometry(0.25, 1.6, 24);
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x15102A, side: THREE.BackSide });
const GLINT = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
const LINE = 0.022;   // grosimea conturului, în unitățile scenei
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

// Cangurul întreg, refăcut la fiecare schimbare. Înălțime: cam 3,2 unități, cu tălpile la y = 0.
function build(config) {
  const t = config.traits, fur = FURS[config.fur];
  const own = [];   // ce se eliberează la următoarea refacere
  const mat = (color) => { const m = new THREE.MeshToonMaterial({ color, gradientMap: RAMP }); own.push(m); return m; };
  const mFur = mat(fur.color), mBelly = mat(fur.belly), mDark = mat('#2A1F2D'), mWhite = mat('#FFFFFF');
  const mInner = mat(mix(fur.belly, '#E9A0A8', 0.3)), mHair = mat(HAIR[t.hair_color]), mIris = mat(EYES[t.eye_color]);
  const root = new THREE.Group();
  root.userData.own = own;

  // Elipsoid cu raze `r` în punctul `p`, cu contur de grosime constantă.
  const ell = (parent, m, r, p, o = {}) => {
    const mesh = new THREE.Mesh(SPHERE, m);
    mesh.scale.set(r[0], r[1], r[2]);
    mesh.position.set(p[0], p[1], p[2]);
    if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.line !== false) {
      const hull = new THREE.Mesh(SPHERE, OUTLINE);
      hull.scale.set(1 + LINE / r[0], 1 + LINE / r[1], 1 + LINE / r[2]);
      mesh.add(hull);
    }
    parent.add(mesh);
    return mesh;
  };
  const solid = (parent, geo, m, p, rot, hull) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(p[0], p[1], p[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    const line = new THREE.Mesh(geo, OUTLINE);
    line.scale.set(hull[0], hull[1], hull[2]);
    mesh.add(line);
    parent.add(mesh);
    return mesh;
  };
  // Suprafața din față a unui elipsoid (centru `c`, raze `r`) deasupra punctului (x, y).
  const surf = (c, r, x, y) =>
    c[2] + r[2] * Math.sqrt(Math.max(0, 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2));
  // O linie curbată în jos (zâmbet, marsupiu), lipită de o suprafață.
  const arc = (parent, m, half, y0, dip, zAt) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 5 - 1, x = u * half, y = y0 - dip * (1 - u * u);
      pts.push(new THREE.Vector3(x, y, zAt(x, y) + 0.004));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.013, 6);
    own.push(geo);
    parent.add(new THREE.Mesh(geo, m));
  };

  // ----- corpul -----
  solid(root, TAIL, mFur, [0, 0.29, -1.08], [-1.77, 0, 0], [1.09, 1.03, 1.09]);
  const bellyC = [0, 0.8, 0.27], bellyR = [0.4, 0.52, 0.3];
  ell(root, mFur, [0.56, 0.7, 0.5], [0, 0.86, 0]);
  ell(root, mBelly, bellyR, bellyC, { line: false });
  arc(root, mDark, 0.2, 0.7, 0.06, (x, y) => surf(bellyC, bellyR, x, y));
  for (const s of [-1, 1]) {
    ell(root, mFur, [0.26, 0.36, 0.36], [s * 0.37, 0.5, -0.02]);
    ell(root, mFur, [0.17, 0.1, 0.44], [s * 0.3, 0.1, 0.25]);
    solid(root, ARM, mFur, [s * 0.5, 1.0, 0.26], [-0.93, 0, s * 0.12], [1.24, 1.1, 1.24]);
  }

  // ----- capul -----
  const head = new THREE.Group();
  head.position.set(0, 1.8, 0.1);
  root.add(head);
  const W = 1 + 0.07 * t.face_width;
  const skullC = [0, 0, 0], skullR = [0.56 * W, 0.55, 0.54];
  ell(head, mFur, skullR, skullC);
  const cheek = 0.215 + 0.04 * t.jaw;
  for (const s of [-1, 1]) ell(head, mFur, [cheek, cheek * 0.92, cheek], [s * 0.33 * W, -0.22, 0.17]);

  // botul: lungimea vine din `chin`, nasul din `nose`, gura din `mouth`
  const L = 1 + 0.11 * t.chin, mz = 0.34 + 0.23 * L;
  const muzC = [0, -0.2, mz], muzR = [0.27, 0.225, 0.37 * L];
  const patchC = [0, -0.275, mz + 0.015], patchR = [0.225, 0.15, 0.335 * L];
  const mPatch = t.facial_hair === 'beard' ? mHair
    : t.facial_hair === 'stubble' ? mat(mix(fur.belly, HAIR[t.hair_color], 0.5)) : mBelly;
  ell(head, mFur, muzR, muzC);
  ell(head, mPatch, patchR, patchC, { line: false });
  const noseW = 0.1 * (1 + 0.17 * t.nose);
  ell(head, mDark, [noseW, 0.07, 0.06], [0, -0.1, surf(muzC, muzR, 0, -0.1) - 0.015]);
  const onMuzzle = (x, y) => Math.max(surf(muzC, muzR, x, y), surf(patchC, patchR, x, y));
  arc(head, mDark, 0.085 * (1 + 0.2 * t.mouth), -0.262, 0.05, onMuzzle);
  if (t.facial_hair === 'beard') ell(head, mHair, [0.2, 0.2, 0.18], [0, -0.42, mz - 0.02]);
  if (t.facial_hair === 'moustache') {
    for (const s of [-1, 1]) {
      const x = s * 0.09, y = -0.185;
      ell(head, mHair, [0.1, 0.04, 0.05], [x, y, onMuzzle(x, y)], { rot: [0, s * 0.5, -s * 0.35] });
    }
  }

  // ochii, pleoapele și sprâncenele
  const er = 0.125 * (1 + 0.13 * t.eye_size);
  const ex = Math.max((0.235 + 0.032 * t.eye_spacing) * Math.sqrt(W), er * 1.1 + 0.015);
  const ey = 0.13;
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * ex, ey, surf(skullC, skullR, s * ex, ey) - er * 0.25);
    eye.rotation.set(0, s * 0.3, s * 0.17 * t.eye_tilt);
    head.add(eye);
    ell(eye, mWhite, [er * 1.1, er, er * 0.55], [0, 0, 0]);
    ell(eye, mIris, [er * 0.62, er * 0.62, er * 0.2], [0, 0, er * 0.42], { line: false });
    ell(eye, mDark, [er * 0.32, er * 0.32, er * 0.12], [0, 0, er * 0.55], { line: false });
    const glint = new THREE.Mesh(SPHERE, GLINT);
    glint.scale.setScalar(er * 0.13);
    glint.position.set(er * 0.2, er * 0.24, er * 0.64);
    eye.add(glint);
    ell(eye, mFur, [er * 1.22, er * 0.5, er * 0.66], [0, er * 0.95, -er * 0.02]);
    const thick = 0.03 + 0.012 * t.brow, bx = s * ex * 1.02, by = ey + er * 1.5 + thick;
    ell(head, mHair, [er * 1.05, thick, 0.045], [bx, by, surf(skullC, skullR, bx, by)],
      { rot: [0, s * 0.3, s * (0.1 * t.eye_tilt - 0.08)] });
  }

  // urechile
  const E = 1 + 0.14 * t.ear_size;
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.34 * W, 0.34, -0.06);
    ear.rotation.z = -s * 0.46;
    ear.userData.base = -s * 0.46;
    head.add(ear);
    ell(ear, mFur, [0.17 * E, 0.4 * E, 0.085], [0, 0.36 * E, 0]);
    ell(ear, mInner, [0.095 * E, 0.28 * E, 0.04], [0, 0.36 * E, 0.06], { line: false });
    ears.push(ear);
  }

  // smocul dintre urechi
  const tuft = (r, p, o) => ell(head, mHair, r, p, o);
  const style = t.hair_style;
  if (style === 'short') {
    tuft([0.15, 0.1, 0.15], [0, 0.53, 0.2]);
    for (const s of [-1, 1]) tuft([0.11, 0.08, 0.12], [s * 0.13, 0.52, 0.13]);
  }
  if (style === 'medium' || style === 'long' || style === 'tied') {
    tuft([0.26, 0.14, 0.22], [0, 0.5, 0.2]);
    tuft([0.2, 0.1, 0.2], [0, 0.56, 0]);
    for (const s of [-1, 1]) tuft([0.16, 0.12, 0.18], [s * 0.2, 0.47, 0.1]);
  }
  if (style === 'long') {
    tuft([0.5 * W, 0.45, 0.2], [0, -0.05, -0.42]);
    for (const s of [-1, 1]) tuft([0.13, 0.4, 0.16], [s * 0.56 * W, -0.1, -0.1]);
  }
  if (style === 'tied') {
    tuft([0.14, 0.14, 0.14], [0, 0.48, -0.3]);
    tuft([0.1, 0.3, 0.1], [0, 0.18, -0.58], { rot: [0.25, 0, 0] });
  }
  if (style === 'curly') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      tuft([0.11, 0.11, 0.11], [0.2 * Math.sin(a), 0.5, 0.06 + 0.2 * Math.cos(a)]);
    }
    tuft([0.12, 0.12, 0.12], [0, 0.6, 0.06]);
  }

  root.userData.head = head;
  root.userData.ears = ears;
  return root;
}

// ---------- scena ----------

const stage = document.getElementById('stage');
const VIEWS = { full: { y: 1.75, look: 1.6, dist: 6.9 }, head: { y: 2.1, look: 2.1, dist: 4.4 } };
let renderer, scene, camera, pivot, kangaroo;
let config = norm(null);
let view = q.get('view') === 'head' ? 'head' : 'full';
let dragged = false;

function frame(name, aspect) {
  const v = VIEWS[name];
  camera.aspect = aspect;
  camera.position.set(0, v.y, v.dist * Math.max(1, 0.62 / aspect));
  camera.lookAt(0, v.look, 0);
  camera.updateProjectionMatrix();
}

function resize() {
  const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  frame(view, w / h);
}

function set(raw) {
  config = norm(raw);
  if (kangaroo) {
    pivot.remove(kangaroo);
    for (const item of kangaroo.userData.own) item.dispose();
  }
  kangaroo = build(config);
  pivot.add(kangaroo);
  syncPanel();
}

// PNG pătrat cu capul, pentru liste. Fondul rămâne transparent.
function snapshot(size = 256) {
  const turn = [pivot.rotation.x, pivot.rotation.y];
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  frame('head', 1);
  pivot.rotation.set(0.05, -0.45, 0);
  renderer.render(scene, camera);
  const png = renderer.domElement.toDataURL('image/png');
  pivot.rotation.set(turn[0], turn[1], 0);
  resize();
  return png;
}

function start() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  stage.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x6A5F8F, 1.5));
  const sun = new THREE.DirectionalLight(0xFFFFFF, 2.4);
  sun.position.set(2.5, 4, 5);
  scene.add(sun);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.95, 1.25, 1);
  shadow.position.set(0, 0.004, -0.25);
  pivot = new THREE.Group();
  pivot.rotation.y = -0.45;
  pivot.add(shadow);
  scene.add(pivot);

  let last = null;
  stage.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; dragged = true; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (!last) return;
    pivot.rotation.y += (e.clientX - last[0]) * 0.01;
    pivot.rotation.x = Math.max(-0.25, Math.min(0.4, pivot.rotation.x + (e.clientY - last[1]) * 0.006));
    last = [e.clientX, e.clientY];
  });
  for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, () => { last = null; });
  new ResizeObserver(resize).observe(stage);

  let initial = null;
  try { initial = JSON.parse(q.get('config') || 'null'); } catch { initial = null; }
  set(initial);
  resize();
  renderer.setAnimationLoop((ms) => {
    const s = ms / 1000;
    kangaroo.position.y = 0.012 * Math.sin(s * 2);
    kangaroo.userData.head.rotation.z = 0.03 * Math.sin(s * 1.3);
    kangaroo.userData.ears.forEach((ear, i) => { ear.rotation.z = ear.userData.base + 0.035 * Math.sin(s * 1.7 + i); });
    if (!dragged) pivot.rotation.y = -0.45 + 0.18 * Math.sin(s * 0.5);
    renderer.render(scene, camera);
  });
  post({ type: 'avatar:ready', config });
}

// ---------- reglajele (doar cu ?edit=1) ----------

const panel = document.getElementById('panel');
const inputs = {};

function changed() {
  const traits = {};
  for (const k of TRAITS) traits[k] = Number(inputs[k].value);
  for (const k in CHOICES) traits[k] = inputs[k].value;
  set({ ...config, fur: inputs.fur.value, traits });
  post({ type: 'avatar:change', config });
}

function syncPanel() {
  if (!inputs.fur) return;
  inputs.fur.value = config.fur;
  for (const k of TRAITS) { inputs[k].value = config.traits[k]; inputs[k].nextElementSibling.value = config.traits[k]; }
  for (const k in CHOICES) inputs[k].value = config.traits[k];
}

function buildPanel() {
  const el = (tag, props = {}, parent = panel) => parent.appendChild(Object.assign(document.createElement(tag), props));
  const row = (key) => { const r = el('div', { className: 'row' }); el('label', { textContent: TEXT[key] }, r); return r; };
  const select = (key, values, names) => {
    const s = el('select', {}, row(key));
    values.forEach((v) => el('option', { value: v, textContent: names(v) }, s));
    s.addEventListener('change', changed);
    inputs[key] = s;
  };
  el('h2', { textContent: TEXT.shape });
  for (const k of TRAITS) {
    const r = row(k);
    inputs[k] = el('input', { type: 'range', min: -2, max: 2, step: 1, value: 0 }, r);
    el('output', { value: 0 }, r);
    inputs[k].addEventListener('input', changed);
  }
  const all = (pick) => () => { for (const k of TRAITS) inputs[k].value = pick(); changed(); };
  const btns = el('div', { className: 'btns' });
  el('button', { textContent: TEXT.reset, onclick: all(() => 0) }, btns);
  el('button', { textContent: TEXT.min, onclick: all(() => -2) }, btns);
  el('button', { textContent: TEXT.max, onclick: all(() => 2) }, btns);
  el('button', { textContent: TEXT.random, onclick: all(() => Math.floor(Math.random() * 5) - 2) }, btns);
  el('h2', { textContent: TEXT.look });
  select('fur', Object.keys(FURS), (v) => FURS[v].name);
  for (const k in CHOICES) select(k, CHOICES[k], (v) => label(k, v));
}

// ---------- mesaje de la aplicație ----------

function onMessage(event) {
  let data = event.data;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { return; } }
  if (!data || typeof data !== 'object' || !renderer) return;
  if (data.type === 'avatar:set') set(data.config);
  if (data.type === 'avatar:snapshot') post({ type: 'avatar:snapshot', png: snapshot(Number(data.size) || 256) });
}
window.addEventListener('message', onMessage);
document.addEventListener('message', onMessage);   // WebView pe Android

if (q.get('bg') === 'none') document.body.classList.add('clear');
if (q.get('edit') === '1') { document.body.classList.add('edit'); buildPanel(); }
try {
  start();
  window.avatarScene = { set, get: () => config, snapshot };
} catch (error) {
  const box = document.getElementById('err');
  box.textContent = TEXT.nogl;
  box.style.display = 'grid';
  post({ type: 'avatar:error', message: String(error) });
}
</script>
</body>
</html>
"""


def avatar_scene_page(lang: str = "ro") -> str:
    lang = "en" if lang == "en" else "ro"
    furs = {item["id"]: {**item["data"], "name": item[f"name_{lang}"]} for item in FURS}
    return _SCENE_PAGE.replace("__LANG__", lang).replace("__FURS__", json.dumps(furs, ensure_ascii=False))
