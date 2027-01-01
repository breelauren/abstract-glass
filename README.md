# Abstract glass

A Claude skill for making abstract 3D glass in your own style. Each piece bends, tints and blurs what is behind it, so it reads as glass and not as shiny metal.

**[See it live at abstract-glass.com](https://abstract-glass.com)**

[![Eight glass shapes in six color sets](images/shapes.webp)](https://abstract-glass.com)

## See it in action

![A black metal bud sits beside the words This isn't glass. Claude's cursor touches a petal, the bud opens into pink glass, and the words become This is. The flower changes look and shape, then the name Abstract glass appears](images/film.webp)

## What you get

- **Eight shapes,** and a simple format for your own.
- **Your colors.** Pick the body, frost, edge and background.
- **Seven dials.** Noise, grain size, frost, color depth, bend, rainbow and shine.
- **Limits that hold.** The dials stop before the glass turns into metal or plastic.
- **No libraries.** Plain WebGL 2 in three small files. Nothing is drawn while the glass is at rest.

## How a shape is built

This is Bloom, one of the eight. One petal becomes three rings, a bead and a base, and the whole flower opens from a bud.

![A pen draws a glass flower on paper, one petal at a time. The flower comes apart, opens from a bud, and fills with pink watercolor](images/bloom-drawing.gif)

## Tune it

Try the dials at [abstract-glass.com](https://abstract-glass.com/#play). To run the full playground yourself, serve this folder and open `index.html`:

```
npx serve .
```

Turn the dials, then press **Copy settings** and paste the result to Claude.

## Add the skill to Claude

In Claude Code, copy `skills/abstract-glass` into `~/.claude/skills/`. In the Claude app, zip that folder and upload it as a skill.

Then ask for what you want:

> Use the abstract-glass skill to make a hero visual for my site. Our color is #0a8f84 on a white page.

## Use it without Claude

```js
import { createGlass } from './skills/abstract-glass/scripts/glass.js';
createGlass(document.querySelector('canvas'), {
  settings: { shape: 'knot', colors: { body: '#e06a00' }, dials: { noise: 45 } }
});
```

## Make a picture

Serve the folder, open `skills/abstract-glass/scripts/still.html`, paste your settings and set the size.

## Good to know

- It needs WebGL 2 with float color buffers. Without them, `createGlass` returns `null` so you can show a still picture.
- The background is one solid color. It can't sit over a photo yet.
- To make your own shape, see [craft.md](skills/abstract-glass/references/craft.md).

Designed and directed by [Briana Czubkowski](https://brianaczubkowski.com). Code written with Claude. MIT license.
