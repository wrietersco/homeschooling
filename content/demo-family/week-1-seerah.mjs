// Week 1, Seerah: the House, the year of the elephant and the childhood of Muhammad ﷺ.
import { activity, story } from "./helpers.mjs";

export const SEERAH_ACTIVITIES = [
  activity({
    id: "demo-mon-seerah",
    title: "The house in the empty valley",
    type: "story_reading",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Read together. Tap a sentence to hear it. Then tell the story back in your own words.",
    parent: {
      ready: "A glass of water on the table and the story on the screen. A small box can be the Ka'bah.",
      say: [
        "Before we meet the Prophet ﷺ, we need to see the city where he was born. It is called Makkah.",
        "Long before he was born, it was an empty valley with no water at all.",
      ],
      ask: [
        ["Who did Hajar trust?", "Allah."],
        ["What did Allah give them in the valley?", "The water of Zamzam."],
        ["Who built the House together?", "Ibrahim and his son Isma'il."],
      ],
      stuck: "Act out the search for water: walk quickly between two chairs, then pretend to find the spring and take a sip together.",
    },
    walkthrough:
      "You read one sentence, Zayd reads the next. Stop after the water appears and ask how Hajar must have felt. After the story he puts the box on the table and tells you who built it.",
    sources: [
      { claim: "Ibrahim left Hajar and baby Isma'il in the valley with dates and a water skin; she said Allah would not neglect them.", refs: ["bukhari:3364"] },
      { claim: "She went between Safa and Marwa seven times, and Allah sent the water of Zamzam.", refs: ["bukhari:3364"] },
      { claim: "Ibrahim and Isma'il raised the foundations of the House and asked Allah to accept it.", refs: ["quran:2:127"] },
    ],
    ...story(
      "The House in the Empty Valley",
      [
        "Long ago, Makkah was a dry valley. No one lived there and there was no water. Prophet Ibrahim (peace be upon him) left his wife Hajar and their baby son Isma'il there, with some dates and a skin of water. Hajar asked if Allah had told him to do this. He said yes. She said that Allah would not forget them.",
        "Soon the water was gone and the baby was thirsty. Hajar ran between two hills, Safa and Marwa, seven times, looking for help. Then Allah sent water flowing from the ground. It is called Zamzam.",
        "Years later, Ibrahim and Isma'il built a House for Allah there, the Ka'bah. As they built, they asked Allah to accept their work.",
      ],
      [
        ["valley", "low land between hills or mountains"],
        ["Zamzam", "the blessed water in Makkah"],
        ["Ka'bah", "the House built for worshipping Allah"],
      ],
      ["Why did Hajar run between the two hills?", "What did Ibrahim and Isma'il ask Allah while they built?"],
    ),
  }),
  activity({
    id: "demo-tue-seerah",
    title: "The elephant that would not go",
    type: "story_reading",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Read together. Tap a sentence to hear it. Then act out the elephant sitting down.",
    parent: {
      ready: "The box from yesterday for the Ka'bah and a toy animal, or a sock puppet, for the elephant.",
      say: [
        "Yesterday we saw the House being built. Today someone wants to knock it down.",
        "Watch what Allah does.",
      ],
      ask: [
        ["What did the man want to do?", "Destroy the Ka'bah."],
        ["Who stopped the elephant?", "Allah."],
        ["When you feel small, who can you ask?", "Allah."],
      ],
      stuck: "Let him be the elephant: he walks happily every way except toward the box.",
    },
    walkthrough:
      "Read the first paragraph and ask what Zayd thinks will happen. After the elephant sits down, pause and let him act it. Finish with the question about who to ask when we feel small.",
    sources: [
      { claim: "The man was Abrahah, a ruler from Yemen, who came with an army and an elephant; the elephant knelt and would not go. These details are sirah reports.", refs: ["sirah:ibn-hisham"] },
      { claim: "The Prophet ﷺ spoke of Allah as the One who held back the elephant.", refs: ["bukhari:2731"] },
      { claim: "Allah sent birds in flocks that threw stones of baked clay, and the army was destroyed.", refs: ["quran:105:1-5"] },
      { claim: "Sirah scholars place the birth of the Prophet ﷺ in the Year of the Elephant.", refs: ["sirah:ibn-hisham"] },
    ],
    ...story(
      "The Elephant That Would Not Go",
      [
        "The books of the Seerah tell us about a ruler in Yemen named Abrahah. He wanted to knock down the Ka'bah. He set off with a big army, and with them came a huge elephant.",
        "When they came near Makkah, the elephant knelt down. When they turned it another way, it got up and walked. When they turned it to the Ka'bah, it would not go. Allah had stopped it.",
        "Then Allah sent birds, flock after flock, throwing small stones of baked clay. The army was beaten, for Allah chose to protect His House. People called that time the Year of the Elephant. In that year, Muhammad ﷺ was born.",
      ],
      [
        ["army", "many people who have come to fight"],
        ["flock", "a group of birds flying together"],
        ["protect", "to keep safe"],
      ],
      ["Which way would the elephant not walk?", "What did Allah send?"],
    ),
  }),
  activity({
    id: "demo-thu-seerah",
    title: "The orphan who was cared for",
    type: "story_reading",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Read together. Stop after each part and hold up one finger for each person who cared for him.",
    parent: {
      ready: "A cosy seat. This story has sad moments, so sit close to him.",
      say: [
        "Today the story has a sad part and a warm part.",
        "Allah looked after Muhammad ﷺ through the people around him.",
      ],
      ask: [
        ["Who cared for him after his mother?", "His grandfather, and then his uncle Abu Talib."],
        ["How can we be kind to someone who feels alone?", "Invite them to play, share food, sit with them."],
      ],
      stuck: "If he becomes upset, reassure him and jump to the warm part: many people loved and looked after him. Return another day.",
    },
    walkthrough:
      "Read slowly. When his mother dies, pause and let Zayd say what he feels, without hurrying him. Then ask him to name the people who look after him.",
    sources: [
      { claim: "His mother died when he was about six; his grandfather Abd al-Muttalib and then his uncle Abu Talib cared for him. Sirah reports.", refs: ["sirah:ibn-hisham"] },
      { claim: "Allah reminded him: Did He not find you an orphan and give you shelter?", refs: ["quran:93:6"] },
      { claim: "He looked after sheep in Makkah, and said every prophet had been a shepherd.", refs: ["bukhari:2262"] },
    ],
    ...story(
      "The Orphan Who Was Cared For",
      [
        "The books of the Seerah tell us that Muhammad ﷺ was about six years old when his mother died. He had lost his father and now his mother. A child like this is called an orphan.",
        "His grandfather, Abd al-Muttalib, took him in and loved him very much. When his grandfather died, his uncle Abu Talib looked after him.",
        "Allah never left him. In the Qur'an, Allah reminds him that He found him an orphan and gave him shelter. As he grew, he looked after sheep. A shepherd must be gentle and watchful.",
      ],
      [
        ["orphan", "a child who has lost a parent, especially a father"],
        ["shelter", "a safe place"],
        ["shepherd", "a person who looks after sheep"],
      ],
      ["Name two people who looked after him.", "Why does a shepherd need to be gentle?"],
    ),
  }),
];
