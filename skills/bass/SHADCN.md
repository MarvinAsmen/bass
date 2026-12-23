# BASS in a shadcn/ui project

This page is all you need to build UI here. The class names below are complete, so there is no need to open the theme file, SPEC.md or the generated `bass.*` files, or to look at every mode. A class that is right in one mode is right in all of them.

The project keeps shadcn/ui's class names. Do not rename them and do not add `fg-` classes. `bass.shadcn.css` connects them with the theme:

| In the component | Means |
|---|---|
| `bg-card`, `bg-primary`, `bg-primary/90` | the surface |
| `text-foreground`, `text-<surface>-foreground` | the default text of the surface it is **on** |
| `text-muted-foreground`, `text-primary`, `text-destructive` | the roles `muted`, `primary`, `destructive` on that surface |
| `text-success`, `text-warning`, … | the status roles, if the project has such colours |
| `border-border`, `border-input`, `ring-ring` | the border roles on that surface |
| `bg-action-primary` | the main button, if the theme has this action: like `bg-primary`, but another surface where `primary` would vanish. For hover add `hover:opacity-90` |
| `var(--primary)` | the colour from the palette, as before |

So `text-muted-foreground` is right on every surface. There is no need for `text-primary-foreground/70` on a filled card, and the same component can be put on any surface.

## When you write components

- Every element with its own background is a surface and needs one of the theme's `bg-` classes. `bg-card/90` counts from 50 % up.
- On a filled surface, `<Button>` in the same colour is invisible. If the button component uses `bg-action-primary` this is solved, otherwise pick another variant.
- A new surface resets the text colour. If an element with its own background should stay quiet, say so: `bg-muted text-muted-foreground`.
- A tint below 50 %, such as `bg-muted/30`, is not a surface: text on it keeps the colours of what is around it.
- Remove `dark:` colours when you touch a component and put the value into the theme instead. `dark:bg-destructive/60` becomes a darker `destructive` in the mode `dark`.
- When done, run `bass lint <theme> <changed files>` once, together with the project's own checks.
