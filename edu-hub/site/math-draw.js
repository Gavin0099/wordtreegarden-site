// Drawing helpers shared by the layout and the figure files. Sizes are in millimetres.
const SVG = 'http://www.w3.org/2000/svg';
export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(child => child != null));
  return node;
}
// shapes: [[tag, attributes, text?]]. Use attributes only; the site's security policy blocks inline styles.
export function svg(width, height, shapes) {
  const root = document.createElementNS(SVG, 'svg');
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.setAttribute('width', `${width}mm`);
  root.setAttribute('height', `${height}mm`);
  root.setAttribute('aria-hidden', 'true');
  for (const [tag, attributes, text] of shapes) {
    const shape = document.createElementNS(SVG, tag);
    const defaults = tag === 'text' ? {fill: '#000', 'text-anchor': 'middle', 'font-family': 'system-ui, "Noto Sans TC", sans-serif'} : {fill: '#fff', stroke: '#000', 'stroke-width': .3};
    for (const [name, value] of Object.entries({...defaults, ...attributes})) shape.setAttribute(name, value);
    if (text != null) shape.textContent = text;
    root.append(shape);
  }
  return root;
}
export const repeat = (count, make) => Array.from({length: count}, (_, i) => make(i));
// Text with stacked fractions: '[3/4]' and '[1 3/4]'. Returns strings and nodes.
// A mark after a fraction stays on its line.
export const rich = text => String(text).split(/(\[(?:\d+ )?\d+\/\d+\][，。、？」）]*)/).filter(Boolean).map(part => {
  const m = /^\[(?:(\d+) )?(\d+)\/(\d+)\]$/.exec(part.replace(/[，。、？」）]+$/, ''));
  if (!m) return part;
  const node = el('span', 'math-frac', m[1] ? el('b', '', m[1]) : null, el('span', '', el('span', '', m[2]), el('span', '', m[3])));
  node.setAttribute('role', 'img'); node.setAttribute('aria-label', `${m[1] ? `${m[1]} 又 ` : ''}${m[3]} 分之 ${m[2]}`);
  const mark = part.slice(part.indexOf(']') + 1);
  return mark ? el('span', 'math-keep', node, mark) : node;
});
