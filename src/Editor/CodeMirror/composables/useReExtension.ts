// import type { StateEffect, StateField } from "@codemirror/state";
// import {
//   Decoration,
//   ViewUpdate,
//   type DecorationSet,
//   type EditorView,
//   type PluginValue,
//   ViewPlugin,
// } from "@codemirror/view";
// import { parseResult } from "./markwhenField";
// import type { Timeline } from "@markwhen/parser";
// import { mapUrls, toArray } from "@markwhen/parser";
// import { DateTime } from "luxon";
// import { ReLinkWidget } from "../utilities/ReLinkWidget";

// const linksFromMarkwhen = (mw: Timeline, username: string): DecorationSet => {
//   const urls = mapUrls(toArray(mw.events, DateTime.now()));
//   return Decoration.set(
//     urls
//       .map((url) =>
//         Decoration.widget({
//           widget: new ReLinkWidget(`${username}/${url.url}`),
//           side: 1,
//         }).range(url.node.value.textRanges.datePart.to + 1)
//       )
//       .sort((a, b) => a.from - b.from)
//   );
// };

// export const useReExtension = () => {
//   class RePlugin implements PluginValue {
//     links: DecorationSet;

//     constructor(view: EditorView) {
//       this.links = Decoration.none;
//     }

//     update(update: ViewUpdate): void {
//       if (update.docChanged) {
//         this.links = this.links.map(update.changes);
//       } else {
//         for (const tr of update.transactions) {
//           for (const effect of tr.effects) {
//             if (effect.is(parseResult)) {
//               if (
//                 typeof effect.value.header?.re !== "undefined" &&
//                 !!username
//               ) {
//                 this.links = linksFromMarkwhen(effect.value, username);
//               } else {
//                 this.links = Decoration.none;
//               }
//             }
//           }
//         }
//       }
//     }
//   }
//   return ViewPlugin.fromClass(RePlugin, {
//     decorations: (p) => p.links,
//   });
// };
