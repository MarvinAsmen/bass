# Get started

[← BASS](../README.md) · [The concept](concept.md)

You need Node 20 or later. In the commands below, `bass` is short for:

```bash
npx bass-tokens
```

If the skill is already in your project, `node .claude/skills/bass/scripts/bass.mjs` does the same without a download. In a team, install the [npm package](https://www.npmjs.com/package/bass-tokens) with `npm i -D bass-tokens`, so everyone uses the same version. The command is then `npx bass`.

## With an agent

1. Run `npx skills add MarvinAsmen/bass` in your project. You can also copy the folder [`skills/bass`](../skills/bass) to where your agent looks for skills, for Claude Code that is `.claude/skills/bass`.
2. Tell it what you want:
   - *"Set up BASS with the colours from our Tailwind config."*
   - *"Convert the settings page to BASS. Do not change how it looks."*
   - *"Add a high contrast mode."*

The skill tells the agent to report problems with your colours instead of changing them.

## By hand

### 1. Write a theme

`bass init bass.theme.json` creates a starter theme. A small one looks like this:

```json
{
  "defaultText": "strong",
  "palette": { "ink": "#16162a", "cobalt": "#2f3ae0", "lemon": "#ffd84d" },
  "modes": {
    "light": {
      "page": {
        "bg": "white",
        "fg": { "strong": "{ink}", "muted": "#5a5a72" },
        "border": { "line": "#dcdce6" },
        "actions": { "primary": "accent" }
      },
      "contrast": {
        "bg": "{ink}",
        "fg": { "strong": "white", "muted": "#b3b3cc" },
        "border": { "line": "#3b3b58" },
        "actions": { "primary": "highlight" }
      },
      "accent": {
        "bg": "{cobalt}",
        "fg": { "strong": "white", "muted": "#d5d8ff" },
        "border": { "line": "#5a63ec" },
        "actions": { "primary": "highlight" }
      },
      "highlight": {
        "bg": "{lemon}",
        "fg": { "strong": "{ink}", "muted": "#4a4a78" },
        "border": { "line": "#dfb524" },
        "actions": { "primary": "accent" }
      }
    }
  }
}
```

The first surface is the starting point of every screen. All names are yours. Name a surface after its job (`contrast`) and a palette colour after its look (`cobalt`): then the surface name is still right when another mode gives it another colour.

Surfaces that are almost the same can build on each other: `"card": { "$extends": "page", "bg": "#f7f7fb" }`.

### 2. Check it

```bash
bass check bass.theme.json
```

This lists missing values and colours that are hard to read. These are warnings. What to do about them is up to you. `--strict` turns them into errors, for example in CI.

In an existing project, add your source folder:

```bash
bass check bass.theme.json src
```

It then shows the pairs of colour and surface that this code contains. Some components get their surface from another file, which `check` cannot follow. For those it names the place in your code and the surfaces that would be a problem. `--strict` only looks at the first group.

### 3. Build the code

```bash
bass build bass.theme.json --target css --out src/styles
```

Targets are `css`, `tailwind`, `swiftui` and `compose` (which also needs `--package com.example.app`). Do not edit the generated files.

### 4. Use surfaces and roles

Give containers a surface and elements a role. Text without a role gets the default text colour of its surface.

**CSS and Tailwind**

```html
<body class="bg-page">
  <p class="fg-muted">Grey</p>
  <section class="bg-contrast">
    <p class="fg-muted">Lavender</p>
    <button class="bg-action-primary">Yellow here, blue on the page</button>
  </section>
</body>
```

**SwiftUI**

```swift
VStack {
    Text("Lavender").foregroundStyle(.fgMuted)
}
.surface(.contrast)
```

**Jetpack Compose**

```kotlin
BassSurface(BassSurfaces.contrast) {
    Text("Lavender", color = BassFg.muted)
}
```

Borders, shadows, gradients, buttons and mode switching are in the [platform guide](../skills/bass/PLATFORMS.md).

### 5. Find what bypasses the theme

```bash
bass lint bass.theme.json src
```

`lint` finds raw colours and unknown names in web, Swift and Kotlin code. It reads literal text and does not follow variables.

## In an existing project

You can go screen by screen.

1. Collect the backgrounds you use today and group them by what they are for. Each job becomes a surface.
2. For each one, note which text and border colours appear on it. That is your theme, with the colours you already have.
3. Convert one screen, starting at the outermost container.
4. Remove variants such as `on-dark` once nothing uses them any more.

## Several apps, one theme

Keep one theme file and list the apps in it. `bass build bass.theme.json` then writes all of them. Paths start at the theme file.

```json
"outputs": [
  { "target": "tailwind", "out": "apps/web/src/styles" },
  { "target": "swiftui", "out": "apps/ios/Sources" },
  { "target": "compose", "out": "apps/android/app/src/main/kotlin/com/example/app", "package": "com.example.app", "res": "apps/android/app/src/main/res" }
]
```

[`demo/`](../demo) is such a project.

## Share it with designers

The theme can go to Figma or Penpot, and changed colours come back. See [Figma and Penpot](design-tools.md).

## Add another platform

An adapter is one file that turns the theme into code. The [specification](../skills/bass/SPEC.md#adapters) says what it has to do, [`swiftui.mjs`](../skills/bass/scripts/adapters/swiftui.mjs) is a good model, and [`conformance.json`](../skills/bass/conformance.json) contains cases to test it with. The skill also tells an agent how to build one.

If it could help others, please [share it as a pull request](../CONTRIBUTING.md).
