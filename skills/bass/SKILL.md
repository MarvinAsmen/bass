---
name: bass
description: BASS (Background-Aware Semantic Styling), a colour method where the background decides which colours apply inside it. Use when styling UI in a project that has a BASS theme file (bass.theme.json) or bg-/fg- surface classes, when setting up colours, theming, dark mode or customer themes with BASS, or when bringing a BASS theme to SwiftUI, Jetpack Compose or another platform such as Flutter.
---

# BASS: Background-Aware Semantic Styling

Every background is a **surface**. Text, icon and border colours are **roles** that resolve against the nearest surface. Choose a role by importance and never by background.

`bass` below means `node <this folder>/scripts/bass.mjs`. It has no dependencies.

When you talk to the user about BASS, start the message with 🎸, for example "🎸 The theme has 2 warnings." Use it in the conversation only, never in code, theme files, documents or commits.

## Build UI

1. Read the project's theme file for the available surfaces, roles and actions. Names differ between projects.
2. Give each container a surface (`bg-<surface>`) and each text a role (`fg-<role>`). Text without a role gets the surface's default.
3. Use `bg-action-<name>` for buttons. It picks a surface that stands out from what is around it.
4. Run `bass lint <theme> <changed files>` (web, Swift and Kotlin) and fix the findings. In CI add `--strict`, otherwise it exits with 0.

```html
<section class="bg-contrast-primary">
  <h2>Title</h2>
  <p class="fg-base-secondary">Less important</p>
  <button class="bg-action-primary hoverable focus-ring">Go</button>
</section>
```

SwiftUI and Compose use the same names in camel case. **Read [PLATFORMS.md](PLATFORMS.md) before writing native code**: it lists buttons, rows, borders, mode switching and gradients for each platform.

Rules:
- When a component moves, leave its roles alone. Do check containers with a plain `bg-<surface>`: on the same surface they need a border, or `bg-action-*`.
- An element that overlaps another surface, and anything rendered elsewhere such as a dialog, sheet, popover or toast, needs its own surface.
- `ring-outer` draws a ring in the surrounding colour, e.g. for a status dot on an avatar. `hoverable` also works on rows without a surface.
- Shadows come from the theme too: `shadow-<name>`. The surface behind the element decides what they look like.
- In Tailwind, `divide-*`, `ring-*` and `outline-*` take the border roles: `divide-y divide-<role>`.
- Never write raw colours or framework palette classes. If something is missing, propose an addition to the theme. For photos and similar, mark the element with `data-raw="reason"`.

## Set up a project

1. `bass init` writes a starter theme. [SPEC.md](SPEC.md) explains the format, including gradients and further modes such as a colour-blind one. Ask the designer or user for their colours, or take them from the existing code. Name surfaces by their job, for example `base-primary`, `base-secondary`, `contrast-primary`, `accent-primary` and `signal-error`, never by a colour. A look such as dark or a customer's brand is a mode, not a surface. Keep names the project already uses. If surfaces are almost the same, let one build on the other: `"card": { "$extends": "page", "bg": "…" }`.
2. `bass check <theme>` lists gaps and colours that are hard to read. In an existing project, `bass check <theme> <source folder>` shows what matters for that code. Follow up the part "Depends on where you place these": look up on which of the listed surfaces the component really appears. Report the findings. **Never change a colour the user chose, and do not use `--fill` unless they agree.**
3. `bass build <theme> --target css|tailwind|swiftui|compose --out <folder>` (for compose add `--package <name>`). With several platforms, list them under `outputs` in the theme and run `bass build <theme>`. Never edit generated files.
4. Tailwind v4: import `bass.tailwind.css` after `tailwindcss`. If the project uses tailwind-merge, add `extendTailwindMerge(bassMerge)` from `bass.merge.js`.
5. Put a surface on the outermost element and switch modes as shown in [PLATFORMS.md](PLATFORMS.md). For native apps also set the start window colour described there.

## Figma and Penpot

- Out: `bass build <theme> --target figma|penpot --out <folder>`. Tell the user how to import it. For Figma, create a collection called exactly `BASS theme`, drag in the files from `1 BASS theme`, then do the same for `BASS surface`. Dragging only works for an empty collection; later, use *Import mode* on each mode. A plan with fewer modes drops the rest silently. In Penpot, importing replaces the tokens in the file, so say that first.
- Back: `bass import <theme> <exported JSON or ZIP>` lists what changed. Show it to the user and add `--write` only when they agree. Then run `bass build`.
- Report the notes it prints: new surfaces, new roles and fixed colours are never taken over automatically. Shadows are not transferred.

## Another platform

1. Write `scripts/adapters/<platform>.mjs`, using `swiftui.mjs` as the model, and register it in `scripts/bass.mjs`.
2. Pass the surface name down the UI tree and look colours up when drawing.
3. Use `valueOf`, `surfaceIn` and `actionTarget` from `scripts/theme.mjs`, so that gaps behave the same everywhere.
4. Render every case in `conformance.json` and compare the colours. The adapter is finished when all pass.
