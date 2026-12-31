// Shapes for the glass. Plain maths, no graphics code, so check-gaps.mjs can measure them.
//
// A shape is { label, view: [x, y, z] turn in radians, radius, pieces(open) }.
// radius sets how large it looks: smaller fills more of the frame. Leave it out to have it worked out.
// During the opening the renderer also turns the whole shape by up to half a radian.
// pieces(open) returns the pieces for one moment of the motion: open is 0 at rest and 1 at the start.
// There are two kinds of piece. thick is always half the thickness. tone, 0 to 1, is optional on both
// and slides the color sweep along the piece. On a plate, .75 puts the deep color in the middle.
// Without it, each piece starts at a different point.
//
// band     a strip that follows a line. ring() makes a round one
//   at(u)      center line, u from 0 to 1
//   across(u)  unit direction of the strip's width
//   normal(u)  unit direction of its thickness, square to across
//   width      half the strip's width
//   cup        optional. Bends the strip across its width, as a share of the width.
//   ends       true if the line is open. The ends are rounded off. Otherwise at(0) must equal at(1).
// plate()  a solid sheet with any outline: outline(angle) gives its radius, warp(x, y) places it in space

const TAU = Math.PI * 2;
const { sin, cos } = Math;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => mul(a, 1 / (Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1));
export const turn = ([x, y, z], [rx, ry, rz]) => {
  [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)];
  [x, z] = [x * cos(ry) + z * sin(ry), -x * sin(ry) + z * cos(ry)];
  return [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz), z];
};

// A ring like a wide wedding band, turned and then moved into place.
export function ring({ radius, width, thick, cup = 0, tilt = [0, 0, 0], center = [0, 0, 0] }) {
  const spoke = u => [cos(u * TAU), sin(u * TAU), 0];
  return {
    at: u => add(turn(mul(spoke(u), radius), tilt), center),
    across: () => turn([0, 0, 1], tilt),
    normal: u => turn(spoke(u), tilt),
    width, thick, cup
  };
}

// A solid sheet, turned in its own plane by spin, then lifted, tilted and moved. curl replaces all of that.
// rim is how far the edge color reaches in from the outline. Lower it for small plates.
// detail sets how fine the mesh is, [around, from the middle out and back]. Raise it for ribs.
export function plate({ outline, thick, tone, rim, place = [0, 0, 0], spin = 0, tilt = [0, 0, 0], lift = () => 0, curl, detail }) {
  const warp = curl || ((x, y) => add(turn([x * cos(spin) - y * sin(spin), x * sin(spin) + y * cos(spin), lift(x, y)], tilt), place));
  return { outline, thick, tone, rim, warp, detail };
}

