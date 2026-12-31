import {
  EditorSelection,
  EditorState,
  StateField,
  Transaction,
  type TransactionSpec,
  Compartment,
} from "@codemirror/state";
import { EditorView, scrollPastEnd } from "@codemirror/view";
import {
  createEditor,
  editorAppearanceExtension,
  setEditorAppearance,
} from "@markwhen/editor";
import { createTableExtension } from "@markwhen/codemirror-tables";
import {
  type Ref,
  nextTick,
  ref,
  markRaw,
  shallowRef,
  watch,
  type ComputedRef,
  unref,
  type ShallowRef,
} from "vue";
import {
  foldAll,
  foldEffect,
  unfoldAll,
  LanguageDescription,
  LanguageSupport,
  syntaxHighlighting,
  codeFolding,
  foldGutter,
} from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { DateTime, Duration, Interval, type DurationLikeObject } from "luxon";
import { addHttpIfNeeded } from "@/utilities/html";
import {
  Event,
  toDateRange,
  type DateRange,
  type DateFormat,
  type Timeline,
  RELATIVE_TIME_REGEX,
  RelativeDate,
  getLast,
  type DateRangeIso,
  type Eventy,
  EventGroup,
  iter,
  type ParseResult,
  formatEventDateRange,
} from "@markwhen/parser";
import { todayRange, type EventCreationParams } from "@/NewEvent/newEventStore";
import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import {
  type DisplayScale,
  dateRangeToString,
  dateTimeToString,
} from "@/Markwhen/utilities/dateTimeUtilities";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { isEvent } from "@markwhen/parser";
import {
  keymapFromKeyboard,
  useCodeMirrorExtensions,
} from "./useCodeMirrorExtensions";
import type { Page } from "@/Pages/src/Page";
import type { EventDetail } from "@/EventDetail/eventDetailStore";
import { detailPathEffect } from "./detailPath";
import type { EventMap } from "@/Markwhen/eventMapStore";
import type { Panels } from "@/Panels/panelStore";
import type { useImports } from "@/Pages/composables/useImports";
import type { useTags } from "@/Pages/composables/useTags";
import type { ColorMap } from "@/Pages/composables/useColors";
import type { useCollab } from "@/Pages/composables/useCollab";
import type { useOptionsMenu } from "@/Pages/composables/useOptionsMenu";
import type {
  Direction,
  InsertionInformation,
} from "@/Pages/composables/useProvidePage";
import { parseResult, markwhenField } from "./markwhenField";
import { indexOfFirstNode } from "./useInsertionIndexField";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useNodeRanges } from "./useNodeRanges";
import { useEventLines } from "./useEventLines";
import { hoveringPathEffect } from "./hoveringPath";
import { useOldFold } from "./useOldFold";
import { createInkMdeMarkdownExtensions } from "../inkMde/inkMdeExtensions";
import { history } from "@codemirror/commands";
import type { FileType } from "@/Storage/Storager";
import { getLocalStoragerLiveText } from "@/Documents/localStoragerDocumentApi";
import { useStorageSyncExtension } from "./useStorageSyncExtension";
import { getOptionalDocumentEditorProvider } from "@/Documents/documentHost";
import { classHighlighter } from "@lezer/highlight";
import {
  blockquote as ixoraBlockquote,
  codeblock as ixoraCodeblock,
  headings as ixoraHeadings,
  hideMarks as ixoraHideMarks,
  lists as ixoraLists,
  image as ixoraImage,
  htmlBlock as ixoraHtmlBlock,
  headingSlugField as ixoraHeadingSlugField,
  imagePreview as ixoraImagePreview,
} from "@retronav/ixora";
import { downCaret, rightCaret } from "../utilities/icons";
import { inkMdeCode } from "../inkMde/inkMde";
import { inkMdeTheme } from "../inkMde/inkMdeExtras";
import { useMarkdownHeadingSpaceTrim } from "./useMarkdownHeadingSpaceTrim";
import markdownit from "markdown-it";

const md = markdownit();

const ixoraWithoutLinks = [
  ixoraHeadingSlugField,
  ixoraImagePreview,
  ixoraBlockquote(),
  ixoraCodeblock(),
  ixoraHeadings(),
  ixoraHideMarks(),
  ixoraLists(),
  ixoraImage(),
  ixoraHtmlBlock,
];

