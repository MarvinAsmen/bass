# Set up BASS, connect a design tool, add a platform

`bass` means `node <this folder>/scripts/bass.mjs`.

## Set up a project

1. `bass init` writes a starter theme. [SPEC.md](SPEC.md) explains the format, including gradients and further modes such as a colour-blind one. Ask the designer or user for their colours, or take them from the existing code. Name surfaces by their job, for example `base-primary`, `base-secondary`, `contrast-primary`, `accent-primary` and `signal-error`, never by a colour. A look such as dark or a customer's brand is a mode, not a surface. Keep names the project already uses. If surfaces are almost the same, let one build on the other: `"card": { "$extends": "page", "bg": "…" }`.
   Say under `about` what each name is for, in a few words that help to choose, for example `"bg-contrast-primary": "Strong emphasis, once per page"`. Agents and people choose better with them. Ask the designer or user if you are not sure. Colours for hovered, selected, invalid or disabled elements go under `states` of their surface.
2. `bass check <theme>` lists gaps and colours that are hard to read. In an existing project, `bass check <theme> <source folder>` shows what matters for that code. Follow up the part "Depends on where you place these": look up on which of the listed surfaces the component really appears. Report the findings. **Never change a colour the user chose, and do not use `--fill` unless they agree.**
3. In a shadcn/ui project (it has a `components.json`), start with `bass init --shadcn <css file>` instead, using the file under `tailwind.css` there. It takes over the existing colours and prints the next steps. See "In a shadcn/ui project" below. In an Android project with Material 3, `bass init --material <Theme.kt>` does the same, see "In a Material 3 project".
4. `bass build <theme> --target css|tailwind|swiftui|compose --out <folder>` (for compose add `--package <name>`). With several platforms, list them under `outputs` in the theme and run `bass build <theme>`. Never edit generated files.
5. Tailwind v4: import `bass.tailwind.css` after `tailwindcss`. If the project uses tailwind-merge, add `extendTailwindMerge(bassMerge)` from `bass.merge.js`.
6. Put a surface on the outermost element and switch modes as shown in [PLATFORMS.md](PLATFORMS.md). For native apps also set the start window colour described there.
7. Tell coding agents about it in the project's AGENTS.md or CLAUDE.md, so that they need not read the skill for every small change. Ask the user before you edit an existing file. For shadcn/ui:

   > Colours follow BASS (`bass.theme.json`): the background decides which colours apply inside it. Every `bg-` class of the theme is a surface. Inside, use `text-foreground`, `text-muted-foreground`, `text-destructive`, `text-primary` (links) and `border-border` on every surface, never `text-<surface>-foreground` with an opacity or a raw colour. The main button is `<Button>`. This is all you need to build UI. To change colours or themes, use the skill `bass`.

   For Material 3:

   > Colours follow BASS (`bass.theme.json`): the background decides which colours apply inside it. Open a filled area with `BassSurface(BassSurfaces.primary) { }`, never with `Surface(color = …)` or `Modifier.background`. Inside, use `MaterialTheme.colorScheme.onSurface`, `onSurfaceVariant`, `primary` and `outline` on every surface, never `onPrimary` and the like. This is all you need to build UI. To change colours or themes, use the skill `bass`.

   Otherwise, add `{ "target": "agents" }` to the outputs. `bass build` then writes `bass.md` with the project's own names and descriptions and keeps it up to date. Point to it:

   > Colours follow BASS. Read `bass.md` before you build UI. This is all you need. To change colours or themes, use the skill `bass`.

## In a shadcn/ui project

1. `bass init --shadcn <css file>`, with the file under `tailwind.css` in `components.json`. It takes over the existing colours and prints the next steps.
2. `success`, `warning`, `info` and similar colours become roles. On filled surfaces such as `primary`, roles show the text colour of that surface, less important text at 80 % if that is readable. shadcn/ui has no colours for these cases, so point them out to the designer.
3. Lines that would be hard to see on a filled surface become its text colour, made weaker, and the action `primary` gives the main button another surface there. For that, change one line in `button.tsx`: `bg-action-primary hover:opacity-90` instead of `bg-primary hover:bg-primary/90`. Without it, the button looks as before.