export const SHAPES = {
  discs: {
    label: 'Discs', view: [-.42, .42, .1], radius: 1.32,
    pieces: open => [-1, 0, 1].map(i => {
      const spread = 1 + open * .5;
      const p = ring({ radius: .67, width: .29, thick: .085, center: [i * .4 * spread, i * .2 * spread, i * .5 * spread] });
      return { ...p, across: p.normal, normal: p.across, cup: .3 };
    })
  },
  bloom: {
    label: 'Bloom', view: [-.42, .3, .1], radius: 1.34,
    // Three rings of petals around a small bead, on a round base. Each petal leans out by a steady
    // change of angle from its base to its tip, so its curve is part of a circle.
    // These numbers leave little room between the petals. Run check-gaps.mjs after changing one.
    pieces: open => {
      const mix = (rest, start) => rest + (start - rest) * open;
      const petals = [
        // count, length, half width, distance and height of the base, then pairs at rest and at the start:
        // lean at the base, lean at the tip, tuck under the next petal, cup, size, turn
        [6, 1.26, .345, .12, -.127, [1.205, 1.045], [1.735, -.213], [.106, .305], [.91, 1.85], [1, .867], [0, .59]],
        [6, 1.04, .296, .127, .046, [.882, .906], [1.176, -.316], [.108, .274], [1.48, 2.11], [1, .85], [0, .58]],
        [4, .74, .211, .129, .192, [.509, .6], [.052, -.426], [.145, .257], [2.21, 2.67], [1, .851], [0, .96]]
      ].flatMap(([count, full, broad, start, lift, ...pairs], ring) => {
        const [from, tip, tuck, cup, size, turned] = pairs.map(p => mix(...p)), long = full * size, wide = broad * size, by = tip - from;
        return Array.from({ length: count }, (_, i) => {
          const a = (i + ring * .5) / count * TAU + turned, c = cos(a), s = sin(a);
          return plate({
            thick: .03, rim: .24, tone: .85, detail: [96, 18],
            // an oval with a soft point at the tip
            outline: q => (1 + .1 * Math.max(0, cos(q)) ** 14) / Math.hypot(cos(q) / long * 2, sin(q) / wide),
            curl: (x, y) => {
              const u = x / long + .5, near = Math.min(1, u * 1.5), lean = from + by * u;
              y *= .3 + .7 * near * near * (3 - 2 * near); // narrow at the base
              const side = sin(cup * y) / cup, inward = (1 - cos(cup * y)) / cup + tuck * y;
              const r = start + (cos(from) - cos(lean)) * long / by - inward * cos(lean);
              return [r * c - side * s, r * s + side * c, lift - .3 + (sin(lean) - sin(from)) * long / by + inward * sin(lean)];
            }
          });
        });
      });
      const button = (size, thick, z) => plate({ outline: () => size, thick, rim: .1, tone: .75, detail: [40, 20], place: [0, 0, z], lift: (x, y) => -4 * (x * x + y * y) });
      return [...petals, button(.1, .055, .13), button(mix(.2, .1), .03, mix(-.5, -.48))];
    }
  },
  petals: {
    label: 'Petals', view: [.4, -.62, .1], radius: 1.24,
    pieces: open => [-1, 0, 1].map(i => plate({
      outline: a => .8 + .34 * cos(4 * a), thick: .07,
      place: [0, 0, i * (.36 + open * .22)], spin: i * (.4 + open * .7)
    }))
  },
  orbits: {
    label: 'Orbits', view: [.5, -.35, .2], radius: 1.34,
    // Each band lies on its own sphere, so the bands can turn freely and never touch.
    pieces: open => [
      [1.22, .42, [.35 + open * 1.1, .55, 0]],
      [.84, .36, [1.35, -.5 - open * 1.4, 0]],
      [.5, .24, [.2 - open * 1.6, 1.15, 0]]
    ].map(([radius, width, tilt]) => ring({ radius, width, thick: .055, cup: -width / radius / 2, tilt }))
  },
  spiral: {
    label: 'Spiral', view: [.35, .3, .7], radius: 1.6,
    pieces: open => {
      const turns = 3, tall = 2.3 + open * .7, R = .74 - open * .1;
      const spoke = u => [cos(u * TAU * turns), 0, sin(u * TAU * turns)];
      return [{
        at: u => add(mul(spoke(u), R), [0, (u - .5) * tall, 0]), across: () => [0, 1, 0], normal: spoke,
        width: .24, thick: .07, ends: .022, detail: [360, 36]
      }];
    }
  },
  knot: {
    label: 'Knot', view: [.25, -.3, .1], radius: 1.5,
    pieces: open => {
      const lift = .5 + open * .25;
      const at = u => { const t = u * TAU; return [(sin(t) + 2 * sin(2 * t)) * .44, (cos(t) - 2 * cos(2 * t)) * .44, -sin(3 * t) * lift]; };
      const along = u => unit(add(at(u + .0005), mul(at(u - .0005), -1)));
      const normal = u => { const d = along(u); return unit(add([0, 0, 1], mul(d, -d[2]))); };
      return [{ at, across: u => cross(normal(u), along(u)), normal, width: .27, thick: .075 }];
    }
  },
  sheets: {
    label: 'Sheets', view: [.5, -.66, .3], radius: 1.25,
    pieces: open => [-1, 0, 1].map(i => plate({
      // a square with soft corners
      outline: a => .92 / (Math.abs(cos(a)) ** 7 + Math.abs(sin(a)) ** 7) ** (1 / 7), thick: .055,
      place: [0, 0, i * (.36 + open * .25)], spin: i * (.42 + open * .4),
      lift: (x, y) => .2 * sin(x * 2 + .4) * cos(y * 1.5)
    }))
  },
  arch: {
    label: 'Arch', view: [.35, -.65, .1], radius: 1.18,
    pieces: open => {
      const bend = 1.55 - open * .7;
      return [plate({
        outline: a => 1.25 / (Math.abs(cos(a)) ** 8 + Math.abs(sin(a) * 1.25) ** 8) ** (1 / 8), thick: .05,
        // ribs run along the curve, so they bend with it
        curl: (x, y) => { const R = 1 / bend + .06 * cos(y * TAU * 2.6), a = x * bend; return [sin(a) * R, cos(a) * R - .35 / bend, y]; },
        detail: [240, 104]
      })];
    }
  },
  ribbon: {
    label: 'Ribbon', view: [-.75, .3, .25], radius: 1.55,
    pieces: open => {
      const spoke = u => [cos(u * TAU), sin(u * TAU), 0];
      const twist = u => u * TAU + open * 1.8 + .5;
      const across = u => add(mul(spoke(u), sin(twist(u))), [0, 0, cos(twist(u))]);
      return [{
        at: u => mul(spoke(u), 1.02), across,
        normal: u => add(mul(spoke(u), cos(twist(u))), [0, 0, -sin(twist(u))]),
        width: .5, thick: .07
      }];
    }
  }
};

