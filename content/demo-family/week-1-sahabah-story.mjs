// Week 1: the Story of Islam (Adam) and the Sahabah (Khadijah, may Allah be
// pleased with her).
import { activity, lesson, dialogue } from "./helpers.mjs";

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
    id: "demo-wed-sahabah",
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
];
