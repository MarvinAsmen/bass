# Contributing

Thank you for helping. Small fixes can go straight into a pull request. For larger changes, please open an issue first.

## Share an adapter

BASS is a concept, so it can work on any platform. Adapters for CSS, Tailwind CSS, SwiftUI and Jetpack Compose are included. Flutter and React Native are good next candidates, but any platform is welcome where a value can be passed down the UI tree.

1. Read the [rules](docs/concept.md#the-rules) and the [adapter section of the specification](skills/bass/SPEC.md#adapters).
2. Add `skills/bass/scripts/adapters/<platform>.mjs` and register it in `skills/bass/scripts/bass.mjs`. [`swiftui.mjs`](skills/bass/scripts/adapters/swiftui.mjs) is a good model.
3. Add a test that renders the cases in [`conformance.json`](skills/bass/conformance.json) and compares the colours. The adapter is finished when all of them pass.
4. Describe how to use the result in [`PLATFORMS.md`](skills/bass/PLATFORMS.md).

An agent can do most of this. Give it the [skill](skills/bass/SKILL.md) and ask for an adapter for your platform.

An adapter that is not finished yet is still useful. Open a draft pull request and say what is missing.

## One rule for every change

The designer decides. No tool may change a colour that someone has set. Warnings are fine, silent corrections are not.

## Run the tests

```bash
npm install
npm test
```

The web tests need Chrome, the SwiftUI test needs macOS with Xcode. Both are skipped when missing. `npm run test:android` runs the Compose output on a connected device or emulator, see the top of [`test/android.mjs`](test/android.mjs).

After changing `docs/bass.theme.json`, run `npm run playground`.
