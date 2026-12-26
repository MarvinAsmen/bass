# BASS specification 0.4

BASS stands for Background-Aware Semantic Styling. It is a concept that any design system can adopt, not a design system itself, and it is not tied to a platform or language. The rules below apply everywhere; code for a platform comes from an adapter.

## Terms

- **Surface**: anything with a background, such as a page, card, button or badge.
  Name it by its job (`contrast-primary`), never by its look (`plum`), because each mode gives it other colours.
- **Role**: a colour named by its job, in two kinds: `fg` (text and icons) and `border`.
- **Action**: a name that stands for a different surface depending on where it is used.
- **Mode**: a look. A complete set of values for the same surfaces and roles, such as light, dark or a brand. Users will know it as a theme.

## Rules

1. **Every surface opens a colour space.** Roles resolve against the nearest surface around the element, or on the element itself. Depth does not matter.
2. **A surface sets its default text colour** (`defaultText`). Text without a role is readable by design, not by luck.
3. **Nothing leaks.** If a surface does not define a role, the role shows that surface's default text, never a value from outside.
4. **An action resolves against the surrounding surface** and then behaves exactly like the surface it stands for.
5. **States belong to the surface.** A state changes only what it names. The rest stays as it is.
6. **The designer decides.** Tools must not change a value the designer set. Low contrast is a warning. Computing values is opt-in and limited to empty fields.
7. **Exceptions are declared.** A colour that must never change goes under `fixed`, or becomes a surface with the same values in every mode. Raw values in code are findings.

## Theme file

