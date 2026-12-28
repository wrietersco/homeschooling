// One successful saved activity is the parent-facing package unit.
export const learningAllowances = {
  activities: { label: "Prepared learning activities", description: "One new or refreshed activity with ready-to-use learning content. Includes parent guidance and age-appropriate exercises, stories, reading or practice. Illustrations are included where relevant. Saved activities can be reused without another activity charge." },
  text: { label: "Preparation requests", description: "Supporting limit for curriculum planning, activity preparation, scheduling and Guide. Each model call or retry counts; these are not additional activities." },
  image: { label: "Illustration requests", description: "Supporting limit for new activity pictures, including generation retries. Not every activity needs a picture." },
  tts: { label: "Read-aloud recordings", description: "New audio for learning materials. Requests count; replaying saved audio does not." },
  liveMinutes: { label: "Learning companion minutes", description: "Optional Explore conversations with the interactive companion. These are not teacher-led classes. Starting a session reserves its allowed minutes." },
};
export const learningFeatures = [
  { title: "Learning planned for your child", description: "Build a curriculum around age, interests and developing skills, across the subjects you choose." },
  { title: "Activities ready to use", description: "Reading, stories, maths problems, language practice and more, with learning content and clear parent guidance." },
  { title: "A practical family routine", description: "Put activities in your planner, record progress and return to saved activities for more practice." },
  { title: "Help teaching at home", description: "Worked examples and learning guidance help you lead each activity. Ask Guide when you need support." },
];
export const packageDescriptions = {
  trial: { eyebrow: "A first day of learning", description: "Try a small collection of prepared activities and see how learning at home works for your child." },
  basic: { eyebrow: "Your monthly learning routine", description: "Build a balanced collection of activities across your child's subjects, ready for regular learning at home." },
  premium: { eyebrow: "A larger learning collection", description: "Prepare more activities for wider subject coverage, extra practice or learning together as a family." },
};
export const packageStates = { pending: "Not activated", active: "Ready to learn", scheduled: "Starts soon", expired: "Ready for renewal", suspended: "Access paused", cancelled: "Cancelled", invalid: "Contact the administrator" };

// Free Wikido vs a family package: one wording for the public landing page
// (scripts/seo/landing.mjs) and the packages page. No prices or allowance
// numbers here: the superadmin changes those in Firestore.
export const wikidoComparison = [
  { label: "Wikido pictures, audio and story mode", free: true, pack: true },
  { label: "Use without an account", free: true, pack: false },
  { label: "A curriculum planned around each child", free: false, pack: true },
  { label: "Prepared activities with worked examples and parent guidance", free: false, pack: true },
  { label: "Family planner and progress records", free: false, pack: true },
  { label: "Guide, for your questions about teaching", free: false, pack: true },
  { label: "Explore, a learning companion your child talks with", free: false, pack: true },
  { label: "Phonics playground", free: false, pack: true },
];
export const familyBenefits = {
  parents: [
    { title: "Less time preparing", text: "Activities are prepared for you with learning content, worked examples and guidance. You read them through and use them." },
    { title: "Knowing what to teach next", text: "A curriculum is built around your child's age, interests and developing skills, across the subjects you choose." },
    { title: "A routine you can see", text: "Put activities in the family planner, record progress and come back to saved ones for more practice." },
    { title: "Help when you are unsure", text: "Ask Guide about your children, their curriculum, activities and what you have observed." },
  ],
  children: [
    { title: "Practice at their own level", text: "Activities are planned around what your child is developing, and a saved one can be repeated as often as needed." },
    { title: "Someone to ask", text: "Explore is a voice companion that answers in stories and helps with things like speech, maths and reading." },
    { title: "Playing with sounds", text: "In Phonics, your child builds words from letter sounds and hears them spoken." },
    { title: "Games", text: "A Games area gathers playful practice in one place, including maths games." },
  ],
};
export const packageNote = "Every package includes the same learning tools; how long it lasts and how much it can prepare differ. Packages and prices are shown after you sign in, and a package starts after the administrator approves it.";
