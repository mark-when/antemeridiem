<script setup lang="ts">
import type { ViewProvider } from "@/viewProvider";
import ShadowCard from "./ShadowCard.vue";
import { computed, ref, watchEffect } from "vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import TempViz from "./TempViz.vue";
import { hostedServicesEnabled } from "@/ProductPackages/productProfile";
import {
  getBundledManifest,
  manifestUrlForView,
  resolveBundledUrl,
} from "./bundledViews";

const settings = useSettingsStore();

const props = defineProps<{ url: string }>();
const emit = defineEmits<{ (event: "select"): void }>();

defineOptions({
  inheritAttrs: false,
});

const state = ref<"loading" | "idle">("loading");
const viz = ref<ViewProvider>();
const resolvedUrl = computed(
  () => resolveBundledUrl(props.url) ?? props.url ?? "",
);
const manifestUrl = computed(() => manifestUrlForView(resolvedUrl.value));
const parsedUrl = computed(() => {
  try {
    return new URL(resolvedUrl.value, window.location.href);
  } catch (e) {
    console.error(e);
    return undefined;
  }
});
const assetBase = computed(() =>
  parsedUrl.value ? new URL(".", parsedUrl.value).toString() : undefined,
);

watchEffect(async () => {
  const url = resolvedUrl.value;
  if (!url) {
    return;
  }

  const bundledManifest = getBundledManifest(url);
  if (bundledManifest) {
    viz.value = bundledManifest;
    state.value = "idle";
    return;
  }

  if (!manifestUrl.value) {
    viz.value = undefined;
    state.value = "idle";
    return;
  }

  const cachedVp = url.includes("localhost")
    ? null
    : localStorage.getItem(manifestUrl.value);
  let shouldRefresh = true;
  if (cachedVp !== null) {
    try {
      const parsed = JSON.parse(cachedVp) as {
        vp: ViewProvider;
        cached: number;
      };
      viz.value = parsed.vp;
      state.value = "idle";
      shouldRefresh = parsed.cached < Date.now() - 1000 * 60 * 60 * 24;
    } catch (e) {
      console.error(e);
    }
  }
  if (!shouldRefresh) return;
  // Showing a saved custom view in the local picker is not a request to load
  // it. Its manifest and iframe can be fetched after the user selects it.
  if (
    !hostedServicesEnabled &&
    parsedUrl.value?.origin !== window.location.origin
  ) {
    state.value = "idle";
    return;
  }
  try {
    state.value = "loading";
    const resp = await fetch(manifestUrl.value);
    if (resp.ok) {
      const json = await resp.json();
      localStorage.setItem(
        manifestUrl.value,
        JSON.stringify({
          vp: json,
          cached: Date.now(),
        }),
      );
      viz.value = json;
    }
  } catch (e) {
    console.error(e);
  } finally {
    state.value = "idle";
  }
});

const vizIconPath = computed(() => viz.value?.iconSvgPath);
const host = computed(() => {
  if (!parsedUrl.value) return "local";
  const isSameOrigin = parsedUrl.value.origin === window.location.origin;
  return isSameOrigin ? "Bundled" : parsedUrl.value.host;
});

const goToRepo = () => {
  window.open(viz.value?.repo, "_blank")?.focus();
};

const isDeletable = computed(() => {
  return settings.viewUrls.includes(props.url);
});

const del = () => {
  settings.viewUrls.splice(settings.viewUrls.indexOf(props.url), 1);
  if (settings.defaultVisualizationUrl === props.url) {
    settings.defaultVisualizationUrl = undefined;
  }
};

const resolve = (imgSrc: string) => {
  try {
    return new URL(imgSrc).toString();
  } catch (e) {
    if (!assetBase.value) {
      return imgSrc;
    }
    const cleaned = imgSrc.startsWith("/") ? imgSrc.slice(1) : imgSrc;
    try {
      return new URL(cleaned, assetBase.value).toString();
    } catch (err) {
      console.error(err);
      return imgSrc;
    }
  }
};

// Bundled catalogs can contain hosted screenshots. Local UI should display
// available local assets without silently fetching those remote previews.
const screenshots = computed(() =>
  (viz.value?.screenshots ?? []).map(resolve).filter((url) => {
    if (hostedServicesEnabled) return true;
    try {
      return (
        new URL(url, window.location.href).origin === window.location.origin
      );
    } catch {
      return false;
    }
  }),
);
</script>

