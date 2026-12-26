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

Black text works on white. Put it on a dark card and it is gone. **Which colours work always depends on the background**, but most code gives the colour to the text, the border or the button. So every new background and every new theme needs exceptions such as `text-white`, `on-dark` or `dark:`, and somebody has to remember them everywhere.

BASS gives the colours to the background instead:

<p align="center">
  <img src="docs/assets/problem.png" width="900" alt="The same concert card on white, dark grey and wine red. Left, the elements have fixed colours: on the dark backgrounds, the title and the button disappear. Right, each background has its own colours: everything is easy to read on all three.">
</p>

```html
<!-- Without BASS: the text has to know where it is -->
<p class="text-gray-500 dark:text-gray-400">Live at the harbour</p>    <!-- on the page -->
<p class="text-gray-400 dark:text-gray-600">Live at the harbour</p>    <!-- on a dark card -->

<!-- With BASS: the text only says what it is -->
<p class="fg-muted">Live at the harbour</p>                            <!-- everywhere -->
```

**BASS is a way to organise colours, plus the tools to use it.** It is not a component library and has no look of its own. You keep your design system, your components and your colours. It is not tied to a platform, language or framework either.

### What you get

- **One theme file** with all your colours, sorted by background. Designers can change it from Figma or Penpot.
- **Ready-made code from it** for CSS, Tailwind, shadcn/ui, SwiftUI and Jetpack Compose. On the web that is plain CSS, without JavaScript.
- **A checker** that finds text that is hard to read and colours in your code that bypass the theme.
- **A skill for coding agents**, so that they can set it up, convert your screens and use the right names.

### What it is good for

- **Components can move.** Put a card into another card, or a section onto a new background, without touching its colours.
- **A new theme is only data.** Dark mode, a colour-blind mode or a customer's brand is another set of values. Components stay as they are.
- **Less to think about.** Developers and agents pick what something *is*, such as muted text. Which colour that means here is already decided.
- **Fewer variants.** No `on-dark`, `inverse` or `light` versions of the same component, and no extra colours in the code for hovered, selected or disabled.
- **One look on all platforms.** Every app reads the same theme and uses the same names.

## Try it

**[Open the playground](https://marvinasmen.github.io/bass/)**, change the background and one word in the code changes. Change the theme and nothing in the code changes. Save the concert or mark it as sold out, and the code only says so. You can also switch BASS off and see the difference.

<p align="center">
  <a href="https://marvinasmen.github.io/bass/"><img src="docs/assets/switch.gif" width="900" alt="A concert card next to its code. First its background changes, from plain white to dark grey and wine red: one word changes in the code and all colours follow. Then the concert is saved: the code only says that the button is pressed. Then the theme changes: the code stays the same."></a>
</p>

Offline, open `docs/index.html` from this repository in a browser. There is nothing to install.

## How it works

Everything on a screen sits on some background: a title on the page, a price on a card, a label on a button. That background decides which colours make sense **on it and around it**. White text or a white border on a white card is no use to anybody.

<p align="center">
  <img src="docs/assets/colours.png" width="900" alt="Three steps on a white, a dark grey and a wine red background. 1: The background limits which colours work on it. Of the same eight colours, four are crossed out on white, and the other four on the dark backgrounds. 2: The designer picks one for each job: strong, muted, accent, success, line and button. 3: The code only names the job and is the same on all three.">
</p>

So each background gets its own small set of colours. In BASS, this takes three words:

| | | Example |
|---|---|---|
| **Surface** | A background with a job, never named after a colour | `page`, `contrast`, `accent` |
| **Role** | What an element is on it, never which colour it has | strong text, muted text, line, main button |
| **Theme** | A look: for every surface, the colour of each role | light, dark, colour-blind, a brand |

The theme file says which colour each role has on each surface:

```json
{
  "defaultText": "strong",
  "modes": {
    "light": {
      "page": {
        "bg": "#ffffff",
        "fg": { "strong": "#2c2c2c", "muted": "#6b6b6b" },
        "border": { "line": "#e9e9e9" },
        "actions": { "primary": "contrast" }
      },
      "contrast": {
        "bg": "#2c2c2c",
        "fg": { "strong": "#ffffff", "muted": "#b4b4b4" },
        "border": { "line": "#4a4a4a" },
        "actions": { "primary": "page" }
      }
    }
  }
}
```

The code names surfaces and roles. An element asks the nearest surface around it:

```html
<body class="bg-page">
  <p class="fg-muted">Dark grey</p>

  <section class="bg-contrast">
    <p class="fg-muted">Light grey, with the same class</p>
    <button class="bg-action-primary">White here, dark on the page</button>
  </section>
</body>
```

Three things follow from this:

- **A surface is a job, a theme is a look.** The code says that a header is `contrast`. Whether that is dark grey, white or black is up to the theme. All names are yours. A few surfaces with clear jobs are enough, and they keep a project consistent.
- **The designer decides every colour.** Nothing is calculated or corrected behind your back. The checker points out text that is hard to read, but it never changes or blocks a value. Blue on red is fine if that is what you want.
- **States belong to the surface.** What a button looks like while hovered, selected or disabled is in the theme too, with only what changes: `"states": { "hover": { "bg": "#444444" } }`. The code says that a button is `disabled`, the theme knows what that looks like.

[The concept](docs/concept.md) explains nesting, buttons, states, dark mode and shadows.

## Use it

The tools need Node 20 or later and have no dependencies.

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

Agents need to know what a surface or role is for, not which colour it has. Write that into the theme once, under `about`. `npx bass-tokens list bass.theme.json` then prints a short list with names, states and descriptions, and no colours. The output `agents` keeps the same list in your project as `bass.md`.

### By hand

```bash
npx bass-tokens init  bass.theme.json    # writes a starter theme for your colours
npx bass-tokens check bass.theme.json    # lists gaps and text that is hard to read
npx bass-tokens build bass.theme.json --target css --out styles
```

Working in a team? `npm i -D bass-tokens` adds the [npm package](https://www.npmjs.com/package/bass-tokens) to your project, so everyone uses the same version. The command is then `npx bass`.

Include `styles/bass.css` in your page and use the names from the starter theme, or your own:

```html
<section class="bg-contrast-primary">
  <h2>Title</h2>
  <p class="fg-base-secondary">Less important</p>
  <button class="bg-action-primary">Go</button>
</section>
```

[Get started](docs/getting-started.md) goes through this step by step. Existing projects can go screen by screen, and [shadcn/ui](docs/getting-started.md#in-a-shadcnui-project) and [Material 3](docs/getting-started.md#in-an-android-project-with-material-3) projects can start from the colours they already have.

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

## Limitations

- **It is early.** This is version 0.4. See the [changelog](CHANGELOG.md).
- **More decisions up front.** A theme answers every role for every surface. Few surfaces keep it small, and similar ones can build on each other. For a small app with a single look, BASS is probably too much.
- **It follows the structure, not the picture.** If an element visually overlaps another surface without being inside it, give it its own surface. The same goes for dialogs, sheets and popovers.
- **Photos and videos** have no single background colour. Put text on a surface there.
- **Colours and shadows only.** Typography, spacing and components stay with your design system.
- **Contrast is a hint, not a guarantee.** The checker compares colour pairs. It does not replace an accessibility test.
- **Older browsers show some details differently.** Without CSS style queries (Firefox before 151, for example), buttons keep their normal colours but do not show their states, shadows and rings look as on the first surface, and buttons inside buttons are not told apart. [Details](skills/bass/PLATFORMS.md#web)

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
