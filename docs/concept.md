# The concept

[← BASS](../README.md) · [Playground](https://marvinasmen.github.io/bass/)

BASS answers one question: **which colour does this element have here?** The answer never comes from the element. It comes from the surface the element sits on.

Nothing on this page depends on a platform or language. The examples use a neutral notation.

## The problem

Most design systems name colours by job: `text-primary`, `text-muted`, `border`. That works while there is one background. On a dark card, `text-muted` is unreadable, so a second name appears: `text-muted-on-dark`. Then one for the brand colour, and all of them again for dark mode.

Now every component has to know where it is used. Whoever places it, person or agent, has to pick the right variant each time.

## The idea

A background decides which colours make sense on it and around it. White text or a white border is no use on a white card. So each background gets its own small set of colours, and the designer picks one for each job:

<p align="center">
  <img src="assets/colours.png" width="900" alt="On white, dark grey and wine red, different colours work. For each background, the designer picks one for strong, muted, accent and success text, for lines and for the button. The code is the same on all three.">
</p>

This puts the knowledge where it belongs:

- **Elements know their role.** "I am muted text."
- **Surfaces know the colours.** "On me, muted text is lavender."

```
surface: page
├─ muted text           → grey
└─ surface: contrast
   └─ muted text        → lavender
```

Both texts are identical. Their place makes the difference.

## The rules

### 1. The nearest surface decides

A surface is anything with a background: a page, a card, a button, a badge. Surfaces can be nested as deep as you like. An element always asks the closest one.

When you change a surface, everything directly on it adapts. A surface inside it keeps its own colours, because its content asks *it*.

### 2. Names describe a job, not a look

This is true for roles and for surfaces.

- **Roles** say how important something is or what it means: `strong`, `muted`, `accent`, `error`. A name such as `white` or `on-dark` already contains the answer and stops working on the next surface.
- **Surfaces** say what a background is for. A good start is a few families with steps:

| Family | Job | Steps |
|---|---|---|
| `base` | the page and what lies on it | `base-primary`, `base-secondary`, `base-tertiary` |
| `contrast` | stands out from the page, such as a header or tooltip | `contrast-primary`, `contrast-secondary` |
| `accent` | draws attention, such as a button or an offer | `accent-primary`, `accent-secondary` |
| `signal` | reports something | `signal-error`, `signal-success` |

A surface called `plum` or `dark-blue` is a look. It becomes wrong as soon as a theme gives it another colour. `contrast` stays right: dark in a light theme, light in a dark one.

All names are yours. This is advice, and BASS does not prescribe any.

### 3. The designer decides

For each surface, the theme says what each role looks like:

| Role | on `page` | on `contrast` | on `highlight` |
|---|---|---|---|
| strong text | black | white | deep blue |
| muted text | grey | lavender | slate |
| accent text | blue | yellow | crimson |
| main button | `accent` | `highlight` | `accent` |

These are free choices, not results of a formula. Tools may warn about low contrast, but they never change a value. Filling gaps automatically is possible, but only if you ask for it.

### 4. A button is a surface too

A button has a background and text on it, so it is a surface. *Which* surface depends on where it stands: a blue button is invisible on a blue card.

That is why the theme has **actions**. `action-primary` means "the surface used for the main button here". In the table above, the same button is `accent` on the page and `highlight` on `contrast`.

### 5. A state is part of the surface

A button looks different while hovered, a chip while selected, a field while something in it is wrong. That is still the same surface, so its states are listed with it. A state names only what changes, everything else stays.

The code says *that* something is selected or disabled, which it has to do anyway for screen readers. It never says what that looks like.

### 6. Nothing leaks

If a surface has no answer for a role, the role shows that surface's default text colour. It never takes a colour from further outside, because that colour was chosen for another background.

### 7. A mode is another set of answers

Surfaces are jobs, modes are looks. (In the theme file a look is called a *mode*. Users will know it as a theme.) Light, dark, high contrast, colour-blind or a customer's brand: each is a set of values for the same surfaces and roles. Components do not know that modes exist.

A mode can build on another one and change only what differs.

### 8. Shadows fall on the surface behind

A shadow is visible on what lies *behind* an element. So the surrounding surface decides what it looks like, and the element only says how far it is lifted.

### 9. Exceptions are declared

Some colours must never change, such as a logo. They are listed in the theme as fixed. Everything else that bypasses the theme can be found by a linter.

## How it differs from what you know

- **Semantic tokens** name colours by job. BASS keeps that and adds the missing part, the background.
- **Paired tokens** such as `primary` and `on-primary` also link text to a background. But the person building the UI has to choose the matching pair, and a moved component needs a new one. In BASS the element's place makes that choice.
- **Dark mode switches** change all colours at once, for the whole screen. In BASS every surface has its own set, so a dark card on a light page is nothing special.
- **Automatic contrast** calculates black or white text for a background. BASS calculates nothing, so the result can be designed.

## What it takes to implement

A platform needs one ability: passing a value down the UI tree. CSS has custom properties, SwiftUI has the environment, Compose has composition locals, and other frameworks have context or inherited widgets.

An implementation passes down the **name** of the surface and looks up the colour as late as possible. Then a mode change works without touching anything else.

The exact rules and the theme format are in the [specification](../skills/bass/SPEC.md).

Next: [Get started](getting-started.md)
