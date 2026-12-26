# Changelog

## 0.4.0

Existing themes work without changes, and what `bass build` writes for them stays the same.

**Added**
- States belong to the surface: `"states": { "hover": { "bg": "…" }, "selected hover": { … } }` for `hover`, `pressed`, `focus`, `selected`, `invalid` and `disabled`. They apply by themselves, with the same order on the web, in SwiftUI and in Compose. The code only says that something is selected, invalid or disabled. [How it works](skills/bass/SPEC.md#states)
- `outline` on a surface is the colour of the focus ring for what lies on it.
- `about` in the theme says what each surface, role and action is for.
- `bass list <theme>` prints names, states and descriptions for coding agents, without colour values. The target `agents` writes the same as `bass.md`, so it stays up to date.
- SwiftUI, for themes with states: `.buttonSurface` draws the focus ring of a button, `.fieldSurface` does the same for text fields and keeps the placeholder readable on dark surfaces.
- Compose, for themes with states: `selected`, `invalid` and `interaction` on `BassSurface`. Changes of state fade, `fade` sets how long.
- Web: a surface directly around an input takes over its state, for example a label around a radio button.
- `bass check` looks at the contrast in every state and of the focus ring, and names states that only some of the surfaces behind an action have. `bass show` prints states.
- Figma and Penpot: states and ring colours go out and come back.
- The conformance cases cover states.
- The [playground](https://marvinasmen.github.io/bass/) shows selected and disabled buttons.

**Changed**
- Surface names must not contain `-state-` if the theme uses states.

## 0.3.0

Existing themes work without changes. Run `bass build` again to get the new output.

**Added**
- shadcn/ui: `bass init --shadcn <css file>` turns the variables of a project into a theme. With two imports, its components follow the surface they are on, without changing them. [How it works](docs/getting-started.md#in-a-shadcnui-project)
- shadcn/ui: colours such as `success`, `warning` and `info` become roles, and less important text on filled surfaces is a little weaker than normal text.
- shadcn/ui: focus rings, input borders and the main button stay visible on filled surfaces. For the button, change one line in `button.tsx`; `init` tells you which.
- Material 3: `bass init --material <Theme.kt>` turns the colour schemes of an Android project into a theme. Buttons, lists and other Material components then follow the surface they are on, also with dynamic colours. [How it works](docs/getting-started.md#in-an-android-project-with-material-3)
- SwiftUI: new outputs `"access": "public"` for Swift packages, `"native": true` so that SwiftUI's own `.secondary`, tint and system colours follow the surface, and `"live": true` with `.bassPalette` for colours the user picks. `.onSurface` and `.container` help where a list or glass draws the background.
- Compose: `BassOn` tells content which surface it is on without drawing one, for components that draw their background themselves.
- `bass check <theme> <folder>` also finds text made too faint, such as `text-muted-foreground/40`, and buttons that vanish on a surface of the same colour.
- `bass show <theme>` lists every surface with its colours and their contrast.
- `hover` can turn a surface into another one: `"hover": { "surface": "accent" }`. Text, borders and everything inside change with it, on the web, in SwiftUI and in Compose.
- Tailwind: `bg-card/90` is a surface too, from 50 % up.
- Web outputs can switch modes with a class such as `dark`: `"switch": "class"`.
- Colours can be written as `hsl()`.
- Web outputs can keep the palette as CSS variables: `"live": true`. Pages can then set a customer's colours at runtime, and every surface follows.

**Changed**
- SwiftUI: the generated file needs Swift 6.1 (Xcode 16.3) or later.
- The generated CSS is smaller, because values that surfaces share are written once, and shadcn/ui projects only get the classes they use. If your own code reads or changes variables of a single surface, such as `--bass-card--fg-muted`, set `"full": true` in the output to keep all of them.
- The skill is split by task, so agents read much less: SHADCN.md and SETUP.md are new.
- `bass check` says when it could not judge something because you passed only a part of your code.
- `bass build` leaves files alone that did not change.

**Fixed**
- SwiftUI: the generated file did not compile in new Xcode projects, where everything runs on the main actor by default.
- TypeScript: `bass.merge.js` comes with its types.

## 0.2.0

Existing themes work without changes. Run `bass build` again to get the new output.

**Added**
- A surface can build on another one: `"card": { "$extends": "page", "bg": "#f7f7fb" }`.
- `bass check <theme> <folder>` shows the warnings that matter for your code. For components whose surface is in another file, it names the place and the surfaces to look at.
- Tailwind: border roles work as `divide-*`, `ring-*` and `outline-*`.
- `lint` reads whole folders and knows `divide-*`, `ring-*` and variants such as `*:border-line`.

**Changed**
- `check` is shorter: a warning that is the same in several modes is one line, and so are all gaps of a surface. Translucent surfaces are marked as "depends on what lies behind".
- In browsers without style queries, buttons take the colours for the surface they are on, not for the first one.

**Fixed**
- Web: the first colour of a translucent gradient was also drawn behind it.
- Tailwind: theme shadows and Tailwind rings replaced each other.

## 0.1.0

First version.
