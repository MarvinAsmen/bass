# Changelog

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
