// Every dish is drawn from above as SVG, so there are no image files to load.
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const n = (x) => +x.toFixed(1);
const times = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join('');
const ring = (k, r, f) => times(k, (i) => {
  const a = (i / k) * Math.PI * 2;
  return f(n(50 + r * Math.cos(a)), n(50 + r * Math.sin(a)), n((a * 180) / Math.PI));
});
const dot = (x, y, r, c) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${c}"/>`;
const scatter = (seed, k, R, f) => {
  const r = rng(seed);
  return times(k, () => {
    const a = r() * 6.283, d = Math.sqrt(r()) * R;
    return f(n(50 + d * Math.cos(a)), n(50 + d * Math.sin(a)), n(r() * 180), r());
  });
};

const plate = `<circle cx="50" cy="50" r="48" fill="#fdfcf7"/><circle cx="50" cy="50" r="46" fill="#1d4e9e"/>
  ${ring(16, 40, (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="3" transform="rotate(${a} ${x} ${y})" fill="#fdfcf7"/><circle cx="${x}" cy="${y}" r="1.5" fill="#27a3b8"/>`)}
  <circle cx="50" cy="50" r="34.5" fill="#27a3b8"/><circle cx="50" cy="50" r="33" fill="#fdfcf7"/>`;
const bowl = (c) => `${plate}<circle cx="50" cy="50" r="31" fill="${c}"/>`;
const herbs = (seed, k, R) => scatter(seed, k, R, (x, y, a) => `<rect x="${x}" y="${y}" width="3.4" height="1.4" rx=".7" transform="rotate(${a} ${x} ${y})" fill="#3f8f3a"/>`);

const tea = (c, light) => `${plate}<circle cx="50" cy="50" r="28" fill="#1d4e9e"/><circle cx="50" cy="50" r="25.5" fill="#fdfcf7"/><circle cx="50" cy="50" r="22" fill="${c}"/><path d="M34 44a18 18 0 0 1 12-11" stroke="${light}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;

