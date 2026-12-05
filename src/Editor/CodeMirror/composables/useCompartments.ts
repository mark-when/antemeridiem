import { Compartment } from "@codemirror/state";

export function useCompartments() {
  const autoCompleteCompartment = new Compartment();
  const keymapCompartment = new Compartment();
  const foldGutterComparment = new Compartment();
  const eventSpacerCompartment = new Compartment();
  const oldFold = new Compartment();
  return {
    autoComplete: autoCompleteCompartment,
    keymap: keymapCompartment,
    foldGutter: foldGutterComparment,
    eventSpacer: eventSpacerCompartment,
    oldFold,
  };
}
