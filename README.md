<h1 align="center">BASS</h1>

<p align="center">
  <b>Background-Aware Semantic Styling</b><br>
  Change the background. The rest follows.
</p>

<p align="center">
  <a href="https://marvinasmen.github.io/bass/">Playground</a> ·
  <a href="docs/getting-started.md">Get started</a> ·
  <a href="docs/concept.md">The concept</a> ·
  <a href="skills/bass/SPEC.md">Specification</a>
</p>

<p align="center">
  <a href="https://marvinasmen.github.io/bass/"><img src="docs/assets/hero.gif" width="900" alt="The BASS playground in four themes: light, dark, colour-blind and neo-brutalist. The gradient, text, buttons and a see-through card in front of a bass guitar all change together."></a>
</p>

Move a button from a white page to a dark card and its colours are wrong. So we write `text-white`, `on-dark` and `inverse` variants, and again for dark mode.

BASS turns this around. **An element says what it is. The surface it sits on decides what that looks like.** Move the element, or change the surface, and the colours follow while the code stays the same.

BASS is a concept, not a design system. It has no components and no look of its own, and it is not tied to a platform, language or framework. It is a foundation for the design system you already have.

## Try it

**[Open the playground](https://marvinasmen.github.io/bass/)**, change the background and one word in the code changes. Change the theme and nothing in the code changes. You can also switch BASS off and see the difference.

<p align="center">
  <a href="https://marvinasmen.github.io/bass/"><img src="docs/assets/switch.gif" width="900" alt="A concert card next to its code. First its background changes, from plain white to a gradient: one word changes in the code and all colours follow. Then the theme changes: the code stays the same."></a>
</p>

Offline, open `docs/index.html` from this repository in a browser. There is nothing to install.

## How it works

There are only three ideas.

| | | Example |
|---|---|---|
| **Surface** | A background with a job, never named after a colour | `base`, `contrast`, `accent` |
| **Role** | What an element is, never which colour it has | strong text, muted text, border |
| **Theme** | A look: for every surface, the colour of each role | light, dark, colour-blind, a brand |

**Surfaces and themes are two different things.** The code says that a header is `contrast`. Whether `contrast` is dark grey, white or black is up to the theme.

An element asks the nearest surface around it for the colour of its role:

```
surface: page                  the theme says: muted is grey
├─ muted text                  → grey
└─ surface: contrast           the theme says: muted is lavender
   ├─ muted text               → lavender
   └─ main button              → on contrast, the main button is yellow
```

**The designer decides every colour.** Nothing is calculated or corrected behind your back. The checker points out text that is hard to read, but it never changes or blocks a value.

[The concept](docs/concept.md) explains nesting, buttons, dark mode and shadows.

## One theme for design and code

<p align="center">
  <img src="docs/assets/sync.gif" width="900" alt="A designer changes the accent colour in Figma or Penpot. bass import brings it into the theme file, and bass build updates the web, iOS and Android app.">
</p>

Designers work in Figma or Penpot with the same surfaces and roles that developers use in code. When a colour changes, nobody has to copy a hex value:

```bash
bass import bass.theme.json export.zip --write   # from Figma or Penpot into the theme
bass build  bass.theme.json                      # from the theme into every app
```

(`bass` is short for `npx bass-tokens`, see [By hand](#by-hand).) It also works the other way round: `bass build --target figma` sends the theme to the design tool. [Set it up](docs/design-tools.md)

## Use it

You describe your colours once, in a theme file. An adapter turns it into code for your platform. The tools need Node 20 or later and have no dependencies.

### With an AI agent

Add the [skill](skills/bass/SKILL.md) to your project. This works with Claude Code, Cursor, Codex and other agents that support skills:

```bash
npx skills add MarvinAsmen/bass
```

<details>
<summary>Or as a Claude Code plugin</summary>

```
/plugin marketplace add MarvinAsmen/bass
/plugin install bass@bass
```

</details>

Then ask for what you want, for example:

> Set up BASS with the colours we already use, then convert the settings page.

### By hand

```bash
npx bass-tokens init  bass.theme.json
npx bass-tokens check bass.theme.json
npx bass-tokens build bass.theme.json --target css --out styles
```

Working in a team? `npm i -D bass-tokens` adds the [npm package](https://www.npmjs.com/package/bass-tokens) to your project, so everyone uses the same version. The command is then `npx bass`.

```html
<section class="bg-contrast-primary">
  <h2>Title</h2>
  <p class="fg-base-secondary">Less important</p>
  <button class="bg-action-primary">Go</button>
</section>
```

[Get started](docs/getting-started.md) goes through this step by step, including existing projects and monorepos.

### Adapters

| Platform | Status |
|---|---|
| CSS | included |
| Tailwind CSS v4 | included |
| shadcn/ui | [included, components stay as they are](docs/getting-started.md#in-a-shadcnui-project) |
| SwiftUI | included |
| Jetpack Compose | [included, Material 3 components follow along](docs/getting-started.md#in-an-android-project-with-material-3) |
| Figma, Penpot (both directions) | [new, tried in both](docs/design-tools.md) |
| Flutter, React Native and others | [open for contributions](CONTRIBUTING.md) |

An adapter is possible wherever a value can be passed down the UI tree. **Built one for your platform? [Share it as a pull request](CONTRIBUTING.md).** A set of [conformance cases](skills/bass/conformance.json) checks that it follows the rules.

## Why use it

- **Components can move.** Put a card into another card, or a section onto a new background, without touching its colours.
- **Fewer variants.** No `on-dark`, `inverse` or `light` versions of the same component.
- **Themes are only data.** Dark mode, a colour-blind mode or a customer's brand is another set of values. Components stay as they are.
- **Full creative freedom.** Each surface can have its own answer for each role, including gradients and shadows. Blue on red is fine if that is what you want.
- **One source for all platforms.** Every app reads the same theme and uses the same names.
- **Less guessing for agents.** An agent picks a role by meaning. It does not have to work out which colour fits which background, and `lint` finds colours that bypass the theme.

## Limitations

- **It is early.** This is version 0.3. See the [changelog](CHANGELOG.md).
- **More decisions up front.** A theme answers every role for every surface. Few surfaces keep it small, and similar ones can build on each other. For a small app with a single look, BASS is probably too much.
- **It follows the structure, not the picture.** If an element visually overlaps another surface without being inside it, give it its own surface. The same goes for dialogs, sheets and popovers.
- **Photos and videos** have no single background colour. Put text on a surface there.
- **Colours and shadows only.** Typography, spacing and components stay with your design system.
- **Contrast is a hint, not a guarantee.** The checker compares colour pairs. It does not replace an accessibility test.
- **Older browsers show some details differently.** Without CSS style queries (Firefox before 151, for example), buttons keep their colours, but shadows and rings look as on the first surface, and buttons inside buttons are not told apart. [Details](skills/bass/PLATFORMS.md#web)

## Documentation

| | |
|---|---|
| [The concept](docs/concept.md) | The idea and its rules, for designers and developers |
| [Get started](docs/getting-started.md) | From your colours to working code |
| [Figma and Penpot](docs/design-tools.md) | Set up the exchange, and what it cannot do |
| [Specification](skills/bass/SPEC.md) | The rules and the theme file in detail |
| [Platform guide](skills/bass/PLATFORMS.md) | How to use the generated code |
| [Example app](demo) | A habit tracker for web, iOS and Android, all from one theme file |

## Contributing

New adapters, bug reports and questions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to start.

## License

[MIT](LICENSE). Use BASS in any project, commercial ones included.
