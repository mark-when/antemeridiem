import { ref, type Ref } from "vue";
import { usePageStore } from "@/Pages/pageStore";

export const useMovePages = (
  buttons: Ref<HTMLButtonElement[]>,
  paneId?: number
) => {
  const moveFrom = ref(undefined as number | undefined);
  const moveTo = ref(undefined as number | undefined);
  const translations = ref({} as { [index: number]: number });
  const pageStore = usePageStore();

  const doneMoving = () => {
    if (isNaN(moveFrom.value as number) || isNaN(moveTo.value as number)) {
      return;
    }

    pageStore.movePages(moveFrom.value!, moveTo.value!, paneId);
    moveFrom.value = undefined;
    moveTo.value = undefined;
    translations.value = {};
  };

  const moving = (pageIndex: number, translationAmount: number) => {
    moveFrom.value = pageIndex;
    const positions = buttons.value.map((button) => {
      const from = button.offsetLeft;
      const to = from + button.offsetWidth;
      return {
        from,
        to,
        midpoint: (to + from) / 2,
      };
    });
    const movingButton = positions[pageIndex];
    const newRightEdge = movingButton.to + translationAmount;
    const newLeftEdge = movingButton.from + translationAmount;

    let leftOf = positions.length - 1;
    let rightOf = 0;
    for (let i = 0; i < positions.length; i++) {
      const buttonPosition = positions[i];
      if (newRightEdge > buttonPosition.midpoint) {
        rightOf = Math.max(i, rightOf);
      }
      if (newLeftEdge < buttonPosition.midpoint) {
        leftOf = Math.min(leftOf, i);
      }
    }
    const newIndex = translationAmount < 0 ? leftOf : rightOf;

    moveTo.value = newIndex;

    const rangeStart = Math.min(newIndex, pageIndex);
    const rangeEnd = Math.max(newIndex, pageIndex);
    // Measure adjacent slots so the divider and themed gaps move with each tab.
    for (let i = 0; i < positions.length; i++) {
      if (i >= rangeStart && i <= rangeEnd) {
        if (i === pageIndex) {
          continue;
        }
        const neighbor = i > pageIndex ? i - 1 : i + 1;
        translations.value[i] = positions[neighbor].from - positions[i].from;
      } else {
        translations.value[i] = 0;
      }
    }
  };

  return {
    moving,
    doneMoving,
    translations,
  };
};
