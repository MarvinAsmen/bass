# Figma and Penpot

[← BASS](../README.md) · [Get started](getting-started.md)

Designers and developers can share one theme file. BASS writes it as design tokens, the designer works with them, and changed colours come back into the file.

```
bass.theme.json  ──build──▶  Figma or Penpot
       ▲                            │
       └──────────import────────────┘
```

`bass` is short for `npx bass-tokens`.

> **What has been tried.** In Figma: importing, the links between the collections, updating a mode and exporting, all with one mode per collection. Several modes and frames that follow their surface have not been tried yet. In Penpot: importing, switching the theme on the canvas, changing a colour, the exported format and importing again. Please [report](../CONTRIBUTING.md) what you find.

## Figma

Figma follows the same rule as BASS: a layer takes the mode of the nearest frame that has one. So a surface becomes a mode, and everything inside a frame follows it.

### Set up

```bash
bass build bass.theme.json --target figma --out design
```

This writes two folders, one for each collection:

| Collection | Modes | Contains |
|---|---|---|
| `BASS theme` | light, dark, … | every colour of every surface |
| `BASS surface` | base-primary, contrast-primary, … | `bg`, `fg/muted`, `border/line`, …, which point at the first collection |

1. Open the variables view, create a collection and call it exactly `BASS theme`. Drag all files from `1 BASS theme` into it at once.
2. Create a second collection, `BASS surface`, and drag in all files from `2 BASS surface`.
3. Check that every mode is there. **If your plan allows fewer modes, Figma leaves out the rest without a message.**

The order and the name matter, because the second collection finds the first one by its name. If it worked, its values are links such as `base-primary/bg` and not plain colours.

### Design

- Use only variables from `BASS surface` on your layers: `bg` for a frame, `fg/muted` for a text.
- Give each frame that is a surface its mode of `BASS surface`. Leave the layers inside on *Auto*.
- For a button use `action/primary/bg` and `action/primary/fg/…`. It then looks right on every surface.
- Give the page or the outermost frame a mode of `BASS theme` to see it in dark or in a brand.

Change colours in `BASS theme`.

States such as hover or selected are variables of their own in `BASS theme`, for example `chip/state/selected/bg`. Use them for the variants of a component. Changes to them come back too.

### Bring changes back

Right-click the collection `BASS theme` and choose *Export modes*. Figma saves a ZIP file, which you can use as it is:

```bash
bass import bass.theme.json export.zip           # shows what changed
bass import bass.theme.json export.zip --write   # puts it into the theme file
bass build bass.theme.json                            # updates the code
```

### Send a changed theme to Figma

Build again. Then right-click the name of a mode in `BASS theme`, choose *Import mode* and pick its file. Colours are updated and all links stay. Dragging files onto a collection that already has variables does nothing.

### Limits

- Each surface needs a mode, and Figma limits modes per collection depending on your plan. See [Figma's comparison](https://help.figma.com/hc/en-us/articles/360040328273).
- The files are moved by hand. An automatic sync needs Figma's variables API, which also depends on the plan, or a plugin.

## Penpot

```bash
bass build bass.theme.json --target penpot --out design
```

In the *Tokens* panel, choose *Tools*, *Import* and pick `penpot.tokens.json`. **This replaces the tokens that are already in the file.** Every mode is a theme there, and switching the theme recolours the whole file.

Penpot activates a theme for the whole file and not for a single board. Text inside a board therefore cannot follow its surface. Pick the token with the surface in its name, such as `contrast-primary.fg.muted`.

To bring changes back, choose *Tools*, *Export* and run `bass import` on the file as above.

## What comes back

- **Colours** of surfaces, roles and gradient stops, and **which surface a button uses**.
- Only what changed is touched. If a mode extends another one, it keeps the colours it has in the design tool. If the new colour is in the palette, its name is used. Otherwise the plain colour is written.
- New surfaces and roles, fixed colours and new names are listed but not taken over. Add them to the theme file.
- Shadows are not transferred. A gradient arrives as one colour per stop.

## Other tools

A tool that reads design tokens (DTCG) may accept one of the two formats. Tools without modes per frame work like Penpot. If you connect another one, [please share it](../CONTRIBUTING.md).
