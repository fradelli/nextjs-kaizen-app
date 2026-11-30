import { KeyboardSensor, PointerActivationConstraints, PointerSensor } from "@dnd-kit/dom";

const ignoredTargets = '[data-no-drag],input,select,textarea,[role="checkbox"],[role="dialog"]';

export const scheduleSensors = [
  PointerSensor.configure({
    activationConstraints: (event) =>
      event.pointerType === "touch"
        ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
        : [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: ({ target }) =>
      target instanceof Element && !!target.closest(ignoredTargets),
  }),
  // Enter keeps opening the editor of the focused card or task.
  KeyboardSensor.configure({
    keyboardCodes: {
      start: ["Space"],
      cancel: ["Escape"],
      end: ["Space", "Enter", "Tab"],
      up: ["ArrowUp"],
      down: ["ArrowDown"],
      left: ["ArrowLeft"],
      right: ["ArrowRight"],
    },
  }),
];
