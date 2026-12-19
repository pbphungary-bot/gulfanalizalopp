# Animation lab (not part of the app)

`chip-shot-rig.html` is a self-contained 3D viewer of a golfer playing a chip shot (WebGL 2, no outside libraries).
Cameras: face-on, down the line, three-quarter, grip. Right or left handed, slow motion, skeleton, body-line and club-path overlays.

- **Not in the app.** Nothing in `src` imports this folder, so Expo does not bundle it. Open the file in a browser to view it.
- **Origin:** the owner's "Chip shot rig" artifact (published 2026-12-14 from a separate chat). Only the finished figure and solved frames are stored here; the program that generated them is not in this repository.
- **Source of truth while we work on it:** the claude.ai artifact (https://claude.ai/artifact/MQu3Nnd1DgcJJAABJfGV8q); this file is a saved copy so it cannot get lost.
- **Plan:** improve it here (overlays, captions, cameras, new motions), then, when the owner says it is ready, show it inside drill cards in a web view (needs `react-native-webview`, so one `npm install`). Privacy rule: bundled in the app, no network.
