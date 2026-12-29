// The one template week (Mon 5 to Sun 11 January 2026). The app shows it in every
// week. Saturday and Sunday are free.
export const WEEK = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"];

const day = (date, status, rows) => rows.map(([time, activityId], i) => ({ date, id: `demo-${date}-${i + 1}`, scheduledTime: time, activityId, status }));

export const BLOCKS = [
  ...day("2026-01-05", "done", [["09:00", "demo-mon-quran"], ["09:30", "demo-mon-seerah"], ["10:30", "demo-mon-numbers"], ["14:00", "demo-mon-story"]]),
  ...day("2026-01-06", "done", [["09:00", "demo-tue-quran"], ["09:30", "demo-tue-seerah"], ["10:30", "demo-tue-sahabah"], ["14:00", "demo-tue-map"]]),
  ...day("2026-01-07", "planned", [["09:00", "demo-wed-quran"], ["09:30", "demo-wed-seerah"], ["10:30", "demo-wed-writing"], ["14:00", "demo-wed-story"]]),
  ...day("2026-01-08", "planned", [["09:00", "demo-thu-quran"], ["09:30", "demo-thu-seerah"], ["10:30", "demo-thu-numbers"], ["14:00", "demo-thu-sahabah"]]),
  // Friday is light: two short sessions, getting ready for Jumu'ah, and telling it back.
  ...day("2026-01-09", "planned", [["09:00", "demo-fri-quran"], ["09:30", "demo-fri-seerah"], ["11:00", "demo-fri-jumuah"], ["16:00", "demo-fri-retell"]]),
];

export const SCORES = [
  { id: "demo-score-1", activityId: "demo-mon-quran", completed: true, date: "2026-01-05" },
  { id: "demo-score-2", activityId: "demo-mon-seerah", completed: true, date: "2026-01-05" },
  { id: "demo-score-3", activityId: "demo-mon-numbers", completed: true, date: "2026-01-05" },
  { id: "demo-score-4", activityId: "demo-mon-story", completed: true, date: "2026-01-05" },
  { id: "demo-score-5", activityId: "demo-tue-quran", completed: false, date: "2026-01-06" },
  { id: "demo-score-6", activityId: "demo-tue-seerah", completed: true, date: "2026-01-06" },
  { id: "demo-score-7", activityId: "demo-tue-sahabah", completed: true, date: "2026-01-06" },
];

export const OBSERVATIONS = [
  { id: "demo-note-1", activityId: "demo-mon-quran", date: "2026-01-05", text: "He wanted to press every word to hear it. Said the second line by himself by the end. I learned the meaning of it too." },
  { id: "demo-note-2", activityId: "demo-mon-numbers", date: "2026-01-05", text: "Counting with raisins worked much better than paper. He ate two, so we did the sum again, which he thought was very funny." },
  { id: "demo-note-3", activityId: "demo-tue-quran", date: "2026-01-06", text: "Line seven is long and he got upset. We stopped, walked the string once more and left it for tomorrow." },
  { id: "demo-note-4", activityId: "demo-tue-seerah", date: "2026-01-06", text: "He was the elephant for twenty minutes. Later he told his dad that Allah stopped it, without being asked." },
  { id: "demo-note-5", activityId: "demo-tue-sahabah", date: "2026-01-06", text: "In the evening he brought me a blanket because I looked tired. I did not expect that." },
];
