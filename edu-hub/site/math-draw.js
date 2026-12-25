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
