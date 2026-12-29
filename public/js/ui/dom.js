/** el('button.primary', { onclick }, 'Text', childNode) */
export function el(spec, ...rest) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  const props = rest[0] && rest[0].constructor === Object ? rest.shift() : {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...rest.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export const number = (n) => n.toLocaleString('en-GB');
export const plural = (n, one, many = one + 's') => `${number(n)} ${n === 1 ? one : many}`;
export const longDate = (date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const shortDate = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function announce(text) {
  const live = document.getElementById('live');
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = text; });
}

/** Little pixel icons, drawn as SVG squares so they stay sharp. */
const ICONS = {
  soundOn: ['..#.....', '.##..#..', '###.#.#.', '###.#.##', '###.#.##', '###.#.#.', '.##..#..', '..#.....'],
  soundOff: ['..#.....', '.##.....', '###.#..#', '###..##.', '###..##.', '###.#..#', '.##.....', '..#.....'],
  settings: ['...##...', '.######.', '.##..##.', '##....##', '##....##', '.##..##.', '.######.', '...##...'],
  crown: ['........', '#..##..#', '##.##.##', '########', '########', '########', '.######.', '........'],
  tick: ['........', '.......#', '......##', '#....##.', '##..##..', '.####...', '..##....', '........'],
  same: ['........', '.######.', '.######.', '........', '........', '.######.', '.######.', '........'],
  close: ['#......#', '##....##', '.##..##.', '..####..', '..####..', '.##..##.', '##....##', '#......#'],
  home: ['...##...', '..####..', '.######.', '########', '.######.', '.##..##.', '.##..##.', '........'],
  soundWaiting: ['..#.....', '.##.....', '###.....', '###.#.#.', '###.#.#.', '###.....', '.##.....', '..#.....'],
  play: ['.##.....', '.####...', '.######.', '.#######', '.#######', '.######.', '.####...', '.##.....'],
  arrow: ['...#....', '...##...', '######..', '#######.', '#######.', '######..', '...##...', '...#....'],
  leaf: ['....####', '..######', '.####.##', '.###.###', '###.###.', '##.####.', '#.###...', '#.......'],
};
export const icon = (name) => pixelIcon(ICONS[name]);

export function pixelIcon(rows) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
  svg.append(path);
  return svg;
}
