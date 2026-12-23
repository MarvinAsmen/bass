# Changelog

## 0.2.0

Existing themes work without changes. Run `bass build` again to get the new output.

**Added**
- A surface can build on another one: `"card": { "$extends": "page", "bg": "#f7f7fb" }`.
- `bass check <theme> <folder>` shows the warnings that matter for your code and counts the rest.
- Tailwind: border roles work as `divide-*`, `ring-*` and `outline-*`.
- `lint` reads whole folders and knows `divide-*` and `ring-*`.

**Changed**
- `check` shows problems first and all gaps of a surface in one line.
- In browsers without style queries, buttons take the colours for the surface they are on, not for the first one.

**Fixed**
- Web: the first colour of a translucent gradient was also drawn behind it.
- Tailwind: theme shadows and Tailwind rings replaced each other.

## 0.1.0

First version.
