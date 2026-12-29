// Week 1, Science: living things, a sprouting bean and clean hands.
import { activity, worksheet } from "./helpers.mjs";

export const SCIENCE_ACTIVITIES = [
  activity({
    id: "demo-wed-science",
    title: "Living or not? Start a bean",
    type: "physical",
    subjectId: "demo-science",
    minutes: 20,
    instructions: "Sort things into living and not living, then plant a bean in cotton and watch it.",
    parent: {
      ready: "A few dried beans, cotton wool or kitchen paper, a clear cup, water, and six things to sort such as a leaf, a stone, a spoon and a plant. A grown-up handles the beans; dried beans are not for eating raw.",
      say: [
        "Living things grow, take in food and water, and can make more of their own kind.",
        "Allah tells us that He sends down water from the sky and brings out plants with it. Let us watch one start.",
      ],
      ask: [
        ["Is a stone alive? How do you know?", "No. It does not grow or need water."],
        ["What do you think the bean will do?", "Any guess, such as grow a root. We will check."],
      ],
      stuck: "Go outside and find two living things and one that is not. Plant the bean together afterwards.",
    },
    walkthrough:
      "Zayd sorts the six things into two piles and explains one. He puts damp cotton and two beans in the cup, sets it by a window and draws day one. Look again each morning for a week.",
    sources: [
      { claim: "Living things share life processes such as growth and reproduction.", refs: ["web:sciencelearn"] },
      { claim: "Allah sends down water and brings out plants with it.", refs: ["quran:6:99"] },
    ],
    ...worksheet(
      "Know two things living things do, and have a bean started to watch.",
      ["Dried beans", "Cotton wool or kitchen paper", "Clear cup", "Water", "Six things to sort"],
      [
        ["Sort six things into two piles: living and not living.", "A fallen leaf was part of a living thing. Talk about it."],
        ["Put damp cotton in the cup and tuck two beans against the side.", "Damp, not swimming."],
        ["Stand the cup near a window."],
        ["Draw what you see today."],
        ["Look each morning. Add a little water if the cotton is dry, and wash your hands after touching it."],
      ],
      ["What two things do living things do?", "What did you guess the bean will do?"],
    ),
  }),
  activity({
    id: "demo-fri-science",
    title: "Clean hands, and ready for Jumu'ah",
    type: "physical",
    subjectId: "demo-science",
    minutes: 30,
    instructions: "Test water against soap, then get clean and ready for Friday.",
    parent: {
      ready: "A drop of cooking oil, a pinch of cinnamon or cocoa, soap, water, a towel and clean clothes.",
      say: [
        "Germs are tiny living things, too small to see. Some can make us ill, and washing with soap helps to remove them.",
        "Friday is a special day. The Prophet ﷺ taught us to come to Jumu'ah clean and to listen quietly.",
      ],
      ask: [
        ["Which washed better, water alone or soap?", "Soap."],
        ["How long should we wash?", "About twenty seconds."],
        ["What do we do while the imam speaks?", "Stay quiet and listen."],
      ],
      stuck: "Sing a short song while washing. If you cannot go to the mosque, get ready all the same and sit together.",
    },
    walkthrough:
      "Rub oil and cinnamon on both your hands. Rinse one with water only and wash the other with soap, then compare. Zayd washes, dresses, and you send blessings on the Prophet ﷺ together.",
    sources: [
      { claim: "Wash hands with soap for about 20 seconds.", refs: ["web:nhs-handwashing"] },
      { claim: "Bathing, being clean, using scent and listening quietly on Friday are taught.", refs: ["bukhari:883", "bukhari:880"] },
      { claim: "Whoever sends one blessing on the Prophet ﷺ, Allah blesses that person ten times.", refs: ["muslim:408"] },
      { claim: "The cinnamon stands in for dirt; it is not germs.", refs: ["own"] },
    ],
    ...worksheet(
      "See that soap cleans better than water alone, and be ready for Friday prayer.",
      ["Cooking oil", "Cinnamon or cocoa", "Soap and water", "Towel", "Clean clothes"],
      [
        ["Rub one drop of oil and a pinch of cinnamon on both hands."],
        ["Rinse one hand with water only. Look at it."],
        ["Wash the other hand with soap for twenty seconds. Look again."],
        ["Wash or bathe, clean your teeth and put on clean clothes."],
        ["Send blessings on the Prophet ﷺ ten times.", "Count on your fingers."],
      ],
      ["What did soap do that water did not?"],
    ),
  }),
];
