import {
  EditorView,
  tooltips,
  keymap,
  ViewUpdate,
  BlockInfo,
  ViewPlugin,
  scrollPastEnd,
  drawSelection,
} from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { useCheckboxExtension } from "./useCheckboxExtension";
import { useColorPickerExtension } from "./useColorPickerExtension";
import { useEventHoverTooltip } from "./useEventHoverTooltip";
import { useDetailExtension } from "./useDetailExtension";
import { useFoldingService } from "./useFoldingService";
import {
  EditorState,
  Prec,
  type Extension,
  type StateEffect,
  type StateField,
} from "@codemirror/state";
import { useAutoComplete } from "./useAutoComplete";
import {
  acceptCompletion,
  closeBrackets,
  closeBracketsKeymap,
} from "@codemirror/autocomplete";
import { defaultKeymap, historyKeymap } from "@codemirror/commands";
import { codeFolding, foldGutter } from "@codemirror/language";
import { history } from "@codemirror/commands";
import { downCaret, rightCaret } from "../utilities/icons";
import { createDocumentExtensions, markwhenField, parseResult } from "@markwhen/editor";
import { detailPathField } from "./detailPath";
import { hoveringPathField } from "./hoveringPath";
import {
  getNode,
  type EventFinder,
} from "@/Views/ViewOrchestrator/useEventFinder";
import { useMarkwhenLanuage } from "./useMarkwhenLanguage";
import { getter } from "./useNodeRanges";
import { useEventGutters } from "./useEventGutters";
import { showFoldButtons, showingFoldButtons } from "./useFoldButtons";
import { rangeInText } from "@/EditorOrchestrator/usePageAdjustedRanges";
import { acceptedFileTypes, useUpload } from "@/AppServices/mediaUpload";
import type { EventMap } from "@/Markwhen/eventMapStore";
import type { Ref } from "vue";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import type { useImports } from "@/Pages/composables/useImports";
import type { useTags } from "@/Pages/composables/useTags";
import { useImportsExtension } from "./useImportsExtension";
import type { ColorMap } from "@/Pages/composables/useColors";
import type { Storager } from "@/Storage/Storager";
import type { useCollab } from "@/Pages/composables/useCollab";
import type { Keyboard } from "@/Settings/settings.types";
import { vscodeKeymap } from "@replit/codemirror-vscode-keymap";
import { emacs } from "@replit/codemirror-emacs";
import { vim } from "@replit/codemirror-vim";
import type { OnOptionsMenu } from "@/Pages/composables/useOptionsMenu";
import { useInlineImagesExtension } from "./useInlineImagesExtension";
import { useCompartments } from "./useCompartments";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useLinksExtension } from "./useLinksExtension";
import type { InsertionInformation } from "@/Pages/composables/useProvidePage";
import { useEventLines } from "./useEventLines";
import { type EventMap as NodeRangesEventMap } from "./useNodeRanges";
import { useOldFold } from "./useOldFold";
import { parse, type ParseResult, type Range } from "@markwhen/parser";
import { parseWithWorker } from "@/Markwhen/composables/useParserWorker";
import { indentedLineWrap } from "./lineWrapping";
import { useStorageSyncExtension } from "./useStorageSyncExtension";
import { getOptionalDocumentEditorProvider } from "@/Documents/documentHost";

const debugIncrementalEnabled = () => {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem("mwDebugIncremental") === "true";
  } catch {
    return false;
  }
};

const scheduleIdle =
  typeof requestIdleCallback !== "undefined"
    ? requestIdleCallback
    : (cb: IdleRequestCallback) =>
        setTimeout(
          () =>
            cb({ didTimeout: false, timeRemaining: () => 0 } as IdleDeadline),
          0,
        );

type FlatEventRange = { path: number[]; whole: Range; definition?: Range };

