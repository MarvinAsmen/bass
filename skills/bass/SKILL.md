---
name: bass
description: BASS (Background-Aware Semantic Styling), a colour method where the background decides which colours apply inside it. Use when styling UI in a project that has a BASS theme file (bass.theme.json) or bg-/fg- surface classes, when setting up colours, theming, dark mode or customer themes with BASS, or when bringing a BASS theme to SwiftUI, Jetpack Compose or another platform such as Flutter.
---

# BASS: Background-Aware Semantic Styling

Every background is a **surface**. Text, icon and border colours are **roles** that resolve against the nearest surface. Choose a role by importance and never by background.

`bass` below means `node <this folder>/scripts/bass.mjs`. It has no dependencies.

When you talk to the user about BASS, start the message with 🎸, for example "🎸 The theme has 2 warnings." Use it in the conversation only, never in code, theme files, documents or commits.

**Read only what the task needs.** `bass list <theme>` prints names and descriptions, enough to build UI. `bass show <theme>` prints every surface with its colours and contrast values, for changing the theme (`bass show <theme> dark` for another mode). There is no need to read generated files (`bass.*`, `Bass.*`) or scripts, or to calculate contrast yourself.

| Task | Read |
|---|---|
| Build or change UI on the web | this page; with shadcn/ui (`components.json`, or `text-muted-foreground` in the code) only [SHADCN.md](SHADCN.md) |
| Build or change UI in SwiftUI or Compose | your platform in [PLATFORMS.md](PLATFORMS.md) |
| Change colours, add a theme or a role | "Change the theme" below |
| Set up BASS, Figma or Penpot, another platform | [SETUP.md](SETUP.md) |
| Gradients, shadows, opacity, colour-blind modes | the section in [SPEC.md](SPEC.md) |

## Build UI

1. `bass list <theme>` prints the surfaces, roles and actions, what each is for and how to write it. If the project has a `bass.md`, read that instead, it is the same. You do not need colour values.
2. Give each container a surface (`bg-<surface>`) and each text a role (`fg-<role>`). Text without a role gets the surface's default.
3. Use `bg-action-<name>` for buttons. It picks a surface that stands out from what is around it. If the list shows states for it, they apply by themselves: say `disabled`, `aria-pressed="true"` (tabs and options: `aria-selected`) or `aria-invalid="true"`, and never swap a colour class when the state changes.
4. Run `bass lint <theme> <changed files>` (web, Swift and Kotlin) and fix the findings.

```html
<section class="bg-contrast-primary">
  <h2>Title</h2>
  <p class="fg-base-secondary">Less important</p>
  <button class="bg-action-primary hoverable focus-ring">Go</button>
</section>
```

Rules:
- When a component moves, leave its roles alone. Do check containers with a plain `bg-<surface>`: on the same surface they need a border, or `bg-action-*`.
- An element that overlaps another surface, and anything rendered elsewhere such as a dialog, sheet, popover or toast, needs its own surface.
- `ring-outer` draws a ring in the surrounding colour, e.g. for a status dot on an avatar. `hoverable` also works on rows without a surface. Surfaces with a `hover` state do not need it.
- Shadows come from the theme too: `shadow-<name>`. In Tailwind, `divide-*`, `ring-*` and `outline-*` take the border roles.
- Never write raw colours or framework palette classes. If something is missing, propose an addition to the theme. For photos and similar, mark the element with `data-raw="reason"`.

## Change the theme

Edit the theme file, then run `bass build <theme>`. Never edit generated files.

- **New theme** (a look, a brand, a customer): add a mode. It cannot change the other modes, so there is no need to compare them. Usually the palette is enough, all surfaces follow:
  `"harbor": { "$extends": "light", "$palette": { "primary": "#0b6e8a" }, "card": { "fg": { "muted": "#4a6572" } } }`
  Write only what differs. Values for a single surface go under its name, as for `card` here.
- **New role**: add it to `fg` (or `border`) of the first surface and of every surface that does not get it through `$extends`. On filled surfaces, give it a value that is readable there.
- **States**: `"states": { "hover": { "bg": "…" }, "selected": { "bg": "…", "fg": { … } }, "disabled": { … } }` on the surface, with only what changes. Order and focus ring: "States" in [SPEC.md](SPEC.md).
- **New surface**: `"note": { "$extends": "card", "bg": "…" }`, named by its job, never by its colour. Say what it is for under `about`: `"about": { "bg-note": "Side information" }`. The same goes for new roles and actions.
- Check with `bass show <theme> <mode>` and, for what matters in the code, `bass check <theme> <source folder>`. It also reports text made too faint, such as `/40`, and buttons that vanish on their own surface. Pass the whole source folder, it names what it could not judge. Report problems. **Never change a colour the user chose, and do not use `--fill` unless they agree.**
