const svgNS = 'http://www.w3.org/2000/svg';

function go(tag, attributes, children = []) {
  const el = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

const path = (d, css = 'ink') => go('path', { d, class: css });
const box = (x, y, width, height, rx = 8, css = 'sheet') => go('rect', { x, y, width, height, rx, class: css });
const dot = (cx, cy, r, css = 'accent') => go('circle', { cx, cy, r, class: css });
const group = (css, ...children) => go('g', { class: css }, children);
const wave = (x, y, amp) => `M${x} ${y} h10 l6 ${-amp * .48} 7 ${amp} 8 ${-amp * 1.65} 8 ${amp * 2.15} 8 ${-amp * 1.58} 7 ${amp * .75} h14`;

function waveform() {
  return [
    group('device', box(55, 17, 62, 120, 12), box(69, 40, 57, 83, 8, 'tinted'),
      box(63, 26, 18, 10, 4, 'fine'), dot(76, 51, 3.5), path('M83 67h29M83 75h20', 'fine')),
    group('signal', path(wave(119, 73, 25), 'signal-a'), path(wave(119, 100, 16), 'signal-b')),
    group('other mover', dot(240, 107, 8, 'tinted'), path('M226 134q14-24 28 0'), path('M215 110H195', 'fine')),
    group('notes mover', box(192, 34, 76, 82, 8), path('M206 52h42m-42 11h31m-31 12h47m-47 12h36m-36 12h21', 'accent-stroke'))
  ];
}

function pipeline() {
  return [
    path('M99 76h22m72 0h22', 'accent-stroke'),
    group('tile slide-left', box(26, 48, 69, 57, 9), path('M45 82V69m8 19V64m8 28V60m8 24V68m8 14V71')),
    group('tile rise', box(121, 48, 68, 57, 9, 'tinted'), box(144, 73, 22, 17, 4), path('M148 73v-6a7 7 0 0 1 14 0v6m-7 7v3')),
    group('tile slide-right', box(215, 48, 69, 57, 9), path('M237 76h25m-22 3 2 12h15l2-12m-15-7 3-5h6l3 5'))
  ];
}

function permission() {
  return [
    group('slide-left', box(31, 38, 94, 74, 9), path('M42 95l24-23 16 13 13-10 19 20'), dot(98, 60, 7, 'tinted')),
    group('rise', path('M124 76h29m15 0h21m-7-7 7 7-7 7', 'accent-stroke'), dot(160, 76, 10, 'tinted'), path('M156 76l3 3 5-6')),
    group('slide-right', box(193, 43, 78, 65, 8, 'tinted'), path('M205 61l4 4 7-8m6 5h33m-32 16h29m-29 12h22'), box(206, 74, 9, 8, 2))
  ];
}

function attribution() {
  return [
    path('M95 62h20l83 34h19M95 96h20l83-34h19', 'accent-stroke'),
    group('slide-left', box(37, 43, 55, 32, 7), box(37, 81, 55, 32, 7), path('M50 59h27M50 97h27')),
    group('swap-down', box(220, 82, 56, 29, 7, 'tinted'), path('M235 97h25')),
    group('swap-up', box(220, 44, 56, 29, 7), path('M235 59h25'))
  ];
}

function inference() {
  return [
    group('layer rise', box(81, 19, 145, 76, 9, 'tinted'), path('M103 67l22-17 26 12 28-20 23 15', 'accent-stroke'),
      dot(125, 50, 3), dot(151, 62, 3), dot(179, 42, 3)),
    group('layer fall', box(64, 84, 153, 50, 9), path('M81 102h98m-98 12h76')),
    path('M238 48h15v62h-23', 'fine')
  ];
}

function network() {
  return [
    path('M154 65V43m-23 42-50 19m97-19 49 19', 'accent-stroke'),
    group('rise', box(130, 12, 48, 31, 8), path('M145 26h18m-12 5h6')),
    group('slide-left', box(38, 94, 48, 32, 8), path('M51 104l7 9 11-12')),
    group('slide-right', box(223, 94, 48, 32, 8), path('M239 104h16v11h-16z')),
    group('tile', dot(154, 78, 24, 'tinted'), dot(154, 78, 6))
  ];
}

function balance() {
  return [
    path('M154 74v49m-28 0h56', 'ink'),
    group('beam', path('M62 67h185', 'accent-stroke'), dot(154, 67, 6),
      path('M78 68l-14 29h28zm152 0-14 29h28z', 'ink'),
      box(48, 96, 61, 17, 6, 'tinted'), box(201, 96, 61, 17, 6, 'tinted')),
    path('M154 35v12m-13-6h26', 'fine')
  ];
}

function stack() {
  return [
    group('slide-left', box(45, 31, 96, 74, 8), path('M60 48h55m-55 11h39m-39 12h54', 'fine')),
    group('slide-right', box(174, 40, 91, 65, 8), path('M189 57h54m-54 11h32m-32 12h52', 'fine')),
    group('rise', box(100, 62, 111, 67, 8, 'tinted'), path('M118 81h74m-74 13h54m-54 13h62', 'accent-stroke'))
  ];
}

const templates = { waveform, pipeline, permission, attribution, inference, network, balance, stack };
const waveScenes = ['capture', 'transcript', 'overlap'];

export function renderScene(container, scene) {
  const family = waveScenes.includes(scene) ? 'waveform' : scene;
  if (container.dataset.family !== family) {
    const svg = go('svg', { viewBox: '0 0 310 150', 'aria-hidden': 'true', focusable: 'false' }, templates[family]());
    container.replaceChildren(svg);
  }
  container.dataset.family = family;
  container.dataset.scene = scene;
}

export function renderVisual(container, card, caption, language) {
  renderScene(container, card.scene);
  caption.replaceChildren(...card.labels.map((text, i) => {
    const item = document.createElement('span');
    const label = document.createElement('b');
    label.textContent = String.fromCharCode(65 + i);
    label.setAttribute('aria-hidden', 'true');
    const description = document.createElement('bdi');
    description.lang = language;
    description.dir = 'auto';
    description.textContent = text;
    item.append(label, description);
    return item;
  }));
  container.setAttribute('aria-describedby', caption.id);
}

export function animateScene(container, direction = 1) {
  const svg = container.firstElementChild;
  if (!svg) return;
  for (const running of svg.getAnimations({ subtree: true })) running.cancel();
  const play = (query, frames, duration = 490) => {
    for (const shape of svg.querySelectorAll(query)) {
      shape.animate(frames, { duration, easing: 'cubic-bezier(.2,.68,.2,1)' });
    }
  };
  const move = (query, x, y) => play(query, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'translate(0,0)' }]);
  move('.slide-left', -24 * direction, 0);
  move('.slide-right', 24 * direction, 0);
  move('.rise', 0, 18);
  move('.fall', 0, -14);
  move('.swap-up', 0, 38);
  move('.swap-down', 0, -38);
  play('.beam', [{ transform: `rotate(${8 * direction}deg)` }, { transform: 'rotate(0)' }], 630);
  if (container.dataset.family === 'waveform') {
    const scene = container.dataset.scene;
    if (scene === 'capture') move('.device', -13 * direction, 0);
    if (scene === 'transcript') move('.notes', -20 * direction, 9);
    if (scene === 'overlap') move('.other', 36 * direction, 0);
    play('.signal-a, .signal-b', [{ strokeDasharray: '140', strokeDashoffset: 130 }, { strokeDasharray: '140', strokeDashoffset: 0 }], 630);
  }
}
