---
name: abstract-glass
description: Use when making or tuning abstract 3D glass for the web, such as a hero visual, a section accent or a still image. Draws see-through glass that bends and tints what is behind it, in the person's own colors, with dials for noise, frost, color depth, bend, rainbow and shine. Also use when someone pastes abstract-glass settings.
---

# Abstract glass

Real see-through glass, drawn live in the browser with plain WebGL 2. No libraries. It moves once with purpose, then rests.

Everything needed is in `scripts/`. Copy `glass.js`, `settings.js` and `shapes.js` into the project and use them. Don't rewrite the shaders from memory.

| File | What it is |
|---|---|
| `scripts/glass.js` | The renderer. `createGlass(canvas, { settings })` |
| `scripts/settings.js` | Dials, colors, presets and the limits that keep it looking like glass |
| `scripts/shapes.js` | Nine shapes, and the format for new ones |
| `scripts/check-gaps.mjs` | Checks that no two pieces cut through each other |
| `scripts/still.html` | Makes a picture file at an exact size |
| `references/craft.md` | New shapes, putting it on a site, matching existing artwork, fixing problems |

## Start

1. **Settings pasted?** Use them exactly as given. Don't adjust them to taste, even where they differ from the advice below. Mention it instead. Once the person asks for a change, change what they asked about and keep the rest.
2. **No settings?** Ask for, or find in the project, a body color and a background color. Take the dials from a preset in `settings.js` whose background is as light or dark as theirs, and put their brand color in `body`. Make `frost` a pale tint of the brand color and `edge` a lighter one. Never pick a palette silently: say which you chose and why.
3. **Ask what the motion means.** Tie it to the content, such as pieces coming together where the text says so. If it means nothing, use a still picture.
4. Show a preview the person can turn before adding it to their site. `craft.md` has the code.

If nobody can answer, choose, and say what you chose.

## Settings

```json
{
  "version": 1,
  "shape": "discs",
  "colors": { "body": "#4f7a80", "frost": "#b9c6c6", "edge": "#e6ebea", "ground": "#0f1212" },
  "dials": { "noise": 30, "grain": 0, "frost": 50, "depth": 45, "bend": 40, "rainbow": 30, "shine": 45 }
}
```

Dials run from 0 to 100. Missing values use the defaults above.

| Shape | What it is | How it opens | Can say |
|---|---|---|---|
| `discs` | Three rings in a row | Slide together | Steps, layers, a set |
| `bloom` | A flower with three rings of petals, color gathered at its heart | Opens from a bud | Growth, a beginning, a reveal |
| `petals` | Three stacked clovers | Untwist and settle | Many views of one thing |
| `orbits` | Three bands inside each other | Turn into place | A system, focus |
| `spiral` | A coiled ribbon | Closes like a spring | Progress, energy |
| `knot` | One band woven through itself | Tightens | Connection, trust |
| `sheets` | Three wavy panes, fanned | Small twist and settle | Pages, documents |
| `arch` | A ribbed, folded pane | Folds over | Shelter, structure |
| `ribbon` | One wide twisted loop | Rolls into place | Continuity, a cycle |

How far the pieces travel is set by the shape. If the story needs more, such as things merging from far apart, make a new shape. `craft.md` shows how.

| Setting | What it changes | Turn it when someone says |
|---|---|---|
| `body` | The deep color inside | "make it our brand color" |
| `frost` color | The milky areas | "warmer", "cooler" |
| `edge` | Where the glass turns | "the outline is lost" |
| `ground` | The background. Match the page exactly | "I can see a box around it" |
| `noise` | Fine grain in the frosted areas. It holds still | "more texture", "too clean" |
| `grain` | Size of that grain | "more like film" |
| `frost` dial | Clear to milky | "more see-through", "softer" |
| `depth` | How strongly thick glass holds color | "richer", "too dark" |
| `bend` | How far it shifts what is behind | "more like real glass" |
| `rainbow` | Thin-film color on turning edges | "more magical", "too much color" |
| `shine` | Highlights and the bright edge line | "looks flat" |

Change one or two dials at a time, and by at least 10. Smaller steps are hard to see.

## What makes it read as glass

- **You must see other pieces through each piece**, bent and slightly blurred. An opaque shape with shiny reflections reads as metal.
- If it reads as metal: lower the `frost` dial, then `shine`.
- If it reads as plastic: for a new shape, first turn it so its pieces overlap more. Then lower the `frost` dial, to about 25 if needed, and raise `bend`, to about 65. Lighten the body color last, and only if the colors are open to change.
- Pieces need to overlap. Glass with nothing behind it has nothing to show.
- Keep rainbow on the edges and highlights few and small.
- On white or a light page, colors look much stronger. Start with `depth` about 20 and the `frost` dial about 30, or strong colors turn murky where pieces overlap. Use a frost color with some real color in it, such as `#a5e8d8` and not `#d3ece6`, because very pale ones turn grey.

The limits in `settings.js` protect this. Don't remove them to reach a stronger effect. Change the colors instead.

## Use it

```js
import { createGlass } from './glass.js';
const glass = createGlass(canvas, { settings });   // null if the browser can't draw it
if (!glass) showStillPicture();
glass?.set({ dials: { noise: 45 } });              // change anything
glass?.tilt(0.1, -0.2);                            // lean, in radians
glass?.play();                                     // play the opening again
glass?.destroy();                                  // when it leaves the page
```

For a picture file, use `createStill({ settings, width, height })`. All options are listed at the top of `glass.js`.

Give the canvas a size in CSS. Mark it `aria-hidden="true"`, and never let it block clicks on text.

## Always

- Nothing is drawn at rest. Don't add a loop beside text.
- Reduced motion shows the resting pose by default. Keep it that way.
- On phones, use a still picture, in a hero too. Draw it live only if people come to the page to play with the glass.
- Load it when its section is near, not with the page. A hero loads right away.
- New shape: run `node check-gaps.mjs my-shapes.js` in the `scripts` folder. Without a file name it checks only the built-in shapes. A cut shows up as a notch in the outline.

## Check before showing

- [ ] At rest, zoomed in on crossings and outlines
- [ ] The middle of the motion. `createGlass(canvas, { settings, moment: 0.5 })` draws one frame of it
- [ ] The real page background, with no visible box around the glass
- [ ] Phone and tablet widths, reduced motion, and WebGL off
- [ ] Say what was not tested. Simulated graphics can't show whether motion feels smooth, and Safari needs its own look
