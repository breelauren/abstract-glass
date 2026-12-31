# Craft notes

## Make a new shape

A shape is a set of pieces. A piece is a band that follows a line, or a flat or curved plate. Pass your own in without editing the library:

```js
// my-shapes.js, next to shapes.js
const TAU = Math.PI * 2;

export const SHAPES = {
  halo: {
    label: 'Halo', view: [0.6, 0.3, 0],                // the turn it rests at, in radians
    pieces: open => [0, 1].map(i => ({                 // open: 1 at the start of the motion, 0 at rest
      at: u => [Math.cos(u * TAU), Math.sin(u * TAU), (i - 0.5) * (0.5 + open * 0.5)],
      across: u => [Math.cos(u * TAU), Math.sin(u * TAU), 0],   // direction of the width
      normal: () => [0, 0, 1],                                  // direction of the thickness
      width: 0.25, thick: 0.07                                  // both are halves
    }))
  }
};
```

```js
import { SHAPES } from './my-shapes.js';
createGlass(canvas, { shapes: SHAPES, settings: { shape: 'halo' } });
```

Check it from the `scripts` folder: `node check-gaps.mjs my-shapes.js`. Aim for .05 of room or more. The `u` values in its answer say where along each piece the tight spot is.

- A band must close: `at(0)` equals `at(1)`, and so must its directions. For an open line, set `ends: 0.02` and the ends are rounded off. `spiral` does this.
- The renderer looks through 6 surfaces, and each piece counts as two, so where more than three pieces overlap the furthest ones are lost. How many pieces there are in all matters less: `bloom` has 18. Past 8 pieces, set `tone` on each, or the later ones all share one color sweep.
- The shape is built again for every frame of the motion. Keep it under about 30,000 points in all: with many pieces, lower each one's `detail`.
- For a plate, use `plate()` from `shapes.js`. `outline(angle)` gives its radius, so `() => 1` is a disc and `a => .8 + .34 * Math.cos(4 * a)` is a four-leaf clover. `place`, `spin` and `tilt` position it, `lift(x, y)` makes it wavy, and `curl(x, y)` bends it anywhere in space. See `bloom`, `sheets` and `arch`. Three discs that slide together:

  ```js
  pieces: open => [-1, 0, 1].map(i => plate({
    outline: () => .8, thick: .07, place: [i * (.2 + open * .8), 0, i * .4]
  }))
  ```

- **Choose where the color goes.** Each piece sweeps from clear to milky to deep. `tone` (0 to 1) slides that sweep. On a plate, `tone: .75` puts the deep color in the middle and `tone: .25` makes the middle milky. The sweep runs along the plate's own x, so `spin` turns it.
- On small plates, lower `rim` (.36 by default) so the edge color stays a thin line. `bloom` uses .24.
- A plate facing up catches a lot of frost and hides what is behind it. A positive first number in `view` tips it down and clears it. A negative one makes it milkier.
- Flat pieces look best offset like a Venn diagram, so the shared middle shows. Stacked straight on top of each other they read as one solid lump.
- Turn `view` until the pieces cover each other. This does more for the glass look than any dial, so do it first. Try the mirrored turn too (flip the sign of the second number): one side is usually much clearer.
- `radius` sets how large the shape looks. Leave it out and it is worked out for you, with room for the start of the motion. If the pieces travel far, they look small at rest. Set a smaller `radius`, give the canvas more room, and check `moment: 1` for anything cut off. If the shape sits off center after you turn it, add the same small shift to every piece's position.
- **Sharp corners need rounding.** A band's directions must change smoothly, so the dip and tip of a heart need a curve. A short Fourier series works, and so does an outline with its corners rounded by at least twice `thick`. Smaller copies have tighter corners, so check the smallest one. A heart that works:

  ```js
  const heart = u => { const t = u * TAU; return [
    .94 * Math.sin(t) - .16 * Math.sin(3 * t),
    .84 * Math.cos(t) - .34 * Math.cos(2 * t) - .1 * Math.cos(3 * t) - .01 * Math.cos(4 * t)
  ]; };
  ```

- **A band along an outline can face two ways.** With its width along the depth it looks like a cookie cutter, and you see through its walls. With its width in the plane it lies flat like a cut-out frame. The first shows more glass.
- **Nested shapes get tight at dips.** Shrinking an outline around its center brings the copies together wherever it turns inward. Shrink it, then move the inner copy away from the dip until the room is even all round, or slim the bands.
- Good glass shapes overlap when seen from the front, with clear space between them in depth.
- A half thickness of .055 to .085 suits a shape about 1.3 in radius. Thinner bands lose their edge line.

