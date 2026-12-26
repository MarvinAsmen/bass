# Using the generated files

| Target | Writes | Needs |
|---|---|---|
| `css` | `bass.css` | |
| `tailwind` | `bass.tailwind.css`, `bass.merge.js` (with types) | Tailwind v4 |
| `shadcn` | `bass.shadcn.css`, in addition to `tailwind` | shadcn/ui on Tailwind v4 |
| `swiftui` | `Bass.swift`, `Bass.xcassets` | iOS 17, macOS 14 |
| `agents` | `bass.md`, names and descriptions for coding agents | |
| `compose` | `Bass.kt`, and `values/bass.xml`, `values-night/bass.xml` in `res` | Material 3 |

Names from the theme are the same everywhere. Swift and Kotlin use camel case: `base-primary` becomes `basePrimary`.

| | Web | SwiftUI | Compose |
|---|---|---|---|
| Open a surface | `bg-card` | `.surface(.card, in: shape)` | `BassSurface(BassSurfaces.card, shape = shape) { }` |
| Text or icon colour | `fg-muted` | `.foregroundStyle(.fgMuted)` | `color = BassFg.muted` |
| Border colour | `border-subtle` | `.borderSubtle` | `border = { BassBorder.subtle }` |
| Fixed colour | `fg-fixed-red` | `.fixedRed` | `BassFixed.red` |
| Shadow | `shadow-raised` | `.surface(.card, in: shape, shadow: .raised)` | `BassSurface(…, shadow = BassShadows.raised)` |
| Role at 30 % | `fg-muted/30`, `border-subtle/30` (Tailwind) | `.fgMuted.opacity(0.3)` | `BassFg.muted.copy(alpha = 0.3f)` |
| Button | `bg-action-primary hoverable focus-ring` | `.buttonStyle(.bassSurface(.actionPrimary, in: Capsule()))` | `BassSurface(BassSurfaces.actionPrimary, shape = CircleShape, onClick = { })` |
| List row that reacts to press | `hoverable` | `.buttonStyle(.bassSurface(nil))` | `BassSurface(onClick = { })` |
| Surface by name from data | `` `bg-${name}` `` | `BassSurface(name: name)` | `BassSurfaceName(name)` |
| Switch the mode | `data-theme="dark"` on `<html>` | `.environment(\.bassMode, "dark")` | `CompositionLocalProvider(LocalBassMode provides "dark")` |
| All modes, dark or not | `--bass-mode`, `color-scheme` | `Bass.modes`, `Bass.isDark(mode)` | `Bass.modes`, `Bass.isDark(mode)` |
| Ring in the surrounding colour | `ring-outer` | `.surfaceBackground`, outside `.surface` | `Bass.surfaceBackground`, outside `BassSurface` |

**Modes.** Without an explicit choice, `light` and `dark` follow the system on every platform. Any other mode has to be set. Store the user's choice yourself, and on the web set `data-theme` before the first paint.