<template>
  <div class="flex flex-col gap-2 w-full dark:text-zinc-400 text-zinc-500">
    <ShadowCard
      v-bind="$attrs"
      v-if="viz"
      @click="emit('select')"
      class="cursor-pointer group"
    >
      <div class="flex flex-row">
        <div
          class="flex flex-row gap-4 items-center cursor-pointer"
          @click="emit('select')"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            class="h-8 w-8 shrink-0 group-hover:text-theme-500 dark:group-hover:text-theme-400"
          >
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              :d="vizIconPath"
            ></path>
          </svg>
          <div class="flex flex-col col-start-2">
            <div class="">{{ viz.name }}</div>
            <div class="flex flex-row gap-1 text-xs">
              <span>{{ host }}</span>
              ·
              <span>{{ viz.by }}</span>
            </div>
          </div>
        </div>
        <div
          class="ml-auto shrink-0 hidden group-hover:block"
          v-if="isDeletable"
        >
          <button
            class="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:text-zinc-800 dark:active:text-zinc-300 dark:text-zinc-400 text-zinc-600 rounded-sm"
            @click.stop="del"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              ></path>
            </svg>
          </button>
        </div>
      </div>
      <div class="flex flex-row items-center">
        <a
          v-if="viz.repo"
          :href="viz.repo"
          class="text-xs flex flex-row items-center hover:underline gap-1"
          @click.prevent.stop="goToRepo"
          ><span
            ><svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="h-3 w-3"
              v-if="viz.repo?.startsWith('https://github.com')"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path
                d="M5.315 2.1c.791 -.113 1.9 .145 3.333 .966l.272 .161l.16 .1l.397 -.083a13.3 13.3 0 0 1 4.59 -.08l.456 .08l.396 .083l.161 -.1c1.385 -.84 2.487 -1.17 3.322 -1.148l.164 .008l.147 .017l.076 .014l.05 .011l.144 .047a1 1 0 0 1 .53 .514a5.2 5.2 0 0 1 .397 2.91l-.047 .267l-.046 .196l.123 .163c.574 .795 .93 1.728 1.03 2.707l.023 .295l.007 .272c0 3.855 -1.659 5.883 -4.644 6.68l-.245 .061l-.132 .029l.014 .161l.008 .157l.004 .365l-.002 .213l-.003 3.834a1 1 0 0 1 -.883 .993l-.117 .007h-6a1 1 0 0 1 -.993 -.883l-.007 -.117v-.734c-1.818 .26 -3.03 -.424 -4.11 -1.878l-.535 -.766c-.28 -.396 -.455 -.579 -.589 -.644l-.048 -.019a1 1 0 0 1 .564 -1.918c.642 .188 1.074 .568 1.57 1.239l.538 .769c.76 1.079 1.36 1.459 2.609 1.191l.001 -.678l-.018 -.168a5.03 5.03 0 0 1 -.021 -.824l.017 -.185l.019 -.12l-.108 -.024c-2.976 -.71 -4.703 -2.573 -4.875 -6.139l-.01 -.31l-.004 -.292a5.6 5.6 0 0 1 .908 -3.051l.152 -.222l.122 -.163l-.045 -.196a5.2 5.2 0 0 1 .145 -2.642l.1 -.282l.106 -.253a1 1 0 0 1 .529 -.514l.144 -.047l.154 -.03z"
              /></svg></span
          >{{ viz.repo.replace(/https?:\/\//, "") }}</a
        >
      </div>
      <div class="text-sm cursor-pointer">
        {{ viz.description }}
      </div>
      <div
        class="flex flex-row gap-4 overflow-x-auto overflow-y-hidden noScrollBar cursor-pointer"
      >
        <img v-for="sh in screenshots" :src="sh" class="h-56" />
      </div>
    </ShadowCard>
    <TempViz
      v-if="!viz"
      :url="url"
      :state="state"
      :is-deletable="isDeletable"
      @select="emit('select')"
      @del="del"
    ></TempViz>
  </div>
</template>

<style scoped></style>
