# Using the generated files

| Target | Writes | Needs |
|---|---|---|
| `css` | `bass.css` | |
| `tailwind` | `bass.tailwind.css`, `bass.merge.js` | Tailwind v4 |
| `swiftui` | `Bass.swift`, `Bass.xcassets` | iOS 17, macOS 14 |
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

**Disabled.** BASS has no automatic look for it. Use a quiet surface with a role such as `fg-disabled`. Compose has `enabled = false`; in SwiftUI read `@Environment(\.isEnabled)`.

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
- Tailwind: the border roles also work as `divide-<role>`, `ring-<role>` and `outline-<role>`, with `/50` too. The width comes from Tailwind: `ring-2 ring-<role>`. Rings and theme shadows can be combined.
- The Tailwind output keeps all `bg-`, `fg-` and `border-` classes of the theme, so names built at runtime work. Variants such as `hover:bg-${name}` still need `@source inline(...)`.

## SwiftUI

```swift
.surface(_ surface: BassSurface, in: Shape = Rectangle(), hoverable: Bool = false, shadow: BassShadow? = nil, ignoresSafeArea: Edge.Set = [])
.buttonStyle(.bassSurface(_ surface: BassSurface?, in: Shape, shadow: BassShadow? = nil))   // nil: no fill, only press feedback
.environment(\.bassMode, String?)   // nil follows the system
```

- For the outermost surface of a screen use `.surface(.page, ignoresSafeArea: .all)`. Sheets open their own surface; fill them with `.presentationBackground { Color.clear.surface(.page) }`.
- Put a border before the surface, so that it takes the inner colours: `.overlay(shape.stroke(.borderSubtle)).surface(.card, in: shape)`.
- Where Swift cannot infer the type, write it out: `.tint(BassStyle.fgBrand)`, `on ? BassStyle.fgBrand : .fgMuted`, and `AnyShapeStyle(BassStyle.fgBrand)` to store one in a property.
- For the status bar, use `.preferredColorScheme(Bass.isDark(mode) ? .dark : .light)`.

## Compose

```kotlin
BassSurface(
    surface: BassSurfaceName? = null, modifier: Modifier, shape: Shape = RectangleShape, onClick: (() -> Unit)? = null,
    hoverable: Boolean = onClick != null, contentAlignment: Alignment = Alignment.TopStart, border: (@Composable () -> Color)? = null,
    borderWidth: Dp = 1.dp, role: Role? = Role.Button, shadow: BassShadowName? = null, enabled: Boolean = true) { }
LocalBassMode provides (String?)     // null follows the system
```

- Do not use Material's `Button` or `Card` for surfaces, they bring their own colours. Text selection does too: provide `LocalTextSelectionColors`.
- `Modifier.border(..., BassBorder.x)` on a `BassSurface` is read outside and takes the outer colour. Use the `border` parameter.
- For tabs, switches and check rows pass `role = Role.Tab` and so on, and add `Modifier.semantics { selected = … }`.
- For status bar icons, use `Bass.isDark(mode)`.

- Shadows need Compose 1.9 or later. The file only uses them if the theme has some.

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
