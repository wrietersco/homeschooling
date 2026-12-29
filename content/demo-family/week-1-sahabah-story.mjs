// Week 1: The Story of Islam (Adam, the map, getting ready for Jumu'ah) and the
// Sahabah (Khadijah, may Allah be pleased with her).
import { activity, lesson, worksheet, dialogue } from "./helpers.mjs";

export const STORY_ACTIVITIES = [
  activity({
    id: "demo-mon-story",
    title: "Adam: the first person",
    type: "teaching",
    subjectId: "demo-story",
    minutes: 25,
    instructions: "Listen to the story of the first person, then name things around the room.",
    parent: {
      ready: "A lump of soil or play dough in a bowl, and five objects from the room.",
      say: [
        "Every story has a beginning. Ours begins with the first person, Prophet Adam (peace be upon him).",
        "Allah made him from clay and taught him the names of things.",
      ],
      ask: [
        ["Who taught Adam the names?", "Allah."],
        ["Who gave you your mind to learn?", "Allah."],
        ["What would you like Allah to help you learn?", "Any honest answer."],
      ],
      stuck: "Turn it into a naming race: you point, he names. Then let him point and you name.",
    },
    walkthrough:
      "Let Zayd press the dough while you read. Then point to five objects and he names each one. Say: Allah taught the first person names, and He lets you learn them too.",
    sources: [
      { claim: "Allah created the human being from clay.", refs: ["quran:38:71-72"] },
      { claim: "Allah told the angels He would place a successor on the earth, and taught Adam the names.", refs: ["quran:2:30-33"] },
      { claim: "Allah honoured the children of Adam.", refs: ["quran:17:70"] },
    ],
    ...lesson({
      title: "The First Person",
      paragraphs: [
        "Before there were any people, there was the sky, the earth and the angels. Allah told the angels that He would place someone on the earth.",
        "Allah made Adam (peace be upon him) from clay and gave him life. Then Allah taught him the names of things. The angels did not know these names, and Adam told them.",
        "Allah gave people minds so that we can learn. He also honoured the children of Adam. You are one of them.",
      ],
      moral: "Learning is a gift from Allah.",
      discussion: [
        "What is something you know now that you did not know last year?",
        "Why is it a good thing to ask when we do not know?",
      ],
      tips: [
        "Say the story in your own words if that feels easier.",
        "If he asks something you do not know, say: that is a good question, let us find out.",
      ],
      watchFor: [
        "Questions about what Allah looks like. Say simply: nothing is like Him, and that is in the Qur'an.",
        "Drawing people or angels. Gently suggest trees, sky and earth.",
      ],
      encourage: ["What a thoughtful question.", "You remembered who taught the names."],
    }),
  }),
  activity({
    id: "demo-tue-map",
    title: "Where is it? Our first map",
    type: "physical",
    subjectId: "demo-story",
    minutes: 25,
    instructions: "Draw a simple map with Makkah, Yemen and Syria.",
    parent: {
      ready: "A large sheet of paper, colours, three small objects as markers. A globe or a phone map helps but is not needed.",
      say: [
        "Stories happen in real places. Makkah is in Arabia.",
        "Yemen is south of Makkah, at the bottom. Syria is north, at the top.",
      ],
      ask: [
        ["Which is at the top of our map, Yemen or Syria?", "Syria."],
        ["Which way did the elephant army come from?", "From Yemen, in the south."],
      ],
      stuck: "Make the map with cushions on the floor and let him jump from Makkah to Yemen to Syria.",
    },
    walkthrough:
      "You draw a simple shape for Arabia. Zayd puts a square for the Ka'bah in Makkah, colours Yemen green at the bottom and Syria brown at the top, then moves a marker from Yemen to Makkah.",
    sources: [
      { claim: "Abrahah's army came from Yemen. Sirah report.", refs: ["sirah:ibn-hisham"] },
      { claim: "The Quraysh made winter and summer journeys, known in the books of tafsir as journeys to Yemen and Syria.", refs: ["quran:106:1-2", "sirah:ibn-hisham"] },
    ],
    ...worksheet(
      "A map you can keep on the wall and add to every week.",
      ["Large paper", "Colours", "Three small objects"],
      [
        ["Draw a big shape for Arabia in the middle of the paper.", "It does not need to be exact."],
        ["Mark Makkah on the left side, near the sea, with a small black square.", "That is for the Ka'bah."],
        ["Write Yemen at the bottom and Syria at the top."],
        ["Move a marker from Yemen to Makkah and tell the elephant story."],
        ["Pin the map on the wall. We will add Madinah later."],
      ],
      ["Can you point to Makkah without help?", "Which way is north on your map?"],
    ),
  }),
  activity({
    id: "demo-wed-story",
    title: "Adam says sorry",
    type: "teaching",
    subjectId: "demo-story",
    minutes: 20,
    instructions: "Listen, then practise saying sorry to Allah and to each other.",
    parent: {
      ready: "Nothing but a calm moment. Choose a time when nobody is in trouble.",
      say: [
        "Everyone makes mistakes. The first person did too.",
        "What matters is what we do next.",
      ],
      ask: [
        ["What did Adam and his wife do after the mistake?", "They said sorry to Allah and asked for forgiveness."],
        ["Did Allah forgive Adam?", "Yes. Allah is very forgiving."],
        ["What can you do after a mistake?", "Say sorry, and try to put it right."],
      ],
      stuck: "Drop something on purpose, say sorry and fix it. Then ask him to show you his way.",
    },
    walkthrough:
      "Read the story. Teach the short prayer in English first: Our Lord, we have wronged ourselves, forgive us. Then share one small mistake of your own and say what you did next.",
    sources: [
      { claim: "Adam and his wife lived in the Garden and were told not to go near one tree; Shaytan tricked them.", refs: ["quran:7:19-22"] },
      { claim: "They said: Our Lord, we have wronged ourselves; if You do not forgive us and have mercy on us we will be lost.", refs: ["quran:7:23"] },
      { claim: "Allah accepted Adam's repentance.", refs: ["quran:2:37"] },
    ],
    ...lesson({
      title: "The Tree in the Garden",
      paragraphs: [
        "Adam and his wife lived in a beautiful Garden. They could eat what they liked, but Allah told them not to go near one tree.",
        "Shaytan, the enemy of people, tricked them, and they ate from it. Then they knew they had done wrong.",
        "They said: Our Lord, we have wronged ourselves. Please forgive us and have mercy on us. Allah accepted Adam's sorry, for He is very merciful.",
      ],
      moral: "When we do wrong, we turn back to Allah. He loves to forgive.",
      discussion: [
        "Why is it brave to say sorry?",
        "What helps you when you feel bad about a mistake?",
      ],
      tips: [
        "Say sorry to your child when you owe it. It teaches more than the story.",
        "Keep the mood hopeful. The story ends with forgiveness.",
      ],
      watchFor: [
        "A child who is very hard on himself. Remind him that Allah forgives and you do too.",
        "Using the story to scold. Save corrections for another time.",
      ],
      encourage: ["Thank you for being honest.", "You put it right. Well done."],
    }),
  }),
  activity({
    id: "demo-fri-jumuah",
    title: "Getting ready for Jumu'ah",
    type: "physical",
    subjectId: "demo-story",
    minutes: 30,
    instructions: "Get clean and ready for Friday, then send blessings on the Prophet ﷺ.",
    parent: {
      ready: "A bath or shower, clean clothes, a toothbrush. Perfume or scented oil if you have it.",
      say: [
        "Friday is a special day for Muslims, the day of Jumu'ah.",
        "The Prophet ﷺ taught us to come to it clean, and to listen quietly to the talk.",
      ],
      ask: [
        ["How do we get ready?", "Wash, clean teeth, wear clean clothes."],
        ["What do we do when the imam is speaking?", "We stay quiet and listen."],
      ],
      stuck: "Let him choose his own clothes and pack them himself. If you cannot go to the mosque, get ready all the same and sit together.",
    },
    walkthrough:
      "Zayd washes and dresses. On the way, or at the table, you each send a blessing on the Prophet ﷺ ten times, counting on fingers. Agree on a quiet sign for when he needs you during the talk.",
    sources: [
      { claim: "Bathing, being clean, using scent and listening quietly to the imam on Friday are taught.", refs: ["bukhari:883", "bukhari:880"] },
      { claim: "Whoever sends one blessing on the Prophet ﷺ, Allah blesses that person ten times.", refs: ["muslim:408"] },
      { claim: "Believers are called to the Friday prayer.", refs: ["quran:62:9"] },
    ],
    ...worksheet(
      "Be ready for Friday prayer, clean, calm and glad to go.",
      ["Water and soap", "Toothbrush", "Clean clothes"],
      [
        ["Wash or bathe.", "Make it a happy part of Friday."],
        ["Clean your teeth."],
        ["Put on clean clothes."],
        ["Send blessings on the Prophet ﷺ ten times.", "Count on your fingers. Allah blesses ten times for each one."],
        ["At the mosque or at home, sit quietly and listen for one good thing."],
      ],
      ["What is one good thing you heard today?"],
    ),
  }),
];

