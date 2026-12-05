import type { CollabUser } from "@/Editor/CodeMirror/collab/collabUser";
import { ref } from "vue";

export const useCollab = (onClose: (f: Function) => void) => {
  const ourCollabUser = ref<CollabUser>();
  const otherCollabUsers = ref<Record<string, CollabUser>>({});
  const loading = ref(false);
  const error = ref();

  return {
    ourCollabUser,
    otherCollabUsers,
    loading,
    error,
    onClose,
  };
};
