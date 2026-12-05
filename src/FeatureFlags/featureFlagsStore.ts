// stores/featureFlags.js
import { getOptionalHostConfigurationApi } from "@/AppServices/applicationHost";
import { defineStore } from "pinia";
import { ref } from "vue";

export const useFeatureFlagsStore = defineStore("featureFlags", () => {
  const flags = ref<Record<string, any>>({});
  const loading = ref(false);
  const error = ref();
  const lastFetched = ref<Date>();

  async function fetchFlags() {
    const configuration = getOptionalHostConfigurationApi();
    if (!configuration) return;
    loading.value = true;
    error.value = null;

    try {
      flags.value = await configuration.readFeatureFlags();
      lastFetched.value = new Date();
    } catch (e) {
      console.error("flags fetch error", e);
    } finally {
      loading.value = false;
    }
  }

  function isEnabled(flagName: string) {
    return flags.value?.[flagName]?.enabled === true;
  }

  function shouldRefresh(maxAgeMinutes = 5) {
    if (!getOptionalHostConfigurationApi()) return false;
    if (!lastFetched.value) return true;
    const ageMs = Date.now() - lastFetched.value.getTime();
    return ageMs > maxAgeMinutes * 60 * 1000;
  }

  return {
    flags,
    loading,
    error,
    lastFetched,
    fetchFlags,
    isEnabled,
    shouldRefresh,
  };
});