// Makes the open ends of a strip round.
const taper = (piece, u) => {
  if (!piece.ends) return 1;
  const d = Math.min(u, 1 - u) / piece.ends;
  return d >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d) ** 2));
};
const flat = (piece, u, v) => { const r = piece.outline(u * TAU) * v; return [cos(u * TAU) * r, sin(u * TAU) * r]; };

// A point on the middle surface of a piece. v runs from -1 to 1 across it, or from 0 at the
// middle of a plate to 1 at its outline.
export function middle(piece, u, v) {
  if (piece.outline) return piece.warp(...flat(piece, u, v));
  const w = piece.width * taper(piece, u);
  return add(piece.at(u), add(mul(piece.across(u), w * v), mul(piece.normal(u), (piece.cup || 0) * w * v * v)));
}

// The direction of the thickness at that point.
function facing(piece, u, v) {
  const e = 1e-3;
  if (piece.outline) {
    const [x, y] = flat(piece, u, v), s = piece.warp;
    return unit(cross(sub(s(x + e, y), s(x - e, y)), sub(s(x, y + e), s(x, y - e))));
  }
  return piece.normal(u);
}

// The outline of a cut through a piece, as [v, height, edge]. height is a share of the thickness.
// edge is 1 at the rim, which is where the bright line goes.
function section(piece, u, steps) {
  const out = [], round = x => Math.sign(x) * Math.abs(x) ** .8;
  if (!piece.outline) {
    for (let j = 0; j <= steps; j++) { const q = j / steps * TAU, x = round(cos(q)); out.push([x, round(sin(q)), Math.abs(x)]); }
    return out;
  }
  const r = piece.outline(u * TAU), bevel = Math.min(.5, piece.thick * 1.1 / r), turn = Math.min(12, Math.round(steps / 10) * 2), face = (steps - turn) / 2;
  const edge = v => Math.max(0, 1 - (1 - v) * r / (piece.rim || .36));
  for (let j = 0; j < face; j++) { const v = j / face * (1 - bevel); out.push([v, 1, edge(v)]); }
  for (let j = 0; j <= turn; j++) { const q = (.5 - j / turn) * Math.PI, v = 1 - bevel * (1 - cos(q)); out.push([v, round(sin(q)), edge(v)]); }
  for (let j = face - 1; j >= 0; j--) { const v = j / face * (1 - bevel); out.push([v, -1, edge(v)]); }
  return out;
}