const DRAW = {
  osh: () => plate + dot(50, 50, 29, '#e8a93a')
    + scatter(7, 150, 28, (x, y, a, c) => `<ellipse cx="${x}" cy="${y}" rx="2.7" ry=".95" transform="rotate(${a} ${x} ${y})" fill="${c > 0.5 ? '#f7cf6b' : '#fbe3a0'}"/>`)
    + scatter(21, 26, 25, (x, y, a) => `<rect x="${x}" y="${y}" width="8" height="1.8" rx=".9" transform="rotate(${a} ${x} ${y})" fill="#e2661b"/>`)
    + scatter(5, 7, 15, (x, y, a) => `<rect x="${n(x - 4)}" y="${n(y - 3)}" width="8.5" height="6.5" rx="2" transform="rotate(${a} ${x} ${y})" fill="#74391c"/>`)
    + `<circle cx="50" cy="49" r="7" fill="#f6eddc"/>${ring(7, 3.8, (x, y) => dot(x, y - 1, 2.6, '#fffaf0'))}${dot(50, 49, 1.4, '#c9b48f')}`,
  somsa: () => plate + [0, 120, 240].map((a) => `<g transform="rotate(${a} 50 50)"><path d="M50 46 L36 25 Q50 17 64 25 Z" fill="#b8651b" stroke="#b8651b" stroke-width="4" stroke-linejoin="round"/><path d="M50 43 L38 26 Q50 20 62 26 Z" fill="#e39a3b" stroke="#e39a3b" stroke-width="2" stroke-linejoin="round"/>${[[45, 27], [51, 25], [56, 28], [49, 32], [53, 35]].map(([x, y]) => dot(x, y, 0.9, '#fff3d2')).join('')}</g>`).join(''),
  manti: () => plate + [[50, 33], [34, 45], [66, 45], [40, 64], [60, 64]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 20})"><circle r="10" fill="#d9cdb4"/><circle r="9" cy="-.8" fill="#f7efdf"/><path d="M-6-6 6 6M6-6-6 6" stroke="#cdbd9c" stroke-width="1.8" stroke-linecap="round"/><circle r="2.2" fill="#fffaf0"/></g>`).join('') + herbs(4, 14, 27),
  shashlik: () => plate + [34, 50, 66].map((y, k) => `<g transform="rotate(-18 50 50)"><path d="M12 ${y}H88" stroke="#8d8f94" stroke-width="1.8"/>${times(5, (i) => { const fat = (i + k) % 3 === 2; return `<rect x="${24 + i * 10.6}" y="${y - 5}" width="9.4" height="10" rx="3" fill="${fat ? '#f0d3a1' : '#7a2f16'}"/><path d="M${27 + i * 10.6} ${y - 2}h4" stroke="${fat ? '#d9a869' : '#b4552b'}" stroke-width="1.6" stroke-linecap="round"/>`; })}</g>`).join('') + ring(3, 26, (x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="none" stroke="#c77fb0" stroke-width="1.5"/>`),
  norin: () => plate + dot(50, 50, 28, '#ead9b6')
    + scatter(11, 60, 21, (x, y, a, c) => `<path d="M${n(x - 8)} ${y}q8 ${n(c * 10 - 5)} 16 0" transform="rotate(${a} ${x} ${y})" stroke="${c > 0.5 ? '#fbf2dc' : '#d9c08d'}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`)
    + scatter(3, 20, 20, (x, y, a) => `<rect x="${x}" y="${y}" width="8" height="2.2" rx="1" transform="rotate(${a} ${x} ${y})" fill="#6d2c1b"/>`),
  shorva: () => bowl('#d98724') + scatter(9, 16, 27, (x, y, a, c) => `<circle cx="${x}" cy="${y}" r="${n(1 + c * 2)}" fill="#f2b04a" opacity=".8"/>`)
    + '<ellipse cx="41" cy="42" rx="10" ry="8" fill="#f6dc8d"/><ellipse cx="62" cy="55" rx="9" ry="7" fill="#f6dc8d"/><circle cx="60" cy="37" r="5.5" fill="#e2611a"/><circle cx="60" cy="37" r="2.4" fill="#f08a3c"/><circle cx="37" cy="60" r="5.5" fill="#e2611a"/><circle cx="37" cy="60" r="2.4" fill="#f08a3c"/><rect x="45" y="55" width="11" height="9" rx="3" fill="#74391c"/>' + herbs(8, 18, 26),
  non: () => `<circle cx="50" cy="50" r="46" fill="#a95a17"/><circle cx="50" cy="49" r="44.5" fill="#de9438"/><circle cx="50" cy="49" r="37" fill="#eaae52"/><circle cx="50" cy="50" r="24" fill="#c97a27"/><circle cx="50" cy="50" r="22.5" fill="#f1c67a"/>`
    + ring(12, 17, (x, y) => dot(x, y, 1.5, '#9c5516')) + ring(8, 11, (x, y) => dot(x, y, 1.5, '#9c5516')) + ring(4, 5, (x, y) => dot(x, y, 1.5, '#9c5516'))
    + ring(22, 40, (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="1" transform="rotate(${a + 60} ${x} ${y})" fill="#fff0c9"/>`),
  sumalak: () => bowl('#6b3414') + '<path d="M50 50c4-5 11 0 8 7s-17 6-19-4 9-20 21-15 15 22 5 30-29 5-34-8" fill="none" stroke="#9c5a2b" stroke-width="3" stroke-linecap="round"/>' + scatter(6, 7, 23, (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2.3" transform="rotate(${a} ${x} ${y})" fill="#cfa878"/>`),
  anor: () => plate + `<path d="M43 23 45 13l5 5 5-5 2 10z" fill="#a51c30"/><circle cx="50" cy="51" r="28.5" fill="#b3203a"/><circle cx="50" cy="51" r="25.5" fill="#f6dfb4"/>`
    + times(6, (i) => `<g transform="rotate(${i * 60} 50 51)">${[[50, 31], [44.5, 34], [55.5, 34], [50, 37.5], [46.5, 41], [53.5, 41], [50, 44.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.7" ry="3.3" fill="#c4122f"/><circle cx="${x - 0.8}" cy="${y - 1}" r=".8" fill="#ff8d99"/>`).join('')}</g>`),
  qovun: () => plate + [[41, 34, -24], [57, 50, -24], [43, 66, -24]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-21-6A21 19 0 0 0 21-6Z" fill="#7d9b35"/><path d="M-19-6A19 16.4 0 0 0 19-6Z" fill="#dbe6a0"/><path d="M-17-6A17 13.6 0 0 0 17-6Z" fill="#ffb765"/><path d="M-10-6A10 5 0 0 0 10-6Z" fill="#f2913c"/>${[-6, -2, 2, 6].map((d) => `<ellipse cx="${d}" cy="-4.2" rx="1" ry="1.6" fill="#fff3d2"/>`).join('')}</g>`).join(''),
  tarvuz: () => plate + [[41, 34, -24], [57, 50, -24], [43, 66, -24]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-21-6A21 19 0 0 0 21-6Z" fill="#1f6b35"/><path d="M-19-6A19 16.4 0 0 0 19-6Z" fill="#dff0c8"/><path d="M-17-6A17 13.6 0 0 0 17-6Z" fill="#e23b4e"/>${[[-9, -2], [-3, -1], [3, -3], [9, -2], [-5, 3], [2, 3]].map(([d, e]) => `<ellipse cx="${d}" cy="${e}" rx=".9" ry="1.5" fill="#3a1218"/>`).join('')}</g>`).join(''),
  lagmon: () => bowl('#c4471d') + scatter(17, 46, 20, (x, y, a, c) => `<path d="M${n(x - 9)} ${y}q9 ${n(c * 12 - 6)} 18 0" transform="rotate(${a} ${x} ${y})" stroke="${c > 0.5 ? '#fbeabf' : '#eccf8c'}" stroke-width="2.3" fill="none" stroke-linecap="round"/>`)
    + scatter(23, 9, 14, (x, y, a, c) => `<rect x="${x}" y="${y}" width="7" height="4" rx="1.4" transform="rotate(${a} ${x} ${y})" fill="${c > 0.6 ? '#d4281f' : c > 0.3 ? '#74391c' : '#4f9a3f'}"/>`) + herbs(12, 14, 24),
  chuchvara: () => bowl('#e3a647') + [[38, 36], [54, 32], [66, 44], [34, 53], [50, 48], [62, 61], [45, 66]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 47})"><path d="M-8 2Q0-9 8 2 5 7 0 5-5 7-8 2z" fill="#d9c9a4"/><path d="M-7 1Q0-9 7 1 4 5 0 3.6-4 5-7 1z" fill="#fbf4e2"/><circle cy="-1" r="2" fill="#e6d0ad"/></g>`).join('') + herbs(15, 18, 26),
  kokchoy: () => tea('#c3bd4c', '#dcd878') + '<path d="M44 52q6-12 14-6-4 11-14 6z" fill="#5f8f35"/>',
  qorachoy: () => tea('#8c3513', '#b45724') + '<circle cx="52" cy="48" r="9" fill="#f6d44c"/><circle cx="52" cy="48" r="7.4" fill="#fbe891"/><path d="M52 41v14M45 48h14M47 43l10 10M57 43 47 53" stroke="#f6d44c" stroke-width="1.2"/>',
  uzum: () => plate + '<path d="M50 27Q52 19 60 17" stroke="#6b4a22" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 27q-17-10-22 4 12 7 22-4z" fill="#4c9a3c"/>'
    + [[36, 34], [46, 32], [56, 33], [66, 36], [40, 43], [50, 42], [60, 43], [44, 52], [54, 52], [64, 51], [48, 61], [58, 61], [52, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.4" fill="#4b2167"/><circle cx="${x}" cy="${y}" r="5.4" fill="#73409a"/><circle cx="${x - 1.8}" cy="${y - 2}" r="1.5" fill="#cbb0e2"/>`).join(''),
  holva: () => plate + [[50, 32], [36, 43], [64, 43], [50, 50], [36, 60], [64, 60], [50, 68]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><path d="M0-9 11 0 0 9-11 0z" fill="#b98545"/><path d="M0-10 11-1 0 8-11-1z" fill="#ecc98e"/><ellipse cy="-1" rx="2.8" ry="1.7" transform="rotate(${i * 40})" fill="#6f9a3e"/></g>`).join(''),
};

const cache = {};
export const dish = (id) => (cache[id] ??= `<svg viewBox="0 0 100 100" aria-hidden="true">${DRAW[id]()}</svg>`);
export const isDrawn = (id) => Object.hasOwn(DRAW, id);
/** The twelve a guest can be; other drawings are only quiz options. */
export const DISHES = ['osh', 'somsa', 'manti', 'shashlik', 'norin', 'shorva', 'non', 'sumalak', 'anor', 'qovun', 'uzum', 'holva'];
export const emptyPlate = `<svg viewBox="0 0 100 100" aria-hidden="true">${plate}</svg>`;

export const teapot = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M70 42Q88 34 90 22" stroke="#1d4e9e" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M28 38Q8 42 14 60T33 66" stroke="#1d4e9e" stroke-width="6" fill="none"/><circle cx="50" cy="54" r="30" fill="#1d4e9e"/>${ring(10, 21, (x, y) => dot(x, y + 4, 4, '#fdfcf7') + dot(x, y + 4, 1.6, '#27a3b8'))}<circle cx="50" cy="54" r="13" fill="#fdfcf7"/><circle cx="50" cy="54" r="10" fill="#27a3b8"/><circle cx="50" cy="54" r="4.5" fill="#e8a93a"/></svg>`;
export const envelope = '<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1" y="1" width="18" height="14" rx="2" fill="#fff6df" stroke="#8a2a2f" stroke-width="1.6"/><path d="M2 3l8 6 8-6" fill="none" stroke="#8a2a2f" stroke-width="1.6"/></svg>';