### Notches

A notch or sudden break in an outline usually means two pieces cut through each other. Confirm with `check-gaps.mjs`, or set `bend` to 0: if the notch stays, it is the shape. Fix it by spacing or slimming the pieces, not by hiding it with blur.

If the check says `ok` and the notch stays, look at the line itself: a slight inward bend shows up as a bump.

An edge that shows through a hole in front of it can look like a notch too. Make the hole larger, or move the piece behind, until the eye can follow the line.

## Put it on a site

Three files go on the site: `glass.js`, `settings.js` and `shapes.js`, plus your own shapes file if you made one. The page has to come from a server, because browsers don't load modules from a double-clicked file. Make a still picture first (see below). It shows on phones, with reduced motion, without WebGL, and if anything fails.

```html
<div class="glass"><img src="glass-still.webp" alt=""><canvas aria-hidden="true"></canvas></div>
<style>
  .glass { position: relative; aspect-ratio: 1 }
  .glass > * { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain }
  .glass canvas { pointer-events: none }
  .glass canvas, .glass.live img { visibility: hidden }
  .glass.live canvas { visibility: visible }
</style>
<script type="module">
  const settings = { /* the pasted JSON */ };
  const box = document.querySelector('.glass'), canvas = box.querySelector('canvas');
  // use the width where your layout becomes one column
  if (matchMedia('(min-width: 700px) and (prefers-reduced-motion: no-preference)').matches) {
    new IntersectionObserver(async ([seen], watch) => {
      if (!seen.isIntersecting) return;
      watch.disconnect();
      box.classList.add('live');                    // hide the still first, or it jumps from finished to apart
      try {
        const { createGlass } = await import('./glass.js');
        if (!createGlass(canvas, { settings })) box.classList.remove('live');
      } catch { box.classList.remove('live'); }
    }, { rootMargin: '300px' }).observe(box);
  }
</script>
```

For your own shape, import it too and pass `shapes`.

**In a hero,** the glass is in view at once, so skip the observer. Add the `live` class from a plain inline script straight after the `.glass` box, not from the module, or the still can flash first. Set the glass beside the text at about half the page width. The canvas is solid, so if it reaches past its column it covers what is there: give the text `position: relative; z-index: 1`.

In React, do the same inside an effect with the canvas in a ref, and return `() => glass?.destroy()`. Give the canvas a new `key` if it has to be created again.

- The canvas is solid, not see-through. Set `ground` to the exact page color. For a site with two themes, call `glass.set({ colors: { ...colors, ground } })` when the theme changes. It can't sit over a photo or a gradient.
- Leave room around the glass so moving pieces are never cut off. `zoom` (default 1) and `offset` (`[x, y]`, in shares of half the canvas) place it.

## Make a still picture

`createStill()` draws at an exact pixel size, with smooth edges:

```js
import { createStill } from './glass.js';
const blob = await createStill({ settings, width: 1600, height: 1200 });   // webp by default
```

It takes the same options as `createGlass`, including `shapes` and `moment`. On `still.html`, give `shapes` as a file name, such as `"./my-shapes.js"`. `scripts/still.html` is a ready page for it: serve the `scripts` folder and open it. To script it, load `still.html#` followed by the JSON (URL-encoded), wait until `window.still` is set, and save that data URL.

## A preview people can turn

```js
const glass = createGlass(canvas, { settings });
box.addEventListener('pointermove', e => {
  const r = box.getBoundingClientRect();
  glass?.tilt(((e.clientY - r.top) / r.height - .5) * .4, ((e.clientX - r.left) / r.width - .5) * .5);
});
box.addEventListener('pointerleave', () => glass?.tilt(0, 0));
```

Listen on the box around the canvas, because the canvas itself ignores the pointer.

## Motion

- The opening takes 1.5 seconds, eases in and out, and plays once.
- Leaning uses a spring: stiffness 60, damping 13. Keep hover leans under about .25 radians.
- Move the main piece most and its neighbors much less.
- The picture is drawn smaller while moving and sharp again for the last frame.

## Match existing artwork

1. Mark points along each outline in the picture.
2. Fit a closed curve. A short Fourier series is enough. Use it as `at(u)`.
3. The fit can't tell front from back. Try both depth directions and keep the one that matches.
4. Pick body, frost and edge colors from the picture's darkest, milkiest and brightest parts.
5. Compare side by side with the original and report differences honestly.

## How it works

Pieces weave through each other, so they can't be sorted. The scene is drawn six times, and each pass keeps only what lies behind the pass before. The layers are then shaded from back to front. Each one bends, blurs and tints the picture behind it, and grain goes on last.
