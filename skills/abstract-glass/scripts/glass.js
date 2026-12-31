// See-through glass for the web. Plain WebGL2, no libraries.
//
//   import { createGlass } from './glass.js';
//   const glass = createGlass(canvas, { settings });
//   glass.set(newSettings);  glass.play();  glass.tilt(x, y);  glass.destroy();
//
// Options, all optional:
//   settings   the look, see settings.js
//   shapes     your own shapes, see shapes.js
//   autoplay   false starts at rest, without the opening motion
//   moment     0 to 1. Draws one frame of the opening, where 1 is the start and 0 is at rest
//   still      true never animates. Follows the reduced motion setting by default
//   zoom       size in the frame, 1 by default
//   offset     [x, y] moves the glass, in shares of half the canvas
//   maxSize    longest side it is drawn at before it is reduced, in pixels
//   size       [width, height] fixes the size in pixels instead of following CSS
//   onRest     called each time the glass comes to rest, so more than once
//   keepPicture  true lets you read the canvas afterwards
//
// For a picture file use createStill(), at the end.
//
// Returns null when the browser can't draw it. Show a still picture in that case.
// Nothing is drawn while the glass is at rest.

import { SHAPES, buildMesh, reach } from './shapes.js';
import { readSettings, guard, toUniforms, luminance } from './settings.js';

const LAYERS = 6, CAMERA = 6.3, LENS = 3.2;

const FULL = `#version 300 es
out vec2 uv0;
void main(){ uv0 = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv0 * 2. - 1., 0., 1.); }`;

const PEEL_V = `#version 300 es
layout(location=0) in vec3 position; layout(location=1) in vec3 normal;
layout(location=2) in vec2 around; layout(location=3) in float band;
uniform mat3 spin; uniform vec2 lens; uniform vec2 shift; uniform float camera;
out vec3 vN; out float vZ; out vec2 vA; flat out float vB;
void main(){
  vec3 p = spin * position;
  vN = spin * normal; vZ = p.z; vA = around; vB = band;
  float w = camera - p.z, near = camera - 3., far = camera + 3.;
  gl_Position = vec4(p.xy * lens + shift * w, (w * (far + near) - 2. * far * near) / (far - near), w);
}`;

// Draws the nearest surface that lies behind the previous layer.
const PEEL_F = `#version 300 es
precision highp float;
uniform highp sampler2D before; uniform bool first;
in vec3 vN; in float vZ; in vec2 vA; flat in float vB;
layout(location=0) out vec4 surface; layout(location=1) out vec4 place;
void main(){
  if(!first && gl_FragCoord.z <= texelFetch(before, ivec2(gl_FragCoord.xy), 0).r + 2e-6) discard;
  vec3 n = normalize(vN);
  surface = vec4(n.xy, n.z > 0. ? 1. : -1., vZ);
  place = vec4(vA.x, abs(vA.y), vB / 8., 1.);
}`;

