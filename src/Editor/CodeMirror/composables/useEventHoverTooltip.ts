import { hoverTooltip } from "@codemirror/view";
import type { StateField } from "@codemirror/state";
import { markwhenField } from "./markwhenField";

export const useEventHoverTooltip = () => {
  let mounted = false;

  const eventHover = hoverTooltip(
    (view, pos, side) => {
      const { ranges, header, parseMessages } = view.state.field(markwhenField);

      // for (const range of ranges) {
      //   if (
      //     range.type === RangeType.Tag &&
      //     pos >= range.from &&
      //     pos <= range.to
      //   ) {
      //     const headerDefinition = header[`)${range.content.tag}`];
      //     if (headerDefinition) {
      //       return {
      //         pos: range.from,
      //         end: range.to,
      //         create(view) {
      //           let dom = document.createElement("div");
      //           const th = createApp(TagHover, {
      //             tagName: range.content.tag,
      //             headerEntry: headerDefinition,
      //           });
      //           th.mount(dom);
      //           return {
      //             dom,
      //             destroy: () => {
      //               th.unmount();
      //             },
      //           };
      //         },
      //       };
      //     }
      //   }
      // }

      for (const m of parseMessages) {
        const {
          pos: [from, to],
          type,
          message,
        } = m;
        if (pos >= from && pos <= to) {
          return {
            pos: from,
            end: to,
            create(view) {
              let dom = document.createElement("div");
              const messageBox = document.createElement("p");
              messageBox.innerText = message;
              dom.appendChild(messageBox);
              return {
                dom,
              };
            },
          };
        }
      }

      return null;
    },
    { hoverTime: 200 }
  );

  return eventHover;
};