export const SAHABAH_ACTIVITIES = [
  activity({
    id: "demo-tue-sahabah",
    title: "Khadijah: she stood by him",
    type: "teaching",
    subjectId: "demo-sahabah",
    minutes: 20,
    instructions: "Meet Khadijah, the wife of the Prophet ﷺ, and learn how to comfort someone.",
    parent: {
      ready: "A small blanket. Think of one good thing you can honestly say about your child.",
      say: [
        "Today we meet Khadijah (may Allah be pleased with her). She was the wife of the Prophet ﷺ.",
        "When he was frightened, she did not laugh and she did not run. She comforted him.",
      ],
      ask: [
        ["What did he ask for when he came home?", "To be covered."],
        ["What good things did she remind him of?", "Keeping family ties, helping the poor, welcoming guests, helping people in trouble."],
        ["How can you comfort someone?", "Sit close, bring a blanket, say something kind and true."],
      ],
      stuck: "Play it: you pretend to be worried and he fetches the blanket and says one kind true thing.",
    },
    walkthrough:
      "Read the story. Wrap the blanket round Zayd and tell him two good things you have seen him do. Then swap, and let him do the same for you.",
    sources: [
      { claim: "After the first revelation he asked to be covered; Khadijah said Allah would never disgrace him, because he kept family ties, helped the poor, honoured guests and helped those in trouble.", refs: ["bukhari:3"] },
      { claim: "Khadijah is praised as the best woman of her time.", refs: ["bukhari:3815"] },
    ],
    ...lesson({
      title: "Cover Me",
      paragraphs: [
        "One day the Prophet ﷺ came home from the cave of Hira with his heart beating fast. Something very great had happened. The first words of the Qur'an had been sent to him. He asked to be covered.",
        "His wife Khadijah (may Allah be pleased with her) covered him until he felt calm. He told her everything.",
        "She told him that Allah would never let him down. She reminded him that he took care of his family, helped poor people, welcomed guests and helped people in trouble.",
      ],
      moral: "A good friend comforts, and reminds us of the good we do.",
      discussion: [
        "Who comforts you when you are scared?",
        "Which of those four good things could we do this week?",
      ],
      tips: [
        "Keep the telling calm and warm.",
        "Choose one of the four good deeds and plan it together today.",
      ],
      watchFor: [
        "He may ask about the cave. Say: we will hear that story fully in week three.",
      ],
      encourage: ["You knew just how to make me feel better.", "You noticed I was tired. Thank you."],
    }),
  }),
  activity({
    id: "demo-thu-sahabah",
    title: "Acting it out: words that help",
    type: "conversation",
    subjectId: "demo-sahabah",
    minutes: 15,
    instructions: "Act out the talk between a parent and a child about Khadijah. Then make up your own.",
    parent: {
      ready: "Two chairs. You take one part, your child takes the other.",
      say: [
        "We will have a little talk about Khadijah (may Allah be pleased with her). Then you can change it.",
      ],
      ask: [
        ["What did the angel Jibril bring to her?", "Greetings from Allah, and news of a home in Paradise."],
        ["How did the Prophet ﷺ show he remembered her?", "He spoke of her often and sent food to her friends."],
      ],
      stuck: "Let him only listen to the first time and join in the second time.",
    },
    walkthrough:
      "You read the parent lines and Zayd reads or repeats the child lines. Then ask him to think of a friend of a person he loves, and something he could give them.",
    sources: [
      { claim: "Jibril told the Prophet ﷺ to give Khadijah greetings from her Lord and from himself, and news of a house in Paradise with no noise and no tiredness.", refs: ["bukhari:3820"] },
      { claim: "After her death he often mentioned her and sent meat to her friends.", refs: ["bukhari:3818"] },
    ],
    ...dialogue("The Friends of Khadijah", "A parent and a child talk at the kitchen table.", [
      ["Parent", "parent", "Did you know that Allah sent greetings to Khadijah, may Allah be pleased with her?"],
      ["Child", "child", "Greetings from Allah? How?"],
      ["Parent", "parent", "The angel Jibril told the Prophet ﷺ to pass them on, with news of a home in Paradise."],
      ["Child", "child", "What is that home like?"],
      ["Parent", "parent", "A peaceful one, with no noise and no tiredness."],
      ["Child", "child", "Did the Prophet ﷺ remember her after she died?"],
      ["Parent", "parent", "Yes. He often spoke of her, and he sent food to her friends."],
      ["Child", "child", "Then I will take a plate of food to our neighbour, Grandma's friend."],
    ]),
  }),
  activity({
    id: "demo-fri-retell",
    title: "Tell it back: our week",
    type: "conversation",
    subjectId: "demo-sahabah",
    minutes: 20,
    instructions: "Tell someone what you learned this week, in your own words.",
    parent: {
      ready: "The map from Tuesday, the Seerah book page and a warm drink. Invite whoever is at home.",
      say: [
        "This week we went from an empty valley to a woman who comforted the Prophet ﷺ.",
        "You be the teacher and we will be your pupils.",
      ],
      ask: [
        ["Which story did you like best?", "Any story, with one thing that happened in it."],
        ["What good thing did you do because of this week?", "One real action, however small."],
      ],
      stuck: "Hold up one thing at a time, the box, the map, the blanket, and let it remind him.",
    },
    walkthrough:
      "Zayd shows the map and says where the elephant came from. He tells one thing Khadijah did. You write his best sentence on a card and keep it in the Seerah book.",
    sources: [
      { claim: "The stories retold are those of the week; see the sources for each day.", refs: ["quran:2:127", "quran:105:1-5", "bukhari:3"] },
    ],
    ...dialogue("You Are the Teacher", "The family asks and the child answers.", [
      ["Parent", "parent", "Teacher, where does our story begin?"],
      ["Child", "child", "In a dry valley called Makkah."],
      ["Parent", "parent", "Who did Allah stop before it reached the Ka'bah?"],
      ["Child", "child", "The elephant and the army."],
      ["Parent", "parent", "And what did Khadijah, may Allah be pleased with her, teach you?"],
      ["Child", "child", "To comfort someone and remind them of the good they do."],
      ["Parent", "parent", "Thank you, teacher. I learned something too."],
    ]),
  }),
];