| Key | Meaning |
|---|---|
| `name` | Label for the generated files |
| `defaultText` | Role used for text without a role. Default: `base-primary` |
| `palette` | Optional named colours, used as `"{name}"`, or `"{name/30%}"` for an opacity step |
| `modes` | Modes, each with its surfaces. The first mode is the default |
| `about` | What a name is for, in a few words: `{ "bg-card": "Groups content", "fg-muted": "Second to the text next to it", "border-line": "…", "action-primary": "…" }`. For `bass list` and the target `agents`, which give coding agents names and descriptions without colour values |
| `fixed` | Text and icon colours that are the same everywhere |
| `minimums` | Contrast to check per role, e.g. `{ "fg-disabled": 0, "border-base-primary": 3, "action-secondary": 1 }`. Default: 4.5 for `fg`, unchecked for `border`, and 1.2 between an action and the surface it sits on. Use 1 for a quiet button that has a border. `outline` is the focus ring against the surface around it, default 3 |
| `fill` | `true` fills empty values |
| `outputs` | What `bass build` writes: `[{ "target": "swiftui", "out": "../apps/ios" }]`. Paths start at the theme file. Compose also takes `package` and `res`, the Android resource folder for the start window colour, and `"material": true` (Material components take the colours of the surface they are on, and palette colours named like Material's, such as `on-primary`, can change on the device). SwiftUI takes `"access": "public"` (for a Swift package that other modules import), `"native": true` (SwiftUI's own `.secondary`, tint and system colours follow the surface) and `"live": true` (the app can replace palette colours while it runs, with `.bassPalette`). The web targets take `"switch": "class"` (modes are classes such as `dark` instead of `data-theme`) `"full": true` (write every value of every surface, for pages that read or change them at runtime) and `"live": true` (the palette becomes CSS variables such as `--ink`, and surfaces refer to them. A page can then replace the palette at runtime, for example with a customer's colours, on `:root` or on any element) |

A surface:

| Key | Meaning |
|---|---|
| `$extends` | Start from another surface of the same mode and write only what differs |
| `bg` | Required, unless it is inherited. A colour, or `{ "gradient": ["#7a1a32", "#a33226"], "angle": 90 }` |
| `hover` | Background while hovered, only for elements that ask for it, such as rows. Or `{ "surface": "accent" }` to turn into another surface. For buttons use `states` |
| `states` | What changes while hovered, selected and so on, see below |
| `outline` | Colour of the focus ring |
| `fg`, `border` | Role to colour. `fg` must contain the default text |
| `actions` | Action to surface |
| `shadow` | Shadows that fall **on** this surface, see below |

Colours are hex, `rgb()`, `hsl()`, `oklch()` or a basic name. Names are lowercase words joined by `-`. Surface names must not start with `action-`.

### Surfaces that build on another one

```json
"page": { "bg": "white", "fg": { "strong": "{ink}", "muted": "#5a5a72" }, "border": { "line": "#dcdce6" } },
"card": { "$extends": "page", "bg": "#f7f7fb" }
```

`card` takes over everything it does not set itself. A `hover` colour is only inherited together with the `bg` it belongs to. Modes are merged first: if a dark mode changes `page`, `card` follows, except for the values it sets itself. Nothing is calculated, so check that the inherited text colours suit the new background.

### States

```json
"chip": {
  "bg": "#eeeef4", "fg": { "strong": "{ink}" }, "border": { "line": "#c9c9d6" },
  "states": {
    "hover": { "bg": "#e0e0ea" },
    "selected": { "bg": "{ink}", "fg": { "strong": "white" } },
    "selected hover": { "bg": "#33334f" },
    "focus": { "border": { "line": "{cobalt}" } }
  }
}
```

The states are `hover`, `pressed`, `focus`, `selected`, `invalid` and `disabled`. An entry can change `bg`, `fg`, `border` and `outline`. They apply by themselves.

If several states are active, every entry applies whose states are all active. Where two set the same value, the one that names more states wins, then the one that comes later in the list above. The order in the file does not matter. Two more rules, the same on every platform:

- A pressed element also counts as hovered. Without an entry for `pressed` it looks as while hovered.
- A disabled element is neither hovered nor pressed.

With `$extends`, states are taken over, except those that set a `bg` if the surface has a `bg` of its own: they belong to the old background. `check` names states that are missing on one of the surfaces an action stands for.

`hover` and `states.hover` exclude each other. `states.hover` reacts wherever the surface is used, so use it for buttons and the like. For a card with rows in it, use `hover`: only the rows that ask for it react.

**The focus ring** is drawn around the element, on the surface behind it. Its colour is the `outline` of the element's own surface, else the one of the surface around it, else the default text colour of the surface around it. Usually it is enough to set `outline` on the surfaces that buttons lie on.

### Modes

Mode names are free. Add as many as needed, for example `high-contrast` or one per customer. Besides its surfaces, a mode can have:

| Key | Meaning |
|---|---|
| `$extends` | Start from another mode and write only what differs |
| `$palette` | Other values for palette names, in this mode only |
| `$scheme` | `light` or `dark`: tells browsers and apps how to draw scrollbars and status bars. Default: `dark` for a mode called `dark`, else `light` |
| `$shadow` | Shadows for all surfaces of this mode. A surface can override single ones |
| `$distinct` | Pairs that must stay distinguishable, e.g. `[["fg-success", "fg-error"], ["bg-success-soft", "bg-error-soft"]]`. `check` simulates red, green and blue blindness and warns when a pair looks alike |

A colour-blind mode that only swaps two colours:

```json
"colorblind": {
  "$extends": "light",
  "$palette": { "green": "#0067a8", "red": "#b84a00" },
  "$distinct": [["fg-success", "fg-error"]]
}
```

`$distinct` is a rough check. Status should never depend on colour alone: add an icon or text.

If a mode leaves out a surface, the values of another mode are used and `check` says so. The first surface is the starting point when an element has no surface around it.

If hovering should also change the text, let `hover` name another surface. The element then behaves like that surface while hovered or pressed, including everything inside.

### Shadows

A shadow falls on what is behind an element. So the **surrounding** surface decides what it looks like, and the element only says how far it is lifted:

```json
"light": {
  "$shadow": {
    "raised": { "y": 2, "blur": 8, "color": "{ink/10%}" },
    "floating": [{ "y": 2, "blur": 6, "color": "{ink/10%}" }, { "y": 16, "blur": 40, "color": "{ink/20%}" }]
  },
  "contrast-primary": { "bg": "{ink}", "shadow": { "raised": "none" } }
}
```

Names are free. A layer has `x`, `y`, `blur`, `spread` (default 0) and `color`, with the meaning of CSS `box-shadow`. The first layer is on top. `"none"` means no shadow on purpose.

### Opacity steps

Two ways, depending on who decides. In the theme, `"{ink/30%}"` works wherever a colour does. In the UI, a role can be used at part of its strength, see [PLATFORMS.md](PLATFORMS.md). `check` includes the first kind in its contrast values, but cannot see the second. It cannot know what lies behind a translucent surface either: it tries black and white and reports the worse one.

## Adapters

An adapter turns the normal form from `scripts/theme.mjs` into code for a platform. It needs a way to pass a value down the UI tree:

| Platform | Mechanism | Status |
|---|---|---|
| CSS, Tailwind v4 | custom properties | included |
| SwiftUI | environment | included |
| Jetpack Compose | `CompositionLocal` | included |
| Figma | a variable mode per surface, set on a frame | included, colours only |
| Penpot | none per board, the surface is part of the token name | included, colours only |
| Flutter | `InheritedWidget` | not built |
| React Native | context | not built |

Pass down the surface **name** and look colours up late, so that a mode change works. An adapter conforms when it passes every case in `conformance.json`. For states, the included native adapters prepare every combination as a complete surface and only choose its name at runtime.
