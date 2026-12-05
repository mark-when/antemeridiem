import { ChangeSet, Text } from "@codemirror/state";
import { incrementalParse } from "@markwhen/parser";

addEventListener("message", (message) => {
  const { text, previousParse, changes } = message.data;
  let withoutCache;
  if (previousParse) {
    const { cache, ...rest } = previousParse;
    withoutCache = rest;
  }
  try {
    postMessage(
      incrementalParse(Text.of(text), ChangeSet.fromJSON(changes), withoutCache)
    );
  } catch (e) {
    console.error(e);
    postMessage({ error: e });
  }
});