const flattenEventRanges = (group: ParseResult["events"]): FlatEventRange[] => {
  const flat: FlatEventRange[] = [];
  const walk = (node: any, path: number[]) => {
    if (!node || !node.textRanges || !node.textRanges.whole) return;
    flat.push({
      path,
      whole: node.textRanges.whole,
      definition: node.textRanges.definition,
    });
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], [...path, i]);
      }
    }
  };

  if (Array.isArray(group.children)) {
    for (let i = 0; i < group.children.length; i++) {
      walk(group.children[i], [i]);
    }
  }

  return flat;
};

const rangesEqual = (a: Range[], b: Range[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const ra = a[i];
    const rb = b[i];
    if (ra.from !== rb.from || ra.to !== rb.to || ra.type !== rb.type) {
      return false;
    }
  }
  return true;
};

const diffParses = (incremental: ParseResult, full: ParseResult) => {
  const incFlat = flattenEventRanges(incremental.events);
  const fullFlat = flattenEventRanges(full.events);

  if (incFlat.length !== fullFlat.length) {
    return {
      matches: false,
      reason: "event count differs",
      sample: { incFlat: incFlat.slice(0, 5), fullFlat: fullFlat.slice(0, 5) },
    } as const;
  }

  for (let i = 0; i < incFlat.length; i++) {
    const inc = incFlat[i];
    const fullNode = fullFlat[i];
    if (
      inc.path.join(",") !== fullNode.path.join(",") ||
      inc.whole.from !== fullNode.whole.from ||
      inc.whole.to !== fullNode.whole.to
    ) {
      return {
        matches: false,
        reason: `event mismatch at index ${i}`,
        sample: { inc, full: fullNode },
      } as const;
    }
  }

  if (!rangesEqual(incremental.ranges, full.ranges)) {
    return {
      matches: false,
      reason: "ranges differ",
      sample: {
        incRanges: incremental.ranges.slice(0, 10),
        fullRanges: full.ranges.slice(0, 10),
      },
    } as const;
  }

  return { matches: true } as const;
};

export const keymapFromKeyboard = (kb: Keyboard): Extension => {
  if (kb.defaultKeymap === "default") {
    return keymap.of([
      ...defaultKeymap,
      ...historyKeymap,
      ...closeBracketsKeymap,
      {
        key: "Tab",
        run: (editor: EditorView) => {
          const result = acceptCompletion(editor);
          if (result) {
            return true;
          }
          return false;
        },
      },
      indentWithTab,
    ]);
  }
  if (kb.defaultKeymap === "vscode") {
    return keymap.of(vscodeKeymap);
  }
  return [
    kb.defaultKeymap === "vim"
      ? [
          Prec.highest(
            EditorView.theme({
              ".cm-fat-cursor": {
                position: "absolute",
                background: "rgb(161, 161, 161)",
                border: "none",
                whiteSpace: "pre",
              },
              ".dark .cm-fat-cursor": {
                position: "absolute",
                background: "rgb(229, 229, 229)",
                border: "none",
                whiteSpace: "pre",
              },
              "&:not(.cm-focused) .cm-fat-cursor": {
                background: "none",
                outline: "solid 1px rgb(80, 69, 67)",
                color: "transparent !important",
              },
            }),
          ),
          vim(),
          drawSelection(),
        ]
      : emacs(),
    keymap.of([
      ...defaultKeymap,
      ...historyKeymap,
      ...closeBracketsKeymap,
      {
        key: "Tab",
        run: (editor: EditorView) => {
          const result = acceptCompletion(editor);
          if (result) {
            return true;
          }
          return false;
        },
      },
      indentWithTab,
    ]),
  ];
};

