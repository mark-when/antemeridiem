import { ChangeSet, Text } from "@codemirror/state";
import { parse } from "@markwhen/parser";
import { Caches } from "@markwhen/parser";

const cache = new Caches();
addEventListener("message", (message) => {
  const { text, changes } = message.data;
  try {
    postMessage(parse(ChangeSet.fromJSON(changes).apply(Text.of(text)), cache));
  } catch (e) {
    console.error(e);
    postMessage({ error: e });
  }
});
