// The one template week (Mon 5 to Sun 11 January 2026). The app shows it in every
// week. Saturday and Sunday are free.
export const WEEK = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"];

const day = (date, status, rows) => rows.map(([time, activityId], i) => ({ date, id: `demo-${date}-${i + 1}`, scheduledTime: time, activityId, status }));

// Short blocks with breaks: 09:00 to about 11:40, Friday lighter.
const TIMES = ["09:00", "09:30", "10:05", "10:45", "11:20"];
const school = (date, status, ids) => day(date, status, ids.map((id, i) => [TIMES[i], id]));

export const BLOCKS = [
  ...school("2026-01-05", "done", ["demo-mon-quran", "demo-mon-arabic", "demo-mon-maths", "demo-mon-seerah", "demo-mon-story"]),
  ...school("2026-01-06", "done", ["demo-tue-quran", "demo-tue-phonics", "demo-tue-maths", "demo-tue-seerah", "demo-tue-sahabah"]),
  ...school("2026-01-07", "planned", ["demo-wed-quran", "demo-wed-reading", "demo-wed-arabic", "demo-wed-science", "demo-wed-sahabah"]),
  ...school("2026-01-08", "planned", ["demo-thu-quran", "demo-thu-seerah", "demo-thu-maths", "demo-thu-arabic", "demo-thu-writing"]),
  // Friday is light and ends in time to get to Jumu'ah.
  ...day("2026-01-09", "planned", [["09:00", "demo-fri-quran"], ["09:20", "demo-fri-reading"], ["09:55", "demo-fri-maths"], ["10:45", "demo-fri-science"]]),
];

export const SCORES = [
  ["demo-mon-quran", "2026-01-05", true], ["demo-mon-arabic", "2026-01-05", true], ["demo-mon-maths", "2026-01-05", true],
  ["demo-mon-seerah", "2026-01-05", true], ["demo-mon-story", "2026-01-05", true], ["demo-tue-quran", "2026-01-06", false],
  ["demo-tue-phonics", "2026-01-06", true], ["demo-tue-seerah", "2026-01-06", true], ["demo-tue-sahabah", "2026-01-06", true],
].map(([activityId, date, completed], i) => ({ id: `demo-score-${i + 1}`, activityId, date, completed }));
export const OBSERVATIONS = [
  { id: "demo-note-1", activityId: "demo-mon-quran", date: "2026-01-05", text: "He wanted to press every word to hear it. Said the second line by himself by the end. I learned the meaning of it too." },
  { id: "demo-note-2", activityId: "demo-mon-maths", date: "2026-01-05", text: "Counting with raisins worked much better than paper. He ate two, so we did the sum again, which he thought was very funny." },
  { id: "demo-note-3", activityId: "demo-tue-quran", date: "2026-01-06", text: "Line seven is long and he got upset. We stopped, walked the string once more and left it for tomorrow." },
  { id: "demo-note-4", activityId: "demo-tue-seerah", date: "2026-01-06", text: "He was the elephant for twenty minutes. Later he told his dad that Allah stopped it, without being asked." },
  { id: "demo-note-5", activityId: "demo-tue-sahabah", date: "2026-01-06", text: "In the evening he brought me a blanket because I looked tired. I did not expect that." },
  { id: "demo-note-6", activityId: "demo-mon-arabic", date: "2026-01-05", text: "Ba, ta and tha looked the same to him until we counted the dots with our fingers. Now he finds them on the letter cards we made." },
];