// One layer of glass over the picture so far, drawn from the back to the front.
const GLASS_F = `#version 300 es
precision highp float;
uniform sampler2D layer, place, next, behind;
uniform vec3 body, milk, edgeTint;
uniform float light, aspect, frost, depth, bendBy, rainbow, shine;
in vec2 uv0; out vec4 result;
float box(vec3 r, vec3 d, float s, float w){ return smoothstep(s, s + w, dot(r, normalize(d))); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 through(vec2 bend, float blur){
  vec3 c = vec3(0.); float spin = hash(gl_FragCoord.xy) * 6.283;
  for(int i = 0; i < 8; i++){
    float a = spin + float(i) * 2.4, q = sqrt((float(i) + .5) / 8.) * blur;
    vec2 o = vec2(cos(a) / aspect, sin(a)) * q;
    c.r += texture(behind, uv0 + bend * .86 + o).r;
    c.g += texture(behind, uv0 + bend + o).g;
    c.b += texture(behind, uv0 + bend * 1.16 + o).b;
  }
  return c / 8.;
}
// How much of each color the glass soaks up. The strongest channel passes through. On a light
// page a dark body also soaks up some of that, or olive would glow like lime.
vec3 soakOf(vec3 tint){ return 1. - tint / max(mix(max(tint.r, max(tint.g, tint.b)), 1., light * .7), .001); }
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 g = texelFetch(layer, px, 0);
  if(g.z == 0.){ result = texelFetch(behind, px, 0); return; }
  bool front = g.z > 0.;
  vec3 n = vec3(g.xy, sqrt(max(0., 1. - dot(g.xy, g.xy))));
  if(!front) n.xy = -n.xy;
  vec4 at = texelFetch(place, px, 0), h = texelFetch(next, px, 0);
  float along = at.x + (hash(gl_FragCoord.xy) - .5) / 255., edge = at.y, band = floor(at.z * 8. + .5);
  float thick = front && h.z < 0. ? clamp(g.w - h.w, 0., .6) : .08;
  vec3 r = reflect(vec3(0., 0., -1.), n);
  float ndv = n.z, rim = pow(1. - ndv, 3.);
  // One slow sweep along each piece: clear, milky, then deep color.
  float s = n.x * .5 - n.y * .35 + sin(along * 6.283 + band * 1.3) * .5 + .08;
  float deep = smoothstep(.0, .62, s), pale = smoothstep(.1, -.55, s);
  float veil = smoothstep(-.2, .9, n.y * .75 - n.x * .3 + sin(along * 12.566 + band * 2.1) * .42 + .06);
  vec3 bend = n * (front ? -.055 : .03) * bendBy;
  float clear = texelFetch(behind, px, 0).a, haze = (1. - clear) * .7;
  vec3 c = through(vec2(bend.x / aspect, bend.y) * (.6 + thick * 3.), front ? .002 + .012 * veil * frost : .002);
  vec3 soak = mix(.9 + soakOf(milk) * 2., .5 + soakOf(body) * 6.5, deep);
  c *= exp(-soak * mix(1., .5, light) * thick * 1.7 * depth);
  if(front){
    vec3 glow = mix(mix(milk, body, .35) * .8, body, deep);
    // milk is lit from above, so it never sits as one flat grey
    glow = mix(glow, mix(milk, body, .22) * mix(.62 + .5 * smoothstep(-.6, .8, n.y - n.x * .35), 1., light), pale);
    haze = max(haze, (.3 + .7 * veil) * min(frost, 1.));
    // Never fully covers: what is behind must stay visible, or it stops being glass.
    c = mix(c, glow, min((veil * mix(.5, .7, deep) + .03) * frost * mix(1., .72, light), .86));
    vec3 turn = mix(mix(body, edgeTint, .25), edgeTint, smoothstep(-.2, .75, n.y + n.x * .3));
    c = mix(c, turn, smoothstep(.80, .93, edge) * .58);
    c += mix(edgeTint, vec3(1.), .4) * exp(-pow((edge - .84) / .022, 2.)) * (.12 + .5 * smoothstep(-.3, .9, n.y - n.x * .4)) * mix(1., .5, light) * shine;
    c += vec3(1., .985, .96) * (box(r, vec3(-.5, .75, .5), .93, .1) * .3 + box(r, vec3(.8, .3, .5), .985, .012) * .5) * mix(1., .6, light) * shine;
  } else {
    c = mix(c, mix(body * .85, milk * .7, pale), smoothstep(.82, .95, edge) * .4);
    c += edgeTint * .7 * box(r, vec3(.5, .6, .5), .9, .1) * .14 * shine;
  }
  vec3 film = .5 + .5 * cos(6.283 * (vec3(.0, .33, .62) + ndv * 2.2 + along * 2.));
  c += (film - .35) * rim * (1. - deep * .7) * .28 * rainbow;
  c = mix(c, mix(body, edgeTint, .35), rim * .35);
  result = vec4(max(c, 0.), 1. - haze); // alpha says how clear this spot is, for the grain
}`;

