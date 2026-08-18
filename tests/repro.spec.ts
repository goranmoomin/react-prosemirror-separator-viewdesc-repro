import { expect, test, type Page } from "@playwright/test";

// SeparatorHackView renders an img.ProseMirror-separator after a trailing
// contenteditable=false atom on Chrome/Safari, but the early return after
// setShouldRender(true) means the TrailingHackViewDesc registration below it
// never runs: the image stays an unmapped DOM island.
//
// User-visible consequence: with the caret at the end of the first
// paragraph (between the atom and the separator image), ArrowRight is
// swallowed. prosemirror-view's skipIgnoredNodes only skips zero-size DOM
// that carries a view desc, so the desc-less image is treated as real
// content: the browser spends the keypress crossing it, the document
// selection never changes, and the user needs two presses to reach the next
// paragraph.
//
// Stock 3.2.7: one ArrowRight leaves the selection stuck at the paragraph
// end. Patched: one ArrowRight reaches the start of "world".

function setCaret(page: Page, pos: number) {
  return page.evaluate((pos) => {
    const lab = window.__pmLab!;
    const view = lab.view!;
    view.dispatch(
      view.state.tr.setSelection(lab.TextSelection.create(view.state.doc, pos)),
    );
    view.focus();
  }, pos);
}

// Arrow-key selection reads flow through the DOM observer asynchronously,
// so wait for the state to settle on the expected caret instead of reading
// immediately. On stock the selection never arrives and the follow-up
// assertion reports the actual (stuck) caret.
async function waitForCaret(page: Page, from: number) {
  await page
    .waitForFunction(
      (expected) => window.__pmLab!.view!.state.selection.from === expected,
      from,
      { timeout: 1000 },
    )
    .catch(() => {});
}

function editorState(page: Page) {
  return page.evaluate(() => {
    const view = window.__pmLab!.view!;
    return {
      text: view.state.doc.textContent,
      from: view.state.selection.from,
      to: view.state.selection.to,
    };
  });
}

test("one ArrowRight moves the caret past the trailing atom into the next paragraph", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__pmLab?.ready === true);
  await page.waitForSelector("img.ProseMirror-separator", { state: "attached" });

  // doc(p("hello ", chip), p("world")): end of the first paragraph is pos 8,
  // start of "world" is pos 10.
  await setCaret(page, 8);
  await page.keyboard.press("ArrowRight");
  await waitForCaret(page, 10);
  expect(await editorState(page)).toEqual({
    text: "hello world",
    from: 10,
    to: 10,
  });
});

test("separator image is registered in the view desc tree", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__pmLab?.ready === true);
  // The separator renders on a second commit (setShouldRender). Wait for it
  // instead of asserting immediately.
  await page.waitForSelector("img.ProseMirror-separator", { state: "attached" });

  const result = await page.evaluate(() => {
    const img = document.querySelector("img.ProseMirror-separator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const desc = (img as any)?.pmViewDesc;
    return {
      separatorRendered: !!img,
      hasViewDesc: !!desc,
      registeredInParent: !!desc?.parent && desc.parent.children.includes(desc),
    };
  });

  expect(result.separatorRendered).toBe(true);
  expect(result.hasViewDesc).toBe(true);
  expect(result.registeredInParent).toBe(true);
});