export const useCodeMirror = (
  page: Page,
  markwhen: ShallowRef<Timeline>,
  eventFinder: EventFinder,
  eventDetail: EventDetail,
  eventMap: EventMap,
  colorMap: ComputedRef<ColorMap>,
  panels: Panels,
  imports: ReturnType<typeof useImports>,
  tags: ReturnType<typeof useTags>,
  collab: ReturnType<typeof useCollab>,
  optionsMenu: ReturnType<typeof useOptionsMenu>,
  hoverEffectsEnabled: { readonly value: boolean },
  fileTypeOverride?: FileType,
) => {
  const settingsStore = useSettingsStore();
  const currentFileType = (): FileType =>
    page.storage.fileType ?? fileTypeOverride ?? "markwhen";
  const documentEditor = () => getOptionalDocumentEditorProvider();
  const isMarkwhen = () => currentFileType() === "markwhen";
  const currentEditorAppearance = () => {
    const appearance = settingsStore.resolveEditorAppearance(currentFileType());
    return { fontFamily: appearance.font, fontSize: appearance.fontSize };
  };
  let editorView: Ref<EditorView | undefined> = shallowRef();
  const markdownKeymapCompartment = new Compartment();
  const languageCompartment = new Compartment();

  const languageFilenameForStorage = () => {
    const storage = page.storage as any;
    return (storage?.fileHandle?.name ||
      storage?.name ||
      storage?.docName ||
      storage?.path ||
      undefined) as string | undefined;
  };

  function mid(dr: DateRangeIso) {
    const from = DateTime.fromISO(dr.fromDateTimeIso);
    const to = DateTime.fromISO(dr.fromDateTimeIso);
    return (+from + +to) / 2;
  }

  function directionFromMarkwhen(
    state: EditorState,
    mw: Timeline,
  ): InsertionInformation {
    let dir = "down" as Direction;
    if (mw.events.children.length) {
      const last = getLast(mw.events);
      if (isEvent(last.node)) {
        for (const { eventy, path } of iter(mw.events)) {
          if (eventy && isEvent(eventy)) {
            let middle = mid(eventy.dateRangeIso);
            if (middle > mid(last.node.dateRangeIso)) {
              dir = "up";
            }
            break;
          }
        }
      }
    }
    const doc = state.sliceDoc();
    const last = state.sliceDoc(doc.length - 1);

    if (dir === "down") {
      return {
        direction: dir,
        insertionIndex: doc.length,
        prefix: last === "\n" ? "\n" : "\n",
        suffix: "",
      };
    }
    const firstNode = indexOfFirstNode(mw);
    let insertionIndex;
    let suffix = "\n";
    if (firstNode > -1) {
      if (doc.substring(firstNode - 2, firstNode) === "\n\n") {
        insertionIndex = firstNode - 1;
      } else {
        insertionIndex = firstNode;
      }
    } else {
      insertionIndex = doc.length;
    }
    return {
      direction: dir,
      insertionIndex,
      prefix: "\n",
      suffix,
    };
  }

  const directionAndInsertionField = StateField.define<InsertionInformation>({
    create(state: EditorState) {
      const mw = state.field(markwhenField);
      return directionFromMarkwhen(state, mw);
    },
    update(v, tr: Transaction) {
      if (tr.effects.some((e) => e.is(parseResult))) {
        return directionFromMarkwhen(tr.state, tr.state.field(markwhenField));
      }
      return {
        direction: v.direction,
        insertionIndex: tr.changes.mapPos(v.insertionIndex),
        prefix: v.prefix,
        suffix: v.suffix,
      };
    },
  });

  const moveCursorToIndex = (index: number) => {
    editorView.value?.dispatch(
      editorView.value?.state.update({
        selection: editorView.value?.moveByChar(
          EditorSelection.cursor(index),
          false,
        ),
        scrollIntoView: true,
        userEvent: "select",
      }),
    );
    editorView.value?.focus();
  };

  let indexOfFirstEvent = () => {
    if (isMarkwhen() && editorView.value) {
      try {
        return editorView.value.state.field(directionAndInsertionField);
      } catch (e) {
        // Field missing when not in markwhen mode; fall through
      }
    }
    const length = editorView.value?.state.doc.length ?? 0;
    return {
      direction: "down" as Direction,
      insertionIndex: length,
      prefix: length ? "\n" : "",
      suffix: "",
    } as InsertionInformation;
  };

  const focus = () => {
    nextTick(() => editorView.value?.focus());
  };

  const insertAndFocus = (textToInsert: string, collapse: boolean = false) => {
    if (collapse) {
      collapseAll();
    }
    const { insertionIndex, prefix, suffix } = indexOfFirstEvent();
    const toInsert = `${prefix}${textToInsert}${suffix}`;
    const newSelectionIndex = insertionIndex + toInsert.length;
    editorView.value?.dispatch({
      changes: {
        insert: textToInsert,
        from: insertionIndex,
      },
      selection: { anchor: newSelectionIndex },
    });
    focus();
    return newSelectionIndex;
  };

  const blur = () => editorView.value?.contentDOM.blur();

  const newNowEventText = () => {
    const now = DateTime.now();
    const textToInsert = `${now.monthShort} ${now.day} ${now.year} ${
      now.hour
    }:${now.minute < 10 ? "0" + now.minute : now.minute}: `;
    return textToInsert;
  };

  const insertNow = () => insertAndFocus(newNowEventText(), false);

  const insertDate = (dateTime: DateTime, collapse: boolean) => {
    const textToInsert = `${dateTime.monthShort} ${dateTime.day} ${dateTime.year}: `;
    insertAndFocus(textToInsert);
  };

  const insertToday = () => insertDate(DateTime.now(), false);

  const linkified = (text?: string) => {
    if (
      text &&
      text.match(/\w+\.((com)|(edu)|(mw)|(net)|(io)|(gov)|(org)|(de)|(uk))/u)
    ) {
      return addHttpIfNeeded(text);
    }
  };

  const linkInsert = () => {
    const tr = editorView.value?.state.changeByRange((range) => {
      if (range.empty) {
        return {
          changes: {
            insert: `[]()`,
            from: range.anchor,
            to: range.to,
          },
          range: EditorSelection.range(range.from + 1, range.to + 1),
        };
      } else {
        const innerText = editorView.value?.state.sliceDoc(
          range.from,
          range.to,
        );
        const insert = `[${innerText}](${linkified(innerText) || ""})`;
        return {
          changes: {
            insert,
            from: range.from,
            to: range.to,
          },
          range: EditorSelection.range(
            range.from + insert.length - 1,
            range.from + insert.length - 1,
          ),
        };
      }
    });
    tr && editorView.value?.dispatch(tr);
    focus();
  };

  const currentTextRef = ref(
    documentEditor()?.initialText(page.storage) ??
      getLocalStoragerLiveText(page.storage) ??
      page.storage.savedString ??
      "",
  );

  const hoverFoldButtonOnLineExtension = () => {
    let shownButton: HTMLElement | undefined;

    const clearShownButton = () => {
      if (shownButton) {
        shownButton.classList.remove("cm-foldButton-visible");
      }
      shownButton = undefined;
    };

    return EditorView.domEventHandlers({
      mousemove: (event, view) => {
        const gutterElements = Array.from(
          view.dom.querySelectorAll(".cm-gutterElement"),
        ) as HTMLElement[];
        const lineElement = gutterElements.find((element) => {
          if (!element.querySelector(".foldButton")) {
            return false;
          }
          const rect = element.getBoundingClientRect();
          return event.clientY >= rect.top && event.clientY <= rect.bottom;
        });

        const foldButton = lineElement?.querySelector(
          ".foldButton",
        ) as HTMLElement | null;

        if (!foldButton) {
          clearShownButton();
          return false;
        }

        if (shownButton === foldButton) {
          return false;
        }

        clearShownButton();
        foldButton.classList.add("cm-foldButton-visible");
        shownButton = foldButton;
        return false;
      },
      mouseleave: () => {
        clearShownButton();
        return false;
      },
    });
  };

  let compartments: ReturnType<typeof useCodeMirrorExtensions>["compartments"];
  const getCompartments = () => compartments;
  const getStateFields = () => stateFields;

  let configuredFoldGutterExtension: ReturnType<
    typeof useCodeMirrorExtensions
  >["configuredFoldGutterExtension"];
  const getConfiguredFoldGutterExtension = () => configuredFoldGutterExtension;

  const foldHeaderIfExists = () => {
    if (!isMarkwhen()) {
      return [] as any[];
    }
    const mw = page.storage.initiallyParsed;
    const header = mw.foldables;
    const values = Object.entries(header);
    for (const [key, value] of values) {
      if (value.type === "header" && value.endIndex > value.foldStartIndex!) {
        return [
          foldEffect.of({
            from: value.foldStartIndex!,
            to: value.endIndex!,
          }),
        ];
      }
    }
    return [];
  };

  const nodeRanges = useNodeRanges();
  let stateFields: Record<string, StateField<any>> = {};
  const init = (container: Ref<HTMLDivElement | null>) => {
    if (!container.value) {
      return;
    }

    const collabStartVersion = documentEditor()?.startVersion(
      page.storage,
      editorView.value,
    );

    editorView.value?.destroy();
    editorView.value = undefined;
    container.value.replaceChildren();

    const fileType = currentFileType();

    if (isMarkwhen()) {
      const {
        compartments: c,
        configuredFoldGutterExtension: cfge,
        extensions,
        stateFields: sf,
      } = useCodeMirrorExtensions(
        nodeRanges,
        directionAndInsertionField,
        eventFinder,
        eventMap,
        hoveringEventPaths,
        colorMap,
        imports,
        tags,
        page.storage,
        collab,
        optionsMenu.onOptionsMenu,
        choosingColor,
        hoverEffectsEnabled,
        collabStartVersion,
      );

      const cm = createEditor({
        parent: container.value!,
        doc: currentTextRef.value,
        extensions: [
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              currentTextRef.value = update.state.sliceDoc();
            }
            for (const tr of update.transactions) {
              for (const effect of tr.effects) {
                if (effect.is(parseResult)) {
                  markwhen.value = effect.value;
                }
              }
            }
          }),
          hoverFoldButtonOnLineExtension(),
          editorAppearanceExtension(currentEditorAppearance()),
          ...extensions,
        ],
        initialEffects: foldHeaderIfExists(),
      });
      editorView.value = markRaw(cm);
      compartments = c;
      configuredFoldGutterExtension = cfge;
      stateFields = sf;

      const initialDetailPath = eventDetail.detailEventPath.value;
      if (initialDetailPath) {
        editorView.value?.dispatch({
          effects: [detailPathEffect.of(initialDetailPath)],
        });
      }
    } else {
      const collaborationExtension = documentEditor()?.createExtension(
        page.storage,
        collab,
        collabStartVersion,
      );
      const baseExtensions = [
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            currentTextRef.value = update.state.sliceDoc();
          }
        }),
        markdownKeymapCompartment.of(
          keymapFromKeyboard(settingsStore.keyboard),
        ),
        ...(collaborationExtension
          ? [collaborationExtension]
          : page.storage.type === "collab"
            ? []
            : [useStorageSyncExtension(page.storage)]),
        scrollPastEnd(),
        languageCompartment.of([]),
      ];

      const extensions =
        fileType === "markdown"
          ? [
              ...baseExtensions,
              createInkMdeMarkdownExtensions({
                isDark: settingsStore.inferredDarkMode,
              }),
              useMarkdownHeadingSpaceTrim(),
              codeFolding(),
              foldGutter({
                markerDOM: (open: boolean) => {
                  return !open ? rightCaret() : downCaret();
                },
              }),
              hoverFoldButtonOnLineExtension(),
              createTableExtension({
                async renderMarkdown(s: string) {
                  return md.render(s);
                },
                cellEditorExtensions: [
                  ixoraWithoutLinks,
                  inkMdeCode(),
                  inkMdeTheme(),
                ],
              }),
              ixoraWithoutLinks,
            ]
          : fileType === "plaintext"
            ? [
                ...baseExtensions,
                history(),
                EditorView.lineWrapping,
                syntaxHighlighting(classHighlighter),
              ]
            : [...baseExtensions, history(), EditorView.lineWrapping];

      extensions.push(editorAppearanceExtension(currentEditorAppearance()));

      const cm = createEditor({
        parent: container.value!,
        doc: currentTextRef.value,
        extensions,
      });
      editorView.value = markRaw(cm);
      compartments = {} as any;
      configuredFoldGutterExtension = undefined as any;
      stateFields = {};

      if (fileType === "plaintext") {
        const filename = languageFilenameForStorage();
        if (filename) {
          const match = LanguageDescription.matchFilename(languages, filename);
          if (match) {
            match
              .load()
              .then((support: LanguageSupport) => {
                editorView.value?.dispatch({
                  effects: languageCompartment.reconfigure(support),
                });
              })
              .catch((error) => {
                console.log("plaintext: load failed", error);
              });
          }
        }
      }

      watch(
        () => settingsStore.keyboard,
        (keyboard) => {
          editorView.value?.dispatch({
            effects: markdownKeymapCompartment.reconfigure(
              keymapFromKeyboard(keyboard),
            ),
          });
        },
        { deep: true },
      );
    }
  };

  watch(
    eventDetail.detailEventPath,
    (eventOrGroup) => {
      if (!isMarkwhen()) {
        return;
      }
      editorView.value?.dispatch({
        effects: [detailPathEffect.of(eventOrGroup)],
      });
    },
    { immediate: true },
  );

  const collapseAll = () =>
    isMarkwhen() && editorView.value && foldAll(editorView.value);
  const expandAll = () =>
    isMarkwhen() && editorView.value && unfoldAll(editorView.value);

  const editable = ref(true);
  const showTagFilterButtons = ref(true);
  const hoveringEventPaths = ref<EventPath>();
  const choosingColor = ref(false);

  const setText = (text: string, range?: { from: number; to?: number }) => {
    if (range) {
      if (!range.to) {
        range.to = range.from;
      }
    } else {
      range = {
        from: 0,
        to: editorView.value?.state.doc.sliceString(0).length,
      };
    }
    editorView.value?.dispatch({
      changes: {
        from: range.from,
        to: range.to,
        insert: text,
      },
    });
  };

  const currentText = (from: number = 0, to?: number) =>
    editorView.value?.state.doc.sliceString(from, to) || "";

  const relativeTimeRegexGlobal = new RegExp(
    `${RELATIVE_TIME_REGEX.source}`,
    "g",
  );

  const getRelativeTimeMatches = (s: string) => {
    const relativeMatches: RegExpMatchArray[] = [];
    for (const match of s.matchAll(relativeTimeRegexGlobal) || []) {
      if (match[0].trim()) {
        relativeMatches.push(match);
      }
    }
    return relativeMatches;
  };

  const round = (d: Duration) => {};

  const roundToMinutes = (d: Duration) => {
    const minutes = d.as("minutes");
    if (minutes % 1) {
      // try to round by 5 if that's what we're going for
      const lastDigit = Math.round(minutes % 10);
      let roundedMinutes: number;
      if (lastDigit === 4) {
        roundedMinutes = Math.ceil(minutes);
      } else if (lastDigit === 5 || lastDigit === 6) {
        roundedMinutes = Math.floor(minutes);
      } else {
        roundedMinutes = Math.round(minutes / 10) * 10;
      }
      return d.set({
        milliseconds: 0,
        seconds: 0,
        minutes: roundedMinutes,
      });
    }
    return d;
  };

  // These units are written back into Markwhen syntax, not displayed as UI.
  const syntaxLocale = { locale: "en-US", numberingSystem: "latn" };
  const toHuman = (d: Duration) =>
    roundToMinutes(d).rescale().reconfigure(syntaxLocale).toHuman();

  // Diff the endpoints in calendar weeks and smaller units. Rescaling an
  // elapsed duration can turn four weeks into a month of a different length.
  const relativeDiff = (end: DateTime, start: DateTime) =>
    end
      .diff(start, [
        "weeks",
        "days",
        "hours",
        "minutes",
        "seconds",
        "milliseconds",
      ])
      .removeZeros()
      .reconfigure(syntaxLocale)
      .toHuman({ useGrouping: false });

  const rangeStringFromDiff = (
    originalRange: DateRange,
    newRange: DateRange,
    originalDiffString: string,
  ) => {
    const originalReferenceDate = originalRange.fromDateTime.minus(
      RelativeDate.diffFromString(originalDiffString),
    );
    const newFromDiff = toHuman(
      newRange.fromDateTime.diff(originalReferenceDate),
    );

    const newToDiff = toHuman(newRange.toDateTime.diff(newRange.fromDateTime));

    // checking if these start with a minus is our way of making sure
    // they aren't negative
    if (
      newFromDiff &&
      newToDiff &&
      !newFromDiff.startsWith("-") &&
      !newToDiff.startsWith("-")
    ) {
      return `${newFromDiff} - ${newToDiff}`;
    } else if (newFromDiff && !newFromDiff.startsWith("-")) {
      return newFromDiff;
    } else if (newToDiff && !newToDiff.startsWith("-")) {
      return newToDiff;
    }
  };

  const editEventDateRange = (
    event: Event,
    range: DateRange,
    scale: DisplayScale,
    preferredInterpolationFormat: DateFormat | undefined,
  ) => {
    const originalRange = toDateRange(event.dateRangeIso);
    if (equivalentRanges(originalRange, range)) {
      return;
    }

    let newDateRangeString: string | undefined;

    const inTextFrom = event.textRanges.datePart.from;
    const inTextTo = event.textRanges.datePart.to;

    const datePart = event.firstLine.datePart ?? "";
    const relativeMatches = getRelativeTimeMatches(datePart);
    if (relativeMatches.length) {
      if (relativeMatches.length > 2) {
        console.warn("We shouldn't have more than 2 relative matches");
      }
      // 3 years - 10 months
      // 2020 - 10 days:
      // 10 days:
      // 2019 - 3 years
      const movingFrom = +originalRange.fromDateTime !== +range.fromDateTime;
      const movingTo = +originalRange.toDateTime !== +range.toDateTime;

      const startsRelative = relativeMatches[0].index === 0;
      const fromRelative = startsRelative ? relativeMatches[0] : undefined;
      const toRelative = relativeMatches[startsRelative ? 1 : 0];

      // RELATIVE_TIME_REGEX captures the direction and event reference first.
      // The parser records the actual anchor, even for non-adjacent events.
      const direction = fromRelative?.[1];
      const before = direction === "before" || direction === "by";
      const anchor = before ? event.toRelativeTo : event.fromRelativeTo;
      const reference = fromRelative?.[2]?.trim();
      const endReference = toRelative?.[2]?.trim();
      const relativeEnd =
        endReference && event.toRelativeTo && !before
          ? [
              endReference,
              relativeDiff(
                range.toDateTime,
                DateTime.fromISO(event.toRelativeTo.dt),
              ),
            ]
              .filter(Boolean)
              .join(" ")
          : undefined;
      if (
        fromRelative &&
        anchor &&
        (toRelative || fromRelative[0] === datePart)
      ) {
        const origin = DateTime.fromISO(anchor.dt);
        // Crossing a "before" anchor requires a forward expression. Its
        // implicit reference is the event start, unlike "after".
        const crossed = before && +range.toDateTime > +origin;
        const offset =
          before && !crossed
            ? relativeDiff(origin, range.toDateTime)
            : relativeDiff(range.fromDateTime, origin);
        const first = [
          crossed ? "" : direction,
          crossed && !reference?.includes(".")
            ? `${reference ?? ""}.start`
            : reference,
          offset,
        ]
          .filter(Boolean)
          .join(" ");
        const second =
          relativeEnd ??
          (relativeDiff(range.toDateTime, range.fromDateTime) || "0 days");
        newDateRangeString = first ? `${first} / ${second}` : second;
      } else if (relativeEnd && !fromRelative) {
        // Keep the authored start and separator on a right-edge resize.
        // When the start moves, a date alone would silently drop its time.
        const from = range.fromDateTime;
        const format = from.equals(from.startOf("day"))
          ? "yyyy-MM-dd"
          : "yyyy-MM-dd HH:mm";
        const prefix = movingFrom
          ? `${from.toFormat(format, syntaxLocale)} /`
          : datePart.slice(0, toRelative.index).trimEnd();
        newDateRangeString = `${prefix} ${relativeEnd}`;
      } else if (movingFrom && (movingTo || (!fromRelative && toRelative))) {
        if (fromRelative && toRelative) {
          const newRangeString = rangeStringFromDiff(
            originalRange,
            range,
            relativeMatches[0][0],
          );
          if (newRangeString) {
            newDateRangeString = newRangeString;
          }
        } else if (fromRelative) {
          if (fromRelative![0] === event.firstLine.datePart) {
            const originalReferenceDate = originalRange.fromDateTime;

            const newFromDiff = toHuman(
              range.fromDateTime.diff(originalReferenceDate),
            );

            const newToDiff = toHuman(
              range.toDateTime.diff(range.fromDateTime),
            );

            if (newFromDiff && newToDiff) {
              newDateRangeString = `${newFromDiff} - ${newToDiff}`;
              console.log(newDateRangeString);
            } else if (newFromDiff) {
              newDateRangeString = newFromDiff;
              console.log(newDateRangeString);
            } else if (newToDiff) {
              newDateRangeString = newToDiff;
              console.log(newDateRangeString);
            }
          }
        } else if (toRelative) {
          const interval = Interval.fromDateTimes(
            range.fromDateTime,
            range.toDateTime,
          );

          let bestDiff;
          const durationKeys = [
            "years",
            "months",
            "weeks",
            "days",
            "hours",
            "minutes",
          ] as (keyof DurationLikeObject)[];
          for (const durKey of durationKeys) {
            const possibleDiff = interval.toDuration(durKey);
            const amount = possibleDiff.as(durKey);
            if (amount > 0 && amount % 1 === 0) {
              bestDiff = possibleDiff;
              break;
            }
          }
          bestDiff = bestDiff ?? range.toDateTime.diff(range.fromDateTime);
          const newToDiff = toHuman(bestDiff);

          if (newToDiff && !newToDiff.startsWith("-")) {
            const newFrom = dateTimeToString(
              range.fromDateTime,
              scale,
              true,
              preferredInterpolationFormat,
            );
            // Generally speaking if the date has slashes we delimit the range with a dash,
            // and if a date has dashes we delimit the range with a slash. Yes, this could be more robust
            // but I'd rather get it out the door
            const separator = newFrom?.includes("/") ? "-" : "/";
            newDateRangeString = `${newFrom} ${separator} ${newToDiff}`;
          }
        }
      } else if (movingFrom) {
        if (fromRelative && toRelative) {
          const newRangeString = rangeStringFromDiff(
            originalRange,
            range,
            relativeMatches[0][0],
          );
          if (newRangeString) {
            newDateRangeString = newRangeString;
          }
        } else if (fromRelative) {
          const newRangeString = rangeStringFromDiff(
            originalRange,
            range,
            relativeMatches[0][0],
          );
          if (newRangeString) {
            newDateRangeString = newRangeString;
          }
        }
      } else if (movingTo) {
        if (fromRelative && toRelative) {
          const newRangeString = rangeStringFromDiff(
            originalRange,
            range,
            relativeMatches[0][0],
          );
          if (newRangeString) {
            newDateRangeString = newRangeString;
          }
        } else if (fromRelative) {
          if (fromRelative![0] === event.firstLine.datePart) {
            const originalReferenceDate = originalRange.fromDateTime;

            const newFromDiff = toHuman(
              range.fromDateTime.diff(originalReferenceDate),
            );

            const newToDiff = toHuman(
              range.toDateTime.diff(range.fromDateTime),
            );

            if (newFromDiff && newToDiff) {
              newDateRangeString = `${newFromDiff} - ${newToDiff}`;
              console.log(newDateRangeString);
            } else if (newFromDiff) {
              newDateRangeString = newFromDiff;
              console.log(newDateRangeString);
            } else if (newToDiff) {
              newDateRangeString = newToDiff;
              console.log(newDateRangeString);
            }
          }
        } else if (toRelative) {
          const interval = Interval.fromDateTimes(
            range.fromDateTime,
            range.toDateTime,
          );

          let bestDiff;
          const durationKeys = [
            "years",
            "months",
            "weeks",
            "days",
            "hours",
            "minutes",
          ] as (keyof DurationLikeObject)[];
          for (const durKey of durationKeys) {
            const possibleDiff = interval.toDuration(durKey);
            const amount = possibleDiff.as(durKey);
            if (amount > 0 && amount % 1 === 0) {
              bestDiff = possibleDiff;
              break;
            }
          }
          bestDiff = bestDiff ?? range.toDateTime.diff(range.fromDateTime);
          const newToDiff = toHuman(bestDiff);

          if (newToDiff && !newToDiff.startsWith("-")) {
            const originalText = event.firstLine.datePart!;
            const index = originalText.indexOf(toRelative[0]);
            const originalFrom = event.firstLine.datePart!.substring(0, index);
            // Generally speaking if the date has slashes we delimit the range with a dash,
            // and if a date has dashes we delimit the range with a slash. Yes, this could be more robust
            // but I'd rather get it out the door
            newDateRangeString = `${originalFrom} ${newToDiff}`;
          }
        }
      }
    }

    newDateRangeString = formatEventDateRange(event, range, markwhen.value, {
      dateFormat: preferredInterpolationFormat,
      candidates: newDateRangeString ? [newDateRangeString] : [],
    });
    if (newDateRangeString === undefined) return;

    setText(newDateRangeString, { from: inTextFrom, to: inTextTo });
  };

  const clearHoveringEvent = () => {
    editorView.value?.dispatch({ effects: hoveringPathEffect.of(undefined) });
  };

  const setHoveringEventPath = (path: EventPath) => {
    editorView.value?.dispatch({
      effects: hoveringPathEffect.of(eventMap.value(path)),
    });
  };

  const setHoveringEventPaths = (paths: EventPath) => {
    editorView.value?.dispatch({ effects: hoveringPathEffect.of(paths) });
  };

  const setHoveringEvent = (e: Event | number) => {
    editorView.value?.dispatch({
      effects: hoveringPathEffect.of(eventMap.value(e)),
    });
  };

  const setChoosingColor = (choosing: boolean) => {
    choosingColor.value = choosing;
  };

  const newEventInsertionIndex = () => currentText().length;

  const newEventString = (params: EventCreationParams) =>
    `${params.range || dateRangeToString(todayRange(), "day", undefined)}: ${
      params.title || "Event"
    }${params.description ? "\n" + params.description : ""}`;

  const createEvent = (params: EventCreationParams) => {
    if (typeof params.range !== "string") {
      throw new Error("Range must be preconverted to string at this point");
    }
    const index = newEventInsertionIndex();
    const es = currentText();
    const newString =
      es.slice(0, index) +
      `\n${
        params.range || dateRangeToString(todayRange(), "day", undefined)
      }: ${params.title || "Event"}${
        params.description ? "\n" + params.description : ""
      }` +
      es.slice(index);
    setText(newString);
  };

  const createEventFromRange = (
    range: DateRange | undefined,
    scale: DisplayScale,
    preferredInterpolationFormat?: DateFormat | undefined,
  ) => {
    if (!range) {
      return;
    }
    const dateRangeString = dateRangeToString(
      range,
      scale,
      preferredInterpolationFormat,
    );
    // events-reference
    const index = newEventInsertionIndex();
    const es = currentText();
    const newString =
      es.slice(0, index) + `\n${dateRangeString}: Event\n` + es.slice(index);

    setText(newString);
  };

  const indexInString = (eventy: Eventy) => {
    return eventy.textRanges!.whole.from + 1;
  };

  const showInEditor = (e: Eventy | EventPath) => {
    const startIndex = 0;

    let from: number;
    if (e instanceof EventGroup || e instanceof Event) {
      from = indexInString(e);
    } else {
      const foundEvent = eventFinder(e).value;
      if (foundEvent) {
        from = indexInString(foundEvent);
      }
    }
    panels.setVisibility("editor", true);
    nextTick(() => moveCursorToIndex(from - startIndex));
  };

  watch(
    () => {
      const appearance = currentEditorAppearance();
      return [appearance.fontFamily, appearance.fontSize] as const;
    },
    ([fontFamily, fontSize]) => {
      const editor = unref(editorView);
      if (editor) setEditorAppearance(editor, { fontFamily, fontSize });
    },
  );
  watch(
    () => settingsStore.keyboard,
    (keyboard) => {
      const effect = compartments.keymap?.reconfigure(
        keymapFromKeyboard(keyboard),
      );
      const tr: TransactionSpec = {
        effects: effect,
      };
      unref(editorView)?.dispatch(tr);
    },
    { deep: true },
  );

  watch(
    () => settingsStore.eventSpacers,
    (useSpacers) => {
      if (!isMarkwhen()) {
        return;
      }
      const reconfigured = [];
      if (useSpacers) {
        const [a, b, c] = useEventLines(useNodeRanges());
        reconfigured.push(b, c);
      }
      const effect = compartments.eventSpacer.reconfigure(reconfigured);
      unref(editorView)?.dispatch({ effects: effect });
    },
  );

  watch(
    () => settingsStore.collapseOld,
    (collapse) => {
      if (!isMarkwhen()) {
        return;
      }
      const reconfigured = [];
      if (collapse) {
        const { olderThanGroups, f } = useOldFold();
        reconfigured.push(olderThanGroups.extension, f.extension);
      }
      const effect = compartments.oldFold.reconfigure(reconfigured);
      unref(editorView)?.dispatch({ effects: effect });
    },
  );

  return {
    // state
    editable,
    showTagFilterButtons,
    hoveringEventPaths,
    choosingColor,
    editorView,
    blur,
    currentText,
    currentTextRef,
    getCompartments,
    getStateFields,
    getConfiguredFoldGutterExtension,

    newEventInsertionIndex,

    // actions
    editEventDateRange,
    setHoveringEvent,
    setHoveringEventPaths,
    clearHoveringEvent,
    setHoveringEventPath,
    createEventFromRange,
    setChoosingColor,
    showInEditor,
    createEvent,
    setText,
    newEventString,

    // actions
    init,
    destroy: () => {
      editorView.value?.destroy();
      editorView.value = undefined;
    },
    moveCursorToIndex,
    collapseAll,
    expandAll,
    insertNow,
    insertToday,
    insertDate,
    linkInsert,
  };
};

const equivalentRanges = (r1: DateRange, r2: DateRange) =>
  +r1.fromDateTime === +r2.fromDateTime && +r1.toDateTime === +r2.toDateTime;