const SHOW_F = `#version 300 es
precision highp float;
uniform sampler2D picture; uniform vec2 step4; uniform float noise, speck, light;
in vec2 uv0; out vec4 result;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec4 c = (texture(picture, uv0 + step4) + texture(picture, uv0 - step4)
    + texture(picture, uv0 + vec2(step4.x, -step4.y)) + texture(picture, uv0 + vec2(-step4.x, step4.y))) / 4.;
  vec2 q = gl_FragCoord.xy / speck, p = floor(q);
  float fine = hash(p) + hash(p + 57.3) - 1.;
  // larger grain is rounded off, so it reads as film and not as square pixels
  vec2 f = smoothstep(0., 1., q - p), e = vec2(1., 0.);
  float soft = mix(mix(hash(p), hash(p + e), f.x), mix(hash(p + e.yx), hash(p + 1.), f.x), f.y) * 2. - 1.;
  float grain = mix(fine, soft, smoothstep(1.3, 2., speck));
  c.rgb += grain * noise * (1. - c.a) * (.45 + smoothstep(.0, .5, max(c.r, max(c.g, c.b)))) * mix(1., .8, light);
  result = vec4(c.rgb, 1.);
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
  const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
  return { p, at };
}

const spinMatrix = ([x, y, z]) => {
  const { sin: s, cos: c } = Math, [sx, cx, sy, cy, sz, cz] = [s(x), c(x), s(y), c(y), s(z), c(z)];
  // turns about x, then y, then z, in column order
  return [cz * cy, sz * cy, -sy, cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx, cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx];
};

export function createGlass(canvas, options = {}) {
  const shapes = { ...SHAPES, ...options.shapes };
  const still = options.still ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maxSize = options.maxSize ?? (matchMedia('(pointer: coarse)').matches ? 1100 : 1700);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.keepPicture });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;

  let settings = readSettings(options.settings), look, dials, light;
  let programs, vao, buffers, count = 0, meshKey = '', targets = null, frame = 0, dead = false;
  let open = still ? 0 : 1, playFrom = null, slow = 0, last = 0, touched = -1e4, missing;
  const pose = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  const offset = options.offset || [0, 0]; // moves the glass, in shares of half the canvas

  function start() {
    gl.getExtension('EXT_color_buffer_float'); // has to be asked for again if the graphics card resets
    programs = { peel: program(gl, PEEL_V, PEEL_F), glass: program(gl, FULL, GLASS_F), show: program(gl, FULL, SHOW_F) };
    vao = gl.createVertexArray(); buffers = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    [[3, 0], [3, 12], [2, 24], [1, 32]].forEach(([size, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 36, from); });
    meshKey = ''; targets = null;
  }

  function texture(w, h, inside, format, type, filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, inside, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }

  function freeTargets() {
    if (!targets) return;
    targets.textures.forEach(t => gl.deleteTexture(t)); targets.frames.forEach(f => gl.deleteFramebuffer(f));
    targets = null;
  }

  function makeTargets(w, h) {
    if (targets?.w === w && targets.h === h) return;
    freeTargets();
    const textures = [], frames = [], keep = t => (textures.push(t), t);
    const attach = list => {
      const f = gl.createFramebuffer(); frames.push(f);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      list.forEach(([point, t]) => gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, t, 0));
      return f;
    };
    const depths = [0, 1].map(() => keep(texture(w, h, gl.DEPTH_COMPONENT32F, 0, 0, gl.NEAREST)));
    const layers = Array.from({ length: LAYERS }, (_, i) => {
      const surface = keep(texture(w, h, gl.RGBA16F, 0, 0, gl.NEAREST)), place = keep(texture(w, h, gl.RGBA8, 0, 0, gl.NEAREST));
      const f = attach([[gl.COLOR_ATTACHMENT0, surface], [gl.COLOR_ATTACHMENT1, place], [gl.DEPTH_ATTACHMENT, depths[i % 2]]]);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return { surface, place, f };
    });
    const sheets = [0, 1].map(() => { const t = keep(texture(w, h, gl.RGBA16F, 0, 0, gl.LINEAR)); return { t, f: attach([[gl.COLOR_ATTACHMENT0, t]]) }; });
    const empty = keep(texture(1, 1, gl.RGBA8, 0, 0, gl.NEAREST));
    targets = { w, h, textures, frames, depths, layers, sheets, empty };
  }

  const bind = (at, list) => Object.entries(list).forEach(([name, t], i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at[name], i);
  });

  function shapeNow() {
    if (shapes[settings.shape]) return shapes[settings.shape];
    if (missing !== settings.shape) console.warn(`Glass: there is no shape called "${missing = settings.shape}", so discs is shown.`);
    return shapes.discs;
  }

  function draw(full) {
    const dpr = options.size ? 2 : Math.min(devicePixelRatio || 1, 2);
    const [W, H] = options.size || [canvas.clientWidth, canvas.clientHeight].map(n => Math.max(1, Math.round(n * dpr)));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // Drawn larger than shown, then reduced, for smooth edges. Lighter while moving.
    let scale = Math.min(dpr > 1.4 ? 2 : 3, (full ? maxSize : maxSize * .72) / Math.max(W, H));
    if (!full && slow > 6) scale *= .6;
    const w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
    makeTargets(w, h);

    const shape = shapeNow(), fine = playFrom === null ? 1 : .5, key = settings.shape + open + fine;
    gl.bindVertexArray(vao);
    if (key !== meshKey) {
      const mesh = buildMesh(shape, open, fine);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.DYNAMIC_DRAW);
      count = mesh.index.length; meshKey = key;
    }

    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
    let { p, at } = programs.peel;
    gl.useProgram(p);
    const fit = LENS * (options.zoom || 1) * 1.6 / (shape.radius ||= reach(shape)) * Math.min(1, W / H);
    gl.uniform2f(at.lens, fit * H / W, fit); gl.uniform2f(at.shift, ...offset); gl.uniform1f(at.camera, CAMERA);
    gl.uniformMatrix3fv(at.spin, false, spinMatrix([shape.view[0] + pose.x, shape.view[1] + pose.y + open * .5, shape.view[2]]));
    targets.layers.forEach((layer, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.f);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
      bind(at, { before: i ? targets.depths[(i + 1) % 2] : targets.empty });
      gl.uniform1i(at.first, i ? 0 : 1);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    });

    gl.disable(gl.DEPTH_TEST);
    let [from, to] = targets.sheets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, from.f); gl.clearBufferfv(gl.COLOR, 0, [...look.ground, 1]);
    ({ p, at } = programs.glass);
    gl.useProgram(p);
    gl.uniform3fv(at.body, look.body); gl.uniform3fv(at.milk, look.frost); gl.uniform3fv(at.edgeTint, look.edge);
    for (const [k, v] of Object.entries({ light, aspect: w / h, frost: dials.frost, depth: dials.depth, bendBy: dials.bend, rainbow: dials.rainbow, shine: dials.shine })) gl.uniform1f(at[k], v);
    for (let i = LAYERS - 1; i >= 0; i--) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
      bind(at, { layer: targets.layers[i].surface, place: targets.layers[i].place, next: targets.layers[i + 1]?.surface || targets.empty, behind: from.t });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [from, to] = [to, from];
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    ({ p, at } = programs.show);
    gl.useProgram(p); bind(at, { picture: from.t });
    gl.uniform2f(at.step4, .25 / W, .25 / H); gl.uniform1f(at.noise, dials.noise); gl.uniform1f(at.light, light);
    gl.uniform1f(at.speck, Math.max(1, dpr * .6) * dials.grain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    frame = 0;
    if (dead || gl.isContextLost()) return;
    const gap = last ? now - last : 16, dt = Math.min(gap, 32) / 1000;
    let moving = false;
    if (playFrom !== null) {
      if (!playFrom) playFrom = now;
      const t = Math.min(1, (now - playFrom) / 1500);
      open = 1 - (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
      if (t === 1) { open = 0; playFrom = null; } else moving = true;
    }
    for (const [k, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) {
      for (let i = 0; i < 2; i++) { pose[v] += ((pose[t] - pose[k]) * 60 - pose[v] * 13) * dt / 2; pose[k] += pose[v] * dt / 2; }
      if (Math.abs(pose[t] - pose[k]) + Math.abs(pose[v]) < 6e-4) { pose[k] = pose[t]; pose[v] = 0; } else moving = true;
    }
    if (now - touched < 140) moving = true; // a dial is being turned
    if (moving) slow = Math.max(0, Math.min(20, slow + (gap > 24 ? 1 : -.25)));
    draw(!moving);
    last = moving ? now : 0;
    if (moving) ask(); else options.onRest?.();
  }
  const ask = () => { if (!frame && !dead) frame = requestAnimationFrame(tick); };

  function apply() {
    look = guard(settings); dials = toUniforms(settings);
    const l = luminance(settings.colors.ground);
    light = Math.min(1, Math.max(0, (l - .15) / .35));
  }

  const lost = e => { e.preventDefault(); cancelAnimationFrame(frame); frame = 0; };
  const restored = () => { start(); ask(); };
  try { apply(); start(); } catch (e) { console.warn('Glass could not start:', e); return null; }
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  const watch = new ResizeObserver(ask); watch.observe(canvas);

  const glass = {
    // Change any settings. A new shape plays its opening once.
    set(next) {
      const before = settings.shape;
      settings = readSettings(next, settings); apply(); touched = performance.now();
      if (settings.shape !== before) glass.play(); else ask();
      return look.notes;
    },
    play() { if (still) { open = 0; } else { open = 1; playFrom = 0; } ask(); },
    // Lean the glass. x and y in radians; the glass eases there and then rests.
    tilt(x, y) { pose.tx = x; pose.ty = y; if (still) { pose.x = x; pose.y = y; } ask(); },
    get settings() { return settings; },
    get notes() { return look.notes; },
    destroy() {
      dead = true; cancelAnimationFrame(frame); watch.disconnect();
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored);
      freeTargets(); buffers.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(vao);
      Object.values(programs).forEach(({ p }) => gl.deleteProgram(p));
    }
  };
  if (options.moment !== undefined) { open = options.moment; ask(); } // one frame of the motion, for checking it
  else if (options.autoplay === false) { open = 0; ask(); }
  else glass.play();
  return glass;
}

// Draws a picture at an exact size and returns it as a Blob, or null if the browser can't draw it.
//   const blob = await createStill({ settings, width: 1600, height: 1200 });
export async function createStill({ width = 1600, height = 1200, type = 'image/webp', quality = .92, ...options } = {}) {
  const canvas = document.createElement('canvas');
  let glass;
  try {
    return await new Promise(done => {
      glass = createGlass(canvas, {
        autoplay: false, still: true, maxSize: Math.min(4096, Math.max(width, height) * 2), ...options,
        size: [width, height], keepPicture: true, onRest: () => canvas.toBlob(done, type, quality)
      });
      if (!glass) done(null);
    });
  } finally { glass?.destroy(); }
}
