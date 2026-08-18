# react-prosemirror separator view desc repro

Minimal reproduction for `@handlewithcare/react-prosemirror` 3.2.7:
`SeparatorHackView` renders an `img.ProseMirror-separator` after a trailing
`contenteditable=false` inline atom on Chrome/Safari, but never registers a
view desc for it.

The layout effect that would construct and register the `TrailingHackViewDesc`
sits below an early `return` in the `setShouldRender(true)` branch. On the
first pass the image has not rendered yet (`ref.current` is null); every later
pass re-enters the `setShouldRender(true); return;` branch. The registration
code is unreachable in exactly the browsers where the separator renders, so
the image stays an unmapped DOM island (`pmViewDesc` undefined, absent from
its parent desc's children), which corrupts selection code that walks the
desc tree.

User-visible consequence: prosemirror-view's `skipIgnoredNodes` only skips
zero-size DOM that carries a view desc, so the desc-less image is treated as
real content. With the caret at the end of the paragraph (between the atom
and the image), ArrowRight is swallowed: the browser spends the keypress
crossing the image, the document selection never changes, and the user needs
two presses to reach the next paragraph.

The proposed fix (in `patches/`) removes the early return so the effect falls
through to the desc registration once the image is mounted.

## Reproduce

Requires Playwright browsers (`pnpm exec playwright install chromium webkit`
if missing). The tests drive real Chromium and WebKit -- the separator hack
is gated to Chrome/Safari -- via a Vite dev server and assert through
`window.__pmLab`, in the style of an editor lab harness.

Two tests: a user-level one (real ArrowRight at the paragraph end: one press
must reach the next paragraph) and a diagnosis-level one (the separator image
must carry a registered view desc).

```sh
pnpm install
pnpm test          # RED: ArrowRight swallowed; separator has no view desc
pnpm run patch     # apply patches/ via pnpm patchedDependencies + reinstall
pnpm test          # GREEN: one ArrowRight reaches "world"; desc registered
pnpm run unpatch   # back to stock
```

## Manual testing

`pnpm dev`, open http://127.0.0.1:5301, put the caret at the end of the first
line and press ArrowRight. Restart the dev server after `pnpm run patch` /
`pnpm run unpatch`: Vite pre-bundles the dependency at server startup, so a
live server keeps serving the pre-toggle build. To check which build the page
runs, evaluate `document.querySelector("img.ProseMirror-separator").pmViewDesc`
in the devtools console: `undefined` means stock, an object means patched.
