import { createDateCompletionSource } from "@markwhen/editor";
import type { useTags } from "@/Pages/composables/useTags";
import type { Snippets } from "@/Settings/settings.types";
import { useSettingsStore } from "@/Settings/settingsStore";
import {
  autocompletion,
  type CompletionSource,
  type CompletionResult,
  snippetCompletion,
  type Completion,
} from "@codemirror/autocomplete";
import { tz as timezoneList } from "@/utilities/timezones";
import { suggestFiles } from "@/Search/useFileSearch";
import { getOptionalDocumentCatalog } from "@/Documents/documentHost";

export const useAutoComplete = (tags: ReturnType<typeof useTags>) => {

  const settings = useSettingsStore();

  const keyword = (s: string) => ({ label: s, type: "keyword" });

  const compileUserSnippets = (s: Snippets) =>
    Object.entries(s).map(([prefix, template]) =>
      snippetCompletion(template, {
        label: prefix,
      }),
    );

  const cloudTargetFromPath = (path: string) => `@${path.replace(/^\/+/, "")}`;

  const wikiDebugEnabled = () => {
    try {
      return window.localStorage.getItem("mwWikiAutocompleteDebug") === "true";
    } catch {
      return false;
    }
  };

  const findWikiLinkContext = (context: any) => {
    const pos = context.pos ?? context.state?.selection?.main?.head;
    if (pos === undefined) return null;
    const line = context.state.doc.lineAt(pos);
    const before = line.text.slice(0, pos - line.from);
    const startDouble = before.lastIndexOf("[[");
    if (startDouble !== -1 && before.indexOf("]]", startDouble) === -1) {
      const inner = before.slice(startDouble + 2);
      const pipeIndex = inner.indexOf("|");
      if (pipeIndex >= 0 && inner.length > pipeIndex) {
        return null;
      }
      const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
      if (targetPart.includes("#")) {
        return null;
      }
      return {
        from: line.from + startDouble,
        to: pos,
        targetPart,
        needsOpeningBracket: false,
      };
    }

    const startSingle = before.lastIndexOf("[");
    const at = pos - line.from;
    const nextChar = line.text.slice(at, at + 1);
    let to = pos;
    if (startSingle === -1) {
      return null;
    }
    if (nextChar !== "]") {
      const lastClose = before.lastIndexOf("]");
      if (lastClose !== before.length - 1 || lastClose !== startSingle + 1) {
        return null;
      }
      to = line.from + lastClose;
    }
    const inner = before.slice(startSingle + 1, to - line.from);
    const pipeIndex = inner.indexOf("|");
    if (pipeIndex >= 0 && inner.length > pipeIndex) {
      return null;
    }
    const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
    if (targetPart.includes("#")) {
      return null;
    }
    if (wikiDebugEnabled()) {
      console.log("[wiki-ac] context", {
        inner,
        targetPart,
        pos,
        needsOpeningBracket: true,
        to,
      });
    }
    return {
      from: line.from + startSingle,
      to,
      targetPart,
      needsOpeningBracket: true,
    };
  };

  const wikiApply =
    (target: string, needsOpeningBracket: boolean) =>
    (view: any, _completion: Completion, from: number, to: number) => {
      const trailing = view.state.sliceDoc(to, to + 2);
      const prefix = needsOpeningBracket ? "[" : "";
      const insertTarget = `${prefix}${target}`;
      const insert = trailing === "]]" ? insertTarget : `${insertTarget}]]`;
      view.dispatch({ changes: { from, to, insert } });
    };

  const tokenized = (query: string) =>
    query
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);

  const matchesTokens = (value: string, tokens: string[]) => {
    if (!tokens.length) return true;
    const lower = value.toLowerCase();
    return tokens.every((token) => lower.includes(token));
  };

  const scoreMatch = (value: string, tokens: string[]) => {
    const lower = value.toLowerCase();
    if (!tokens.length) return 2;
    const first = tokens[0];
    if (first && lower.startsWith(first)) return 0;
    if (tokens.every((token) => lower.includes(token))) return 1;
    return 2;
  };

  const wikiLinkSource: CompletionSource = (context) => {
    const ctx = findWikiLinkContext(context);
    if (!ctx) {
      return null;
    }

    const rawQuery = ctx.targetPart.trim();
    const applyFor = (target: string) =>
      wikiApply(target, ctx.needsOpeningBracket);
    const startsWithCloud = rawQuery.startsWith("@");
    const queryText = rawQuery.startsWith("@")
      ? rawQuery.slice(1).trim()
      : rawQuery;
    const tokens = tokenized(queryText);
    const query = queryText.toLowerCase();

    const cloudRaw = (getOptionalDocumentCatalog()?.documents() || []).map((timeline) => {
      const target = timeline.path ? cloudTargetFromPath(timeline.path) : "";
      return {
        label: timeline.name || target,
        detail: "cloud",
        type: "link",
        apply: applyFor(target),
        _target: target,
        _name: timeline.name?.toLowerCase() ?? "",
        _path: timeline.path?.toLowerCase() ?? "",
        _updated: timeline.metadata?.updated || "",
      } as Completion & {
        _target: string;
        _name: string;
        _path: string;
        _updated: string;
      };
    });

    const cloud = cloudRaw
      .filter((entry) => entry._target.length > 1)
      .filter((entry) => {
        if (!tokens.length) return true;
        return (
          matchesTokens(entry._name, tokens) ||
          matchesTokens(entry._path, tokens)
        );
      })
      .sort((a, b) => {
        if (!query) {
          return b._updated.localeCompare(a._updated);
        }
        const scoreA = Math.min(
          scoreMatch(a._name, tokens),
          scoreMatch(a._path, tokens),
        );
        const scoreB = Math.min(
          scoreMatch(b._name, tokens),
          scoreMatch(b._path, tokens),
        );
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.label.localeCompare(b.label);
      })
      .map(({ _target, _name, _path, _updated, ...rest }) => rest);

    let locals: Completion[] = [];
    if (!startsWithCloud) {
      const entries = suggestFiles(queryText, { limit: 30 });
      locals = entries.map((result) => ({
        label: result.displayName,
        detail: "local",
        type: "file",
        apply: applyFor(result.displayName),
      }));
    }

    const localLimit = startsWithCloud ? 0 : 15;
    const cloudLimit = startsWithCloud ? 30 : 15;
    const options = locals
      .slice(0, localLimit)
      .concat(cloud.slice(0, cloudLimit));
    if (!options.length) {
      if (wikiDebugEnabled()) {
        console.log("[wiki-ac] no options", { queryText, tokens });
      }
      return null;
    }
    if (wikiDebugEnabled()) {
      console.log("[wiki-ac] options", {
        queryText,
        tokens,
        localCount: locals.length,
        cloudCount: cloud.length,
      });
    }

    return {
      from: ctx.from + (ctx.needsOpeningBracket ? 1 : 2),
      to: ctx.to,
      options,
    } as CompletionResult;
  };

  const userDefinedSnippets: CompletionSource = (context) => {
    const word = context.matchBefore(/\w+/);
    if (!word) {
      return null;
    }
    return {
      from: word.from,
      options: compileUserSnippets(settings.snippets),
      validFor: /\w+/,
    };
  };

  const sectionSource: CompletionSource = (context) => {
    const word = context.matchBefore(/^\w*$/);
    if (!word) {
      return null;
    }
    const snippets = [
      snippetCompletion("section\n${}\nend", { label: "section" }),
      snippetCompletion("group\n${}\nend", { label: "group" }),
    ];
    const kws: Completion[] = ["end", "endSection", "endGroup"].map(keyword);
    if (word) {
      return {
        from: word!.from,
        options: kws.concat(snippets),
        validFor: /^(\w*)?$/,
      };
    }
    return null;
  };

  const tagSource: CompletionSource = (context) => {
    const tag = context.matchBefore(/(\s|^)#\w*/);
    if (!tag) {
      return null;
    }
    const autoTags = Object.keys(tags.value["default"]).map((s) => ({
      label: `#${s}`,
      type: s,
    }));
    return {
      from: tag.from + tag.text.indexOf("#"),
      options: autoTags,
      validFor: /(\s|^)(#\w*)?$/,
    };
  };

  const dateSource = createDateCompletionSource();

  const timezoneSource: CompletionSource = (context) => {
    const tz = context.matchBefore(/^(timezone|tz):[\w\s\+\-\/]+/i);
    if (!tz) {
      return null;
    }
    return {
      from: tz.text.startsWith("timezone") ? tz.from + 10 : tz.from + 4,
      options: timezoneList.flatMap((t) =>
        t.map((z, i) => {
          if (i === 4) {
            return {
              label: z,
              type: "tz",
              validFor: /^[\w\s\+\-\/]+/i,
              apply: t[0],
              info: `${t[0]} (${t[2]})`,
            };
          }
          return {
            label: z,
            type: "tz",
            validFor: /^[\w\s\+\-\/]+/i,
            info: `${t[4]} (${t[2]})`,
          };
        }),
      ),
    };
  };

  return autocompletion({
    override: [
      wikiLinkSource,
      userDefinedSnippets,
      tagSource,
      sectionSource,
      dateSource,
      timezoneSource,
    ],
  });
};
