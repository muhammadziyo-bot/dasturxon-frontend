// The ready-made questions. Each is a pair of options: "Which does X like more: A or B?"
// To add one: put any new option in OPTIONS, then the pair in the right pack below.

// id: [emoji, name]. An empty emoji means art.js draws it.
export const OPTIONS = {
  osh: ['', 'Osh'], somsa: ['', 'Somsa'], manti: ['', 'Manti'],
  shashlik: ['', 'Shashlik'], norin: ['', 'Norin'], shorva: ['', 'Sho‘rva'],
  non: ['', 'Non'], sumalak: ['', 'Sumalak'], anor: ['', 'Anor'],
  qovun: ['', 'Qovun'], uzum: ['', 'Uzum'], holva: ['', 'Holva'],
  lagmon: ['', 'Lag‘mon'], chuchvara: ['', 'Chuchvara'], tarvuz: ['', 'Tarvuz'],
  kokchoy: ['', 'Ko‘k choy'], qorachoy: ['', 'Qora choy'],
  pizza: ['🍕', 'Pitsa'], burger: ['🍔', 'Burger'], sushi: ['🍣', 'Sushi'],
  doner: ['🌯', 'Lavash'], fri: ['🍟', 'Kartoshka fri'], popkorn: ['🍿', 'Popkorn'],
  qahva: ['☕', 'Qahva'], cola: ['🥤', 'Kola'], kompot: ['🧃', 'Kompot'], limonad: ['🍋', 'Limonad'],
  muzqaymoq: ['🍦', 'Muzqaymoq'], shokolad: ['🍫', 'Shokolad'], tort: ['🍰', 'Tort'],
  asal: ['🍯', 'Asal'], olma: ['🍎', 'Olma'], banan: ['🍌', 'Banan'],
  gilos: ['🍒', 'Gilos'], qulupnay: ['🍓', 'Qulupnay'], shaftoli: ['🍑', 'Shaftoli'],
  tuxum: ['🍳', 'Tuxum'], botqa: ['🥣', 'Bo‘tqa'], yongoq: ['🥜', 'Yeryong‘oq'],
  shirin: ['🍭', 'Shirin'], achchiq: ['🌶️', 'Achchiq'],
  nok: ['🍐', 'Nok'], apelsin: ['🍊', 'Apelsin'], ananas: ['🍍', 'Ananas'],
  kivi: ['🥝', 'Kivi'], sut: ['🥛', 'Sut'],
};

const pairs = (text) => text.trim().split(/\s+/).map((p) => { const [a, b] = p.split('-'); return { a, b }; });
const milliy = pairs(`osh-manti somsa-shashlik lagmon-norin chuchvara-shorva kokchoy-qorachoy qovun-tarvuz anor-uzum
  holva-sumalak osh-shashlik manti-chuchvara lagmon-shorva non-somsa`);
const shirin = pairs(`pizza-burger doner-somsa sushi-osh burger-doner pizza-sushi popkorn-fri yongoq-popkorn tuxum-botqa
  muzqaymoq-shokolad tort-holva asal-shokolad tort-muzqaymoq shirin-achchiq`);
const meva = pairs(`olma-banan olma-nok gilos-qulupnay gilos-uzum shaftoli-uzum ananas-kivi apelsin-ananas qahva-kokchoy
  qahva-qorachoy sut-qahva cola-kompot limonad-cola limonad-kompot`);
export const PACKS = { aralash: [...milliy, ...shirin, ...meva], milliy, shirin, meva };

const same = (x, y) => x.a === y.a && x.b === y.b;
/** Up to `count` random pairs from a pack, skipping any already in `used`. */
export function draw(pack, count, used = []) {
  const left = PACKS[pack].filter((p) => !used.some((u) => same(u, p)));
  const out = [];
  while (out.length < count && left.length) out.push(...left.splice(Math.floor(Math.random() * left.length), 1));
  return out;
}