export const useCodeMirrorExtensions = (
  nodeRanges: StateField<NodeRangesEventMap>,
  directionAndInsertionField: StateField<InsertionInformation>,
  eventFinder: EventFinder,
  eventMap: EventMap,
  hoveringEventPaths: Ref<EventPath | undefined>,
  colorMap: Ref<ColorMap>,
  imports: ReturnType<typeof useImports>,
  tags: ReturnType<typeof useTags>,
  storage: Storager,
  collab: ReturnType<typeof useCollab>,
  onOptionsMenu: OnOptionsMenu,
  choosingColor: Ref<boolean>,
  hoverEffectsEnabled: { readonly value: boolean },
  collabStartVersion?: number,
) => {
  const eventHandlers = EditorView.domEventHandlers({
    drop(event, view) {
      const images = Array.from(event.dataTransfer?.files ?? []).filter(
        (file) => !!acceptedFileTypes[file.type],
      );
      if (!images.length) return;
      const upload = useUpload();
      // Image files belong to the optional upload service. Letting CodeMirror
      // handle them as text would insert the file's binary contents locally.
      if (!upload.available || upload.status.value === "uploading") return true;
      const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
      void upload.uploadFiles(images, position ?? undefined);
      return true;
    },
  });

  const settingsStore = useSettingsStore();

  const {
    hoverGutter,
    hoverGutterEffect,
    hoverExtension,
    hoverGutterField,
    activeEvent,
    eventGutterRanges,
  } = useEventGutters(
    eventMap,
    eventFinder,
    hoveringEventPaths,
    onOptionsMenu,
    colorMap,
    choosingColor,
    hoverEffectsEnabled,
  );
  const { mw, commentExtension } = useMarkwhenLanuage();

  const compartments = useCompartments();
  const {
    keymap,
    autoComplete,
    eventSpacer,
    oldFold: olfdFoldCompartment,
  } = compartments;

  const km = keymap.of(keymapFromKeyboard(settingsStore.keyboard));
  const configuredFoldGutterExtension = foldGutter({
    markerDOM: (open: boolean) => {
      return !open ? rightCaret() : downCaret();
    },
    foldingChanged(update: ViewUpdate) {
      for (const tr of update.transactions) {
        for (let effect of tr.effects) {
          if (effect.is(parseResult)) {
            return true;
          }
        }
      }
      return false;
    },
    domEventHandlers: {
      mouseover: (view: EditorView, line: BlockInfo, event: Event) => {
        if (!hoverEffectsEnabled.value) {
          return false;
        }
        const effects: StateEffect<unknown>[] = [showFoldButtons.of(true)];
        const eventPath = getter(line.from, view.state.field(nodeRanges));
        if (eventPath) {
          const node = getNode(
            eventPath,
            view.state.field(markwhenField).events,
          );
          if (node) {
            effects.push(
              hoverGutterEffect.of({
                ...rangeInText(node),
                color: colorMap.value["default"][line.from],
              }),
            );
          }
        }
        view.dispatch({ effects });
        return false;
      },
      mouseleave: (view: EditorView, line: BlockInfo, event: Event) => {
        if (!hoverEffectsEnabled.value) {
          return false;
        }
        view.dispatch({
          effects: [showFoldButtons.of(false), hoverGutterEffect.of(undefined)],
        });
        return false;
      },
    },
  });

  const [eventLines, startAndEndSeparators, separators] =
    useEventLines(nodeRanges);
  const oldFold = useOldFold();
  const collaborationExtension =
    getOptionalDocumentEditorProvider()?.createExtension(
      storage,
      collab,
      collabStartVersion,
    );

  const stateFields = {
    markwhenField,
    oldFold: oldFold.olderThanGroups,
    mw,
    hoveringPathField,
    detailPathField,
    activeEvent,
    nodeRanges,
    directionAndInsertionField,
    showingFoldButtons,
    hoverGutterField,
    eventGutterRanges,
  };

  const markwhenPlugin = ViewPlugin.define((view: EditorView) => {
    let version = 1;
    let syncedUpToVersion = 1;
    let lastParsedResult = parse(view.state.doc);
    let lastParsedDoc = view.state.doc;

    setTimeout(() => {
      view.dispatch({ effects: parseResult.of(lastParsedResult) });
    }, 0);

    return {
      update(update: ViewUpdate) {
        if (update.docChanged) {
          version++;
          const v = version;
          const docAfterChange = update.state.doc;
          const changeJson = update.changes.toJSON();
          const prevDoc = update.startState.doc;
          const canIncremental =
            prevDoc.length === lastParsedDoc.length &&
            prevDoc.sliceString(0) === lastParsedDoc.sliceString(0);

          parseWithWorker({
            text: update.startState.doc,
            changes: update.changes,
            previousParse: canIncremental ? lastParsedResult : undefined,
          }).then((mw) => {
            if (v > syncedUpToVersion) {
              syncedUpToVersion = v;
              lastParsedResult = mw as ParseResult;
              lastParsedDoc = docAfterChange;
              update.view.dispatch({ effects: parseResult.of(mw) });
              if (debugIncrementalEnabled()) {
                scheduleIdle(() => {
                  try {
                    const full = parse(docAfterChange);
                    const diff = diffParses(mw as ParseResult, full);
                    if (!diff.matches) {
                      const stateDoc = update.view.state.doc;
                      const snippet = (pos: number) =>
                        stateDoc.sliceString(
                          Math.max(0, pos - 60),
                          Math.min(stateDoc.length, pos + 60),
                        );
                      const lineInfo = (pos: number) => {
                        const line = stateDoc.lineAt(pos);
                        return {
                          line: line.number,
                          from: line.from,
                          to: line.to,
                        };
                      };
                      console.error(
                        "[incremental-parse-debug] mismatch",
                        diff.reason,
                        {
                          sample: diff.sample,
                          changeJson,
                          prevDocLength: prevDoc.length,
                          newDocLength: stateDoc.length,
                          snippets:
                            "sample" in diff && (diff.sample as any)?.inc?.whole
                              ? {
                                  aroundInc: snippet(
                                    (diff.sample as any).inc.whole.from,
                                  ),
                                  incLine: lineInfo(
                                    (diff.sample as any).inc.whole.from,
                                  ),
                                  aroundFull: snippet(
                                    (diff.sample as any).full.whole.from,
                                  ),
                                  fullLine: lineInfo(
                                    (diff.sample as any).full.whole.from,
                                  ),
                                }
                              : undefined,
                        },
                      );
                      update.view.dispatch({ effects: parseResult.of(full) });
                    }
                  } catch (e) {
                    console.error(
                      "[incremental-parse-debug] full parse failed",
                      e,
                    );
                  }
                });
              }
            }
          });
        }
      },
    };
  });
  const extensions: Extension[] = [
    ...createDocumentExtensions("markwhen"),
    markwhenPlugin.extension,
    eventGutterRanges.extension,
    mw.extension,
    commentExtension,
    codeFolding(),
    hoverGutter,
    km,
    history(),
    EditorView.lineWrapping,
    // pageField.extension,
    useFoldingService(),
    useColorPickerExtension(),
    hoverExtension,
    useCheckboxExtension(),
    useDetailExtension(eventFinder),
    tooltips({
      position: "absolute",
    }),
    hoveringPathField.extension,
    detailPathField.extension,
    activeEvent.extension,
    nodeRanges.extension,
    useEventHoverTooltip(),
    // quickCreate(),
    directionAndInsertionField.extension,
    // useQuickInsert(directionAndInsertionField),
    autoComplete.of(useAutoComplete(tags)),
    // eventMeta(),
    eventHandlers,
    // highlightActiveLine(),
    showingFoldButtons.extension,
    closeBrackets(),
    hoverGutterField.extension,
    // useReExtension().extension,
    useImportsExtension(imports.imports).extension,
    useInlineImagesExtension(eventMap),
    scrollPastEnd(),
    // eventLines,
    eventSpacer.of(
      settingsStore.eventSpacers ? [startAndEndSeparators, separators] : [],
    ),
    useLinksExtension(),
    ...(collaborationExtension
      ? [collaborationExtension]
      : storage.type === "collab"
        ? []
        : [useStorageSyncExtension(storage)]),
    olfdFoldCompartment.of(
      settingsStore.collapseOld
        ? [oldFold.olderThanGroups.extension, oldFold.f.extension]
        : [],
    ),
    indentedLineWrap,
  ];

  return {
    compartments,
    configuredFoldGutterExtension,
    extensions,
    stateFields,
  };
};
