// 5x7 column font, drawn to whole pixels
const D = '0000000000|00005f0000|0007000700|147f147f14|242a7f2a12|2313086462|3649562050|0008070300|001c224100|0041221c00|2a1c7f1c2a|08083e0808|0080703000|0808080808|0000606000|2010080402|3e5149453e|00427f4000|7249494946|2141494d33|1814127f10|2745454539|3c4a494931|4121110907|3649494936|464949291e|0000140000|0040340000|0008142241|1414141414|0041221408|0201590906|3e415d594e|7c1211127c|7f49494936|3e41414122|7f4141413e|7f49494941|7f09090901|3e41415173|7f0808087f|00417f4100|2040413f01|7f08142241|7f40404040|7f021c027f|7f0408107f|3e4141413e|7f09090906|3e4151215e|7f09192946|2649494932|03017f0103|3f4040403f|1f2040201f|3f4038403f|6314081463|0304780403|6159494d43'.split('|').map(h => h.match(/../g).map(x => parseInt(x, 16)));
const LOW = '2054545478|7f48444438|3844444420|384444487f|3854545418|087e090102|18a4a4a47c|7f08040478|00447d4000|4080847d00|7f10284400|00417f4000|7c04180478|7c08040478|3844444438|fc24242418|18242424fc|7c08040408|4854545420|043f444020|3c4040207c|1c2040201c|3c4030403c|4428102844|1ca0a0a07c|4464544c44'.split('|').map(s => s.match(/../g).map(h => parseInt(h, 16)));
export const wide = (str, scale = 1) => (str.length * 6 - 1) * scale;
export function write(c, str, x, y, col, scale = 1, align = 0, edge = null) { // the same hand, in capitals and small letters: how the surfer talks
  const w = wide(str, scale); x = Math.round(x - w * align); y = Math.round(y); const pass = (ox, oy, cl) => { c.fillStyle = cl; for (let i = 0; i < str.length; i++) { const n = str.charCodeAt(i), g = n > 96 && n < 123 ? LOW[n - 97] : D[n - 32]; if (g) for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) if (g[a] >> b & 1) c.fillRect(x + (i * 6 + a) * scale + ox, y + b * scale + oy, scale, scale); } };
  if (edge) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, scale]]) pass(a, b, edge); pass(0, 0, col); return w;
}
export function text(c, str, x, y, col = '#fff', scale = 1, align = 0, shadow = '#04102a') {
  str = String(str).toUpperCase(); const w = (str.length * 6 - 1) * scale; x = Math.round(x - w * align); y = Math.round(y);
  const pass = (ox, oy, cl) => { c.fillStyle = cl; for (let i = 0; i < str.length; i++) { const g = D[str.charCodeAt(i) - 32]; if (g) for (let a = 0; a < 5; a++) for (let b = 0; b < 7; b++) if (g[a] >> b & 1) c.fillRect(x + (i * 6 + a) * scale + ox, y + b * scale + oy, scale, scale); } };
  if (shadow) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, scale]]) pass(a, b, shadow); pass(0, 0, col); return w;
}
