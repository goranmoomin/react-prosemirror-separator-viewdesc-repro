import "prosemirror-view/style/prosemirror.css";

import {
  ProseMirror,
  ProseMirrorDoc,
  reactKeys,
  useEditorEffect,
} from "@handlewithcare/react-prosemirror";
import type { NodeViewComponentProps } from "@handlewithcare/react-prosemirror";
import { Schema } from "prosemirror-model";
import { EditorState, TextSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { forwardRef } from "react";
import { createRoot } from "react-dom/client";

// Instrumentation surface in the style of prosemirror-lab's window.__pmLab:
// the spec waits on `ready` and reads editor state through `view` instead of
// sleeping or scraping the DOM blindly.
declare global {
  interface Window {
    __pmLab?: {
      ready: boolean;
      view: EditorView | null;
      // Exposed so specs can build caret selections page-side, as in the
      // prosemirror-lab fixture.
      TextSelection: typeof TextSelection;
    };
  }
}

window.__pmLab = { ready: false, view: null, TextSelection };

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: {
      group: "block",
      content: "inline*",
      toDOM: () => ["p", 0],
      parseDOM: [{ tag: "p" }],
    },
    chip: {
      group: "inline",
      inline: true,
      atom: true,
      toDOM: () => ["span", { class: "chip" }],
      parseDOM: [{ tag: "span.chip" }],
    },
    text: { group: "inline" },
  },
});

// A non-editable inline atom as the last child of a textblock: exactly the
// shape that makes SeparatorHackView render its ProseMirror-separator image
// on Chrome and Safari.
const Chip = forwardRef<HTMLSpanElement, NodeViewComponentProps>(
  function Chip(_props, ref) {
    return (
      <span ref={ref} className="chip" contentEditable={false}>
        @chip
      </span>
    );
  }
);

function CaptureView() {
  useEditorEffect((view) => {
    window.__pmLab!.view = view;
    window.__pmLab!.ready = true;
  });
  return null;
}

const state = EditorState.create({
  schema,
  doc: schema.node("doc", null, [
    schema.node("paragraph", null, [schema.text("hello "), schema.node("chip")]),
    schema.node("paragraph", null, [schema.text("world")]),
  ]),
  plugins: [reactKeys()],
});

createRoot(document.getElementById("root")!).render(
  <ProseMirror defaultState={state} nodeViewComponents={{ chip: Chip }}>
    <CaptureView />
    <ProseMirrorDoc />
  </ProseMirror>
);
