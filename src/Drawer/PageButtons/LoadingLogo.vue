<script setup lang="ts">
import { ref, watch } from "vue";

const props = defineProps<{ loading: boolean }>();

const l11 = ref();
const l12 = ref();
const l13 = ref();

const l21 = ref();
const l22 = ref();
const l23 = ref();

const l31 = ref();
const l32 = ref();
const l33 = ref();

watch(
  () => props.loading,
  (l) => {
    if (l) {
      l11.value.beginElement();
      l21.value.beginElement();
      l31.value.beginElement();

      l12.value.beginElement();
      setTimeout(() => props.loading && l22.value.beginElement(), 700);
      setTimeout(() => props.loading && l32.value.beginElement(), 1400);
    } else {
      l13.value.beginElement();
      l23.value.beginElement();
      l33.value.beginElement();

      l12.value.endElement();
      l22.value.endElement();
      l32.value.endElement();
    }
  }
);
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="1 0 26 26"
    fill="currentColor"
  >
    <path
      d="M 6 1 A 1 1 90 0 0 6 8 H 6 A 2 2 90 1 0 6 1 H 6 Z"
      style="transform-origin: 19% 50%"
    >
      <animate
        ref="l11"
        dur="0.1s"
        begin="indefinite"
        attributeName="d"
        from="M 6 1 A 1 1 90 0 0 6 8 A 2 2 90 1 0 6 1 Z"
        to="M 5 10 A 2 2 90 0 0 5 16 A 2 2 90 0 0 5 10 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
      <animateTransform
        ref="l12"
        attributeName="transform"
        begin="indefinite"
        type="scale"
        dur="1.8s"
        values="1; 1.4; 1"
        repeatCount="indefinite"
      />
      <animate
        ref="l13"
        dur="0.1s"
        begin="indefinite"
        attributeName="d"
        to="M 6 1 A 1 1 90 0 0 6 8 A 2 2 90 1 0 6 1 Z"
        from="M 5 10 A 2 2 90 0 0 5 16 A 2 2 90 0 0 5 10 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
    </path>
    <path
      d="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z"
      style="transform-origin: center"
    >
      <animate
        ref="l21"
        dur="0.2s"
        begin="indefinite"
        attributeName="d"
        from="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z"
        to="M 14 10 A 2 2 90 0 0 14 16 H 14 A 2 2 90 0 0 14 10 H 14 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
      <animateTransform
        ref="l22"
        attributeName="transform"
        begin="indefinite"
        type="scale"
        dur="1.8s"
        values="1; 1.4; 1"
        repeatCount="indefinite"
      />
      <animate
        ref="l23"
        dur="0.2s"
        begin="indefinite"
        attributeName="d"
        to="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z"
        from="M 14 10 A 2 2 90 0 0 14 16 H 14 A 2 2 90 0 0 14 10 H 14 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
      <!-- <animate
        v-if="loading"
        dur="2s"
        repeatCount="indefinite"
        attributeName="d"
        values="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z; M 14 10 A 2 2 90 0 0 14 16 H 14 A 2 2 90 0 0 14 10 H 14 Z; M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z "
        fill="freeze"
        calcMode="spline"
        keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
      ></animate> -->
    </path>
    <path
      d="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z"
      style="transform-origin: 88% 50%"
    >
      <animate
        ref="l31"
        dur="0.3s"
        begin="indefinite"
        attributeName="d"
        from="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z"
        to="M 23 10 A 2 2 90 0 0 23 16 H 23 A 2 2 90 0 0 23 10 H 23 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
      <animateTransform
        ref="l32"
        attributeName="transform"
        begin="indefinite"
        type="scale"
        dur="1.8s"
        values="1; 1.4; 1"
        repeatCount="indefinite"
      />
      <animate
        ref="l33"
        dur="0.3s"
        begin="indefinite"
        attributeName="d"
        to="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z"
        from="M 23 10 A 2 2 90 0 0 23 16 H 23 A 2 2 90 0 0 23 10 H 23 Z"
        fill="freeze"
        calcMode="spline"
        keyTimes="0; 0.25; 0.5; 0.75; 1"
        keySplines="0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1; 0.5 0 0.5 1"
      ></animate>
      <!-- <animate
              v-if="loading"
              dur="2s"
              repeatCount="indefinite"
              attributeName="d"
              values="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z;M 23 10 A 2 2 90 0 0 23 16 H 23 A 2 2 90 0 0 23 10 H 23 Z;M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z "
              fill="freeze"
              calcMode="spline"
              keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
            ></animate> -->
    </path>
  </svg>
</template>

<style scoped></style>