**States.** If the theme has [`states`](SPEC.md#states), they apply by themselves:

| | Web | SwiftUI | Compose |
|---|---|---|---|
| Button | `bg-action-primary focus-ring` | `.buttonSurface(.actionPrimary, in: shape)` | `BassSurface(BassSurfaces.actionPrimary, shape = shape, onClick = { })` |
| Text field | `bg-action-field focus-ring` on the input, or on the box directly around it | `TextField(…).fieldSurface(.actionField, in: shape)` | `BassSurface(…, interaction = source)` around the field, with the same `interactionSource = source` on the field |
| `hover`, `pressed`, `focus` | by themselves | by themselves | by themselves |
| `selected` | `aria-selected`, `aria-checked`, `aria-pressed` (each `="true"`), `aria-current`, `data-state="active"` (also `checked`, `on`), `:checked` | `selected: true` | `selected = true` |
| `invalid` | `aria-invalid="true"` | `invalid: true` | `invalid = true` |
| `disabled` | `disabled`, `aria-disabled="true"` | `.disabled(true)` | `enabled = false` |

Screen readers hear about `selected` too. On Android, report `invalid` on the text field itself with `Modifier.semantics { error("…") }`.

**Fading.** Compose fades by itself. On the web, add `transition: background-color .15s, border-color .15s, color .15s` (Tailwind: `transition-colors`). In SwiftUI, change your own states with `withAnimation { selected = true }`. Hover and press switch at once there.

**Disabled without states.** Use a quiet surface with a role such as `fg-disabled`. Compose has `enabled = false`; in SwiftUI read `@Environment(\.isEnabled)`.

**Animated gradient.** Move the gradient, not its colours. These work with whatever gradient the surface has:

```css
.drift { background-size: 200% 100%; animation: drift 3s ease-in-out infinite alternate; }
@keyframes drift { to { background-position: 100% 0; } }
```

```swift
struct Drift: View {                     // use as .background { Drift() } on the label, then .clipShape(...) and .surface(...)
    @Environment(\.self) private var env
    @State private var moved = false
    var body: some View {
        GeometryReader { area in
            let size = CGSize(width: area.size.width * 2, height: area.size.height)
            Rectangle().fill(Bass.values(env.bassSurface, env).background.style(size: size))
                .frame(width: size.width).offset(x: moved ? -area.size.width : 0)
        }
        .onAppear { withAnimation(.easeInOut(duration: 3).repeatForever(autoreverses: true)) { moved = true } }
    }
}
```

```kotlin
@Composable
fun Modifier.drift(): Modifier {         // use inside the BassSurface
    val brush = Bass.current.background.brush
    val moved by rememberInfiniteTransition().animateFloat(0f, 1f, infiniteRepeatable(tween(3000), RepeatMode.Reverse))
    // The brush takes the size of the drawing area. drawRect(brush, size = ...) would show one flat colour.
    return drawBehind { inset(-moved * size.width, 0f, (moved - 1) * size.width, 0f) { drawRect(brush) } }
}
```

In `Drift`, `env.bassSurface` is only set inside a surface, so apply `.surface` after it. Respect the system's reduced motion setting. Single colours are available as `var(--bass-<surface>--stop-1)` and `background.colors`.

**Shadows.** The surrounding surface decides their look. Do not clip the element itself from outside, that cuts the shadow off: clip its content instead. In the native apps shadows are also drawn behind the element, so a translucent surface shows them through.

## Web

- Plain CSS has no `/30`. Use `color-mix(in srgb, var(--bass-fg-muted) 30%, transparent)`.

- `bg-action-*`, `shadow-*`, `ring-outer` and `focus-ring` use CSS style queries (Firefox 151 or later). In older browsers a button still gets the right background and default text for the surface it is on. What differs there: other roles inside it show the default text, a button inside a button takes the colours of the outer one, and shadows and `ring-outer` look as on the first surface.
- States: a surface directly around an `<input>`, `<textarea>` or `<select>` takes over its state. So `<label class="bg-action-chip"><input type="radio"> Small</label>` looks selected when the radio button is. If the box draws the focus ring, remove the one of the input with `outline: none`.
- States do not need `hoverable`. A class such as `hover:bg-card` still wins over them. In browsers without style queries, `bg-action-*` does not show its states.
- Tailwind: the border roles also work as `divide-<role>`, `ring-<role>` and `outline-<role>`, with `/50` too. The width comes from Tailwind: `ring-2 ring-<role>`. Rings and theme shadows can be combined.
- Tailwind: `bg-card/90` opens the surface `card` and draws its colour at 90 %. This works from 50 % up. Below that, what lies behind counts more, so the element keeps the colours around it. For a gradient the step has no effect.
- Modes are switched with `data-theme`. If the project already uses classes such as `dark`, set `"switch": "class"` in the outputs. The system setting is then up to the project's own switch.
- Use the roles in your code, not variables of a single surface such as `--bass-card--fg-muted`: they are only written where they differ. `"full": true` in the outputs writes all of them.
- The Tailwind output keeps all `bg-`, `fg-` and `border-` classes of the theme, so names built at runtime work. Variants such as `hover:bg-${name}` still need `@source inline(...)`.

### shadcn/ui

See [SHADCN.md](SHADCN.md).

## SwiftUI

```swift
.surface(_ surface: BassSurface, in: Shape = Rectangle(), hoverable: Bool = false, shadow: BassShadow? = nil, ignoresSafeArea: Edge.Set = [])
.buttonStyle(.bassSurface(_ surface: BassSurface?, in: Shape, shadow: BassShadow? = nil))   // nil: no fill, only press feedback
.environment(\.bassMode, String?)   // nil follows the system
.onSurface(_ surface: BassSurface)   // only tells the content, something else draws the background
.buttonSurface(_ surface: BassSurface, in: Shape, selected: Bool = false, shadow: BassShadow? = nil)   // these three: only if the theme has states or outline
.fieldSurface(_ surface: BassSurface, in: Shape, invalid: Bool = false)
.surface(_ surface: BassSurface, in: Shape, states: Set<BassState>, shadow: BassShadow? = nil)   // for anything else, e.g. a selected row
BassSurface.card.container           // background of a surface as a style or view, e.g. for .listRowBackground
```

- `.buttonSurface` also draws the focus ring. With `.buttonStyle(.bassSurface(…, in: shape, selected: true))` all states but `focus` work, because SwiftUI does not tell a style about it.
- In `.fieldSurface`, SwiftUI's placeholder and cursor are light on a dark surface. With `.surface` around a text field they are not, unless `"native": true` is set.
- For the outermost surface of a screen use `.surface(.page, ignoresSafeArea: .all)`. Sheets open their own surface; fill them with `.presentationBackground { Color.clear.surface(.page) }`.
- Put a border before the surface, so that it takes the inner colours: `.overlay(shape.stroke(.borderSubtle)).surface(.card, in: shape)`.
- Where Swift cannot infer the type, write it out: `.tint(BassStyle.fgBrand)`, `on ? BassStyle.fgBrand : .fgMuted`, and `AnyShapeStyle(BassStyle.fgBrand)` to store one in a property.
- For the status bar, use `.preferredColorScheme(Bass.isDark(mode) ? .dark : .light)`.
- A list row is drawn by the list: `Row().onSurface(.card).listRowBackground(BassSurface.card.container)`. The same goes for `.glassEffect`.
- The file needs Swift 6.1 (Xcode 16.3) or later. In a Swift package that other modules import, set `"access": "public"` in the outputs.

With `"native": true`, SwiftUI's own colours follow the surface: `.secondary` becomes the role `muted`, `.tertiary` the role `faint`, the tint of buttons, links and switches the role `tint` (or `accent`, `primary`), and colours such as `Color.primary` and separators switch to light or dark.

- Directly on a `Text`, SwiftUI ignores the role: `Text("…").foregroundStyle(.secondary)` is always half of the default text. Write `.fgMuted` there.
- `Color(.secondaryLabel)` and `Color.secondary` only know light and dark, not the surface. Use `.fgMuted`.
- A switch has a white knob. If `tint` is white on a surface, give the switch its own `.tint`.

With `"live": true`, `.bassPalette(["tint": color])` replaces colours of the palette for everything inside, for example with the user's own. Text on them stays as the theme says, so replace that colour too, such as `on-tint`.

## Compose

```kotlin
BassSurface(
    surface: BassSurfaceName? = null, modifier: Modifier, shape: Shape = RectangleShape, onClick: (() -> Unit)? = null,
    hoverable: Boolean = onClick != null, contentAlignment: Alignment = Alignment.TopStart, border: (@Composable () -> Color)? = null,
    borderWidth: Dp = 1.dp, role: Role? = Role.Button, shadow: BassShadowName? = null, enabled: Boolean = true,
    selected: Boolean = false, invalid: Boolean = false, interaction: MutableInteractionSource? = null, fade: Int = 150) { }   // this line: only if the theme has states or outline
LocalBassMode provides (String?)     // null follows the system
```

- `BassOn(surface) { }` tells the content which surface it is on without drawing one, and `BassSurfaces.x.container` and `.content` are the colours of a surface. Use them for components that draw their background themselves.
- With `"material": true` in the outputs, Material components follow the surface too, see below. Without it, do not use Material's `Button` or `Card` for surfaces, they bring their own colours. Text selection does too: provide `LocalTextSelectionColors`.
- `Modifier.border(..., BassBorder.x)` on a `BassSurface` is read outside and takes the outer colour. Use the `border` parameter.
- For tabs, switches and check rows pass `role = Role.Tab` and so on, and add `Modifier.semantics { selected = … }`. With `selected = true` on `BassSurface` this is done for you.
- A surface with a `hover` or `pressed` state shows that instead of a ripple. Changes of state fade: background, border and normal text. `fade = 0` turns this off. Gradients switch at once.
- The focus ring is drawn outside the surface. Leave 4 dp around it and do not clip the parent.
- For status bar icons, use `Bass.isDark(mode)`.

- Shadows need Compose 1.9 or later. The file only uses them if the theme has some.

### Material 3

For `"material": true`, as set by `bass init --material`. Every surface then gives `MaterialTheme.colorScheme` the colours that belong on it. Buttons, lists, text fields and your own components adapt without a change.

```kotlin
BassTheme(mode = "dark") { }                                     // once, at the top. Without a mode, light and dark follow the system
BassTheme(mode = "dark", colorScheme = dynamicDarkColorScheme(context)) { }   // the user's own colours; roles and buttons still follow the surface

BassSurface(BassSurfaces.primary) {
    Text("Less important", color = MaterialTheme.colorScheme.onSurfaceVariant)   // the same as BassFg.muted
    Button(onClick = { }) { Text("Stands out here too") }
}
Card(colors = CardDefaults.cardColors(containerColor = BassSurfaces.surface.container)) { BassOn(BassSurfaces.surface) { } }
```

- Inside a surface, `colorScheme.surface` is that surface. A `Card` or `Surface` that takes its colour from there blends in. To keep its own colour, name the surface as in the last line.
- `onSurface` is the default text, `onSurfaceVariant` the role `muted`, `outline` the border, and `primary` the action `primary`. `secondary`, `tertiary` and `error` are the roles with these names.
- Containers of the page, such as `surfaceVariant`, stay as they are if the text of the surface is readable on them. Otherwise they become the surface's own colour. Pairs such as `primaryContainer` and `onPrimaryContainer` never change.
- Text on a container must be its partner: `onPrimaryContainer` on `primaryContainer`, not `onBackground`. If a design needs another one, make it a surface of its own.
- Change the mode with `BassTheme`. `LocalBassMode` alone does not reach components outside a surface.

## Start window

The system draws a window before the app's first frame. BASS writes its colour, taken from the first surface of the theme, but the app has to use it. Otherwise it flashes white in dark mode.

**iOS.** Add the generated `Bass.xcassets` to the target and set this in the Info.plist:

```xml
<key>UILaunchScreen</key>
<dict><key>UIColorName</key><string>BassLaunch</string></dict>
```

With `GENERATE_INFOPLIST_FILE = YES`, put it in a small plist outside the synchronized source folder, point `INFOPLIST_FILE` to it and remove `INFOPLIST_KEY_UILaunchScreen_Generation`.

**Android.** Build with `res` set to the resource folder (`--res app/src/main/res`) and use the colour in the activity's theme:

```xml
<style name="Launch" parent="@android:style/Theme.Material.Light.NoActionBar">
    <item name="android:windowBackground">@color/bass_launch</item>
</style>
```

Repeat the style in `values-night` with the parent `@android:style/Theme.Material.NoActionBar`. Otherwise system menus, such as Copy and Paste, stay white in dark mode.

The start window follows the **system**, light or dark. If the user picked another mode inside the app, Android 12 and later can remember it: call `splashScreen.setSplashScreenTheme(R.style.…)` with a style that uses `@color/bass_launch_<mode>`. iOS and older Android versions offer nothing for this.