- The colours now come from the palette in the theme file. Delete them from `:root` and `.dark`, because what stays there wins; `bass build` lists them. Keep the rest, such as `--radius` and `--chart-1`, and the `@theme inline` block.
- Themes that are only known at runtime, such as a customer's colours, keep working: set `--primary` and the others in a `<style>` or on an element, as before. This is what `"live": true` in the outputs does. Values that the theme file sets for one surface, without the palette, do not change with it.
- In a monorepo, run `init` on the CSS file of the shared UI package. Every app that imports it gets the theme. Commit the generated files or run `bass build` before the apps are built.
- `@tailwindcss/typography` brings its own greys. To let `prose` follow the surface: `.prose { --tw-prose-body: var(--bass-fg-foreground); --tw-prose-headings: var(--bass-fg-foreground); --tw-prose-bold: var(--bass-fg-foreground); --tw-prose-code: var(--bass-fg-foreground); --tw-prose-links: var(--bass-fg-foreground); --tw-prose-bullets: var(--bass-fg-muted); --tw-prose-counters: var(--bass-fg-muted); --tw-prose-hr: var(--bass-border-border) }`
- States such as `hover` belong on surfaces of their own, for example `button-primary` with `"$extends": "primary"`. On `primary` itself they would also change badges and everything else that uses `bg-primary`. Then replace the matching classes in the component, such as `hover:bg-primary/90` or `data-[state=checked]:bg-primary`.
- The bridge needs the surface `background` and `"defaultText": "foreground"`.

## In a Material 3 project

1. `bass init --material <Theme.kt>` reads the colour schemes in that folder. The first light and dark scheme become `light` and `dark`, others such as `MediumContrastLight` further modes. Run it where the theme file should be, usually the project root. It also prints the next steps.
2. `bass build <theme>` writes `Bass.kt` into a folder `bass` next to `Theme.kt`.
3. In the project's theme function, wrap `MaterialTheme` in `BassTheme` and remove its `colorScheme`. With dynamic colours, pass that scheme to `BassTheme(colorScheme = …)`. The app looks as before. Then delete the old colour schemes, unless tests use them.
4. Areas with a filled background become `BassSurface(BassSurfaces.primary) { }`. Components that draw their own background, such as a white `Card` inside such an area, need `BassOn`. See "Material 3" in [PLATFORMS.md](PLATFORMS.md).
5. Look for text that is not the partner of its container, for example `onBackground` on `primaryContainer`. It only works by luck. Give it a surface of its own, then `bass check` watches it in every theme.
6. Add `"res"` to the output in the app module for the start window colour.

## Figma and Penpot

- Out: `bass build <theme> --target figma|penpot --out <folder>`. Tell the user how to import it. For Figma, create a collection called exactly `BASS theme`, drag in the files from `1 BASS theme`, then do the same for `BASS surface`. Dragging only works for an empty collection; later, use *Import mode* on each mode. A plan with fewer modes drops the rest silently. In Penpot, importing replaces the tokens in the file, so say that first.
- Back: `bass import <theme> <exported JSON or ZIP>` lists what changed. Show it to the user and add `--write` only when they agree. Then run `bass build`.
- Report the notes it prints: new surfaces, new roles and fixed colours are never taken over automatically. Shadows are not transferred.

## Another platform

1. Write `scripts/adapters/<platform>.mjs`, using `swiftui.mjs` as the model, and register it in `scripts/bass.mjs`.
2. Pass the surface name down the UI tree and look colours up when drawing.
3. Use `valueOf`, `surfaceIn` and `actionTarget` from `scripts/theme.mjs`, so that gaps behave the same everywhere.
4. Render every case in `conformance.json` and compare the colours. The adapter is finished when all pass.