// Triangles for every piece of a shape: position 3, normal 3, around 2, band 1.
// detail below 1 makes a lighter mesh, for while the glass moves.
export function buildMesh(shape, open, detail = 1) {
  const pieces = shape.pieces(open), even = n => Math.max(8, Math.round(n * detail / 2) * 2);
  const sizes = pieces.map(p => (p.detail || (p.outline ? [160, 60] : [200, 40])).map(even));
  const data = new Float32Array(sizes.reduce((n, [a, b]) => n + (a + 1) * (b + 1), 0) * 9);
  const index = new Uint32Array(sizes.reduce((n, [a, b]) => n + a * b, 0) * 6);
  let first = 0, corner = 0;
  pieces.forEach((p, band) => {
    // Where the color sweep starts. One full turn is 4.83 in the shader's units.
    const tone = p.tone === undefined ? band : (p.tone % 1 + 1) % 1 * 4.83;
    const [long, round] = sizes[band], line = round + 1, out = new Float32Array((long + 1) * line * 3);
    const cut = p.outline ? null : section(p, 0, round);
    for (let i = 0; i <= long; i++) {
      const u = i / long, t = p.thick * taper(p, u);
      let n = p.normal && facing(p, u, 0);
      const middleOfStrip = p.normal && middle(p, u, 0), points = cut || section(p, u, round);
      for (let j = 0; j <= round; j++) {
        const [v, height, edge] = points[j], k = i * line + j, o = (first + k) * 9;
        if (!p.normal && !(p.outline && height === -1)) n = facing(p, u, v); // both faces of a plate share it
        else if (p.outline) { const twin = out.subarray((i * line + round - j) * 3); n = unit([twin[0], twin[1], twin[2]]); }
        const m = middle(p, u, v);
        for (let a = 0; a < 3; a++) {
          data[o + a] = m[a] + n[a] * t * height;
          // which way is out of the glass here, to settle the direction of the normal
          out[k * 3 + a] = p.normal ? data[o + a] - middleOfStrip[a] : n[a] * t * height;
        }
        // The color sweep runs along a strip. On a plate it runs across, or it would pinch in the middle.
        data[o + 6] = p.outline ? .5 + flat(p, u, v)[0] * .4 : u;
        data[o + 7] = edge; data[o + 8] = tone;
      }
    }
    const wrap = k => p.ends ? Math.max(0, Math.min(long, k)) : k < 0 ? long - 1 : k > long ? 1 : k;
    for (let i = 0; i <= long; i++) for (let j = 0; j <= round; j++) {
      const k = i * line + j, o = (first + k) * 9;
      let x = out[k * 3], y = out[k * 3 + 1], z = out[k * 3 + 2];
      if (p.ends && (i === 0 || i === long)) [x, y, z] = i ? sub(p.at(1), p.at(.998)) : sub(p.at(0), p.at(.002));
      else if (!(p.outline && (j < 2 || j > round - 2))) {
        const a = (first + wrap(i + 1) * line + j) * 9, b = (first + wrap(i - 1) * line + j) * 9;
        const c = (first + i * line + (j < round ? j + 1 : 1)) * 9, d = (first + i * line + (j ? j - 1 : round - 1)) * 9;
        const e = data[a] - data[b], f = data[a + 1] - data[b + 1], g = data[a + 2] - data[b + 2];
        const l = data[c] - data[d], m = data[c + 1] - data[d + 1], q = data[c + 2] - data[d + 2];
        const nx = f * q - g * m, ny = g * l - e * q, nz = e * m - f * l, side = nx * x + ny * y + nz * z < 0 ? -1 : 1;
        x = nx * side; y = ny * side; z = nz * side;
      }
      const size = Math.sqrt(x * x + y * y + z * z) || 1;
      data[o + 3] = x / size; data[o + 4] = y / size; data[o + 5] = z / size;
      if (i < long && j < round) {
        const s = first + k, m = s + line;
        index[corner++] = s; index[corner++] = m; index[corner++] = s + 1;
        index[corner++] = s + 1; index[corner++] = m; index[corner++] = m + 1;
      }
    }
    first += (long + 1) * line;
  });
  return { data, index };
}

// A size that keeps a shape in the frame from the start of its motion to the end.
export function reach(shape) {
  let far = 0;
  for (const open of [0, .5, 1]) {
    const { data } = buildMesh(shape, open, .3);
    for (let i = 0; i < data.length; i += 9) far = Math.max(far, Math.hypot(data[i], data[i + 1], data[i + 2]) * (open ? .75 : 1));
  }
  return far;
}
