// Week-scoped live store for calendarDays blocks. Maintains one onSnapshot
// listener per day of the selected week; tears them all down and re-binds
// when the week or family changes.
import { defineStore } from "pinia";
import { ref } from "vue";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { calendarKey, presentBlocks } from "@/lib/demo";

export const usePlannerStore = defineStore("planner", () => {
  // { "YYYY-MM-DD": [block, ...] }
  const dayBlocks = ref({});
  const unsubs = [];
  // Days that have answered at least once, and whether any day failed.
  const loadedKeys = ref([]);
  const error = ref(false);

  function bind(familyId, dateKeys) {
    unsubs.forEach((fn) => fn());
    unsubs.length = 0;
    dayBlocks.value = Object.fromEntries(dateKeys.map((k) => [k, []]));
    loadedKeys.value = [];
    error.value = false;

    for (const dateKey of dateKeys) {
      const q = query(
        collection(db, "families", familyId, "calendarDays", calendarKey(dateKey), "blocks"),
        orderBy("scheduledTime", "asc"),
        orderBy("createdAt", "asc")
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          dayBlocks.value[dateKey] = presentBlocks(snap.docs.map((d) => ({ id: d.id, ...d.data() })), dateKey);
          if (!loadedKeys.value.includes(dateKey)) loadedKeys.value.push(dateKey);
        },
        () => {
          dayBlocks.value[dateKey] = [];
          error.value = true;
        }
      );
      unsubs.push(unsub);
    }
  }

  function unbind() {
    unsubs.forEach((fn) => fn());
    unsubs.length = 0;
    dayBlocks.value = {};
    loadedKeys.value = [];
    error.value = false;
  }

  return { dayBlocks, loadedKeys, error, bind, unbind };
});
