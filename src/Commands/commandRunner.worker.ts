import { EditorSelection } from "@codemirror/state";
import type { Command, CommandReturn } from "./commands.types";
import * as luxon from "luxon";

const isEvent = `function isEvent(node) {
  return !Array.isArray(node.value)
};`;

const walk = `function* walk(node, path) {
  yield { node, path };
  if (node && !isEvent(node)) {
    const arr = node.value
    for (let i = 0; i < arr.length; i++) {
      yield* walk(arr[i], [...path, i]);
    }
  }
};`;

const nodeFromStringIndex = `const nodeFromStringIndex = (cursor) => {
  let bestSoFar = undefined
  for (const { path, node } of walk(context.markwhen.events, [])) {
    const stringIndex = isEvent(node)
        ? node.value.rangeInText.from
        : node.rangeInText?.from;
    if (stringIndex !== undefined) {
      if (stringIndex > cursor) {
        return bestSoFar
      } else {
        bestSoFar = node
      }
    }
  }
};`;

const nodesFromSelection = `const nodesFromSelection = () => {
  const nodes = []
  const selection = context.editor.selections.main
  for (const { path, node } of walk(context.markwhen.events, [])) {
    const startIndex = isEvent(node) ? node.value.rangeInText.from : node.rangeInText?.from
    const endIndex = isEvent(node) ? node.value.rangeInText.to : node.rangeInText?.to
    if (startIndex !== undefined && endIndex !== undefined && endIndex > selection.from && startIndex < selection.to) {
      nodes.push(node)
    }
    if (startIndex > selection.to) {
      break
    }
  }
  return nodes
};`;

const builtIns = isEvent + walk + nodeFromStringIndex + nodesFromSelection;
const AsyncFunction = async function () {}.constructor;
onmessage = async (e: MessageEvent<Command>) => {
  const { scriptText, context } = e.data;
  context.editor.selections = EditorSelection.fromJSON(
    context.editor.selections
  );
  Promise.resolve(
    AsyncFunction(
      "context",
      "luxon",
      `'use strict'; ${builtIns} ${scriptText}`
    )(context, luxon)
  ).then((result: CommandReturn) => {
    if (typeof result === "string") {
      postMessage(result);
    } else if (result) {
      if (result.selection instanceof EditorSelection) {
        result.selection = result.selection.toJSON();
      }
    }
    postMessage(result);
  });
};
