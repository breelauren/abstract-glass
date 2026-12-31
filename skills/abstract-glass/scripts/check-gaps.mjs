#!/usr/bin/env node
// Checks that no two parts of a shape cut through each other, at rest or while moving.
// A cut shows up as a notch in the outline. "near" means less than .05 of room: it works, but looks tight. Run: node check-gaps.mjs [file-with-shapes.js]
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { SHAPES, middle } from './shapes.js';

const file = process.argv[2];
const shapes = file ? (m => m.SHAPES || Object.values(m).find(v => v && Object.values(v)[0]?.pieces))(await import(pathToFileURL(resolve(file)))) : SHAPES;
if (!shapes) { console.error('No shapes found. Export an object of shapes from that file.'); process.exit(1); }
const U = 150, V = 7, MOMENTS = [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1];
let bad = false;

for (const [name, shape] of Object.entries(shapes)) {
  let worst = { room: Infinity };
  for (const open of MOMENTS) {
    const pieces = shape.pieces(open);
    const clouds = pieces.map(p => Array.from({ length: U * V }, (_, i) => {
      const u = Math.floor(i / V) / U;
      const step = i % V / (V - 1);
      return [...middle(p, u, p.outline ? step : step * 2 - 1), u, i % V, p.outline ? p.outline(u * Math.PI * 2) * step : 0];
    }));
    // length of the loop at each step across the piece
    const loops = clouds.map(c => Array.from({ length: V }, (_, v) => {
      let sum = 0;
      for (let k = 0; k < U; k++) { const p = c[k * V + v], q = c[(k + 1) % U * V + v]; sum += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
      return sum;
    }));
    pieces.forEach((a, i) => pieces.forEach((b, j) => {
      if (j < i) return;
      for (const p of clouds[i]) for (const q of clouds[j]) {
        const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], room = Math.sqrt(x * x + y * y + z * z) - a.thick - b.thick;
        if (room >= worst.room) continue;
        // On one piece, only compare parts that are far apart along it.
        if (i === j) {
          const straight = Math.abs(p[3] - q[3]), d = a.ends ? straight : Math.min(straight, 1 - straight);
          if (a.outline) {
            // a plate can only touch itself where it folds over
            const turn = d * Math.PI * 2, apart = Math.sqrt(p[5] ** 2 + q[5] ** 2 - 2 * p[5] * q[5] * Math.cos(turn));
            if (apart < Math.max(.5, a.thick * 8)) continue;
          } else
          if (d * (a.ends ? 3 : 1) < .14 || d * Math.min(loops[i][p[4]], loops[i][q[4]]) < a.thick * 6) continue;
        }
        worst = { room, open, i, j, u: p[3], w: q[3] };
      }
    }));
  }
  const ok = worst.room > 0; bad ||= !ok;
  const word = !ok ? 'CUTS' : worst.room < .05 ? 'near' : 'ok  ';
  console.log(`${word} ${name.padEnd(10)} least room ${worst.room.toFixed(3)} between pieces ${worst.i} (u ${worst.u.toFixed(2)}) and ${worst.j} (u ${worst.w.toFixed(2)}) at open ${worst.open}`);
}
process.exit(bad ? 1 : 0);
