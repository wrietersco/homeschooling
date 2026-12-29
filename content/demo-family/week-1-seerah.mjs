// Week 1, Seerah: from the building of the Ka'bah to the childhood and character
// of Muhammad ﷺ, with number, reading and writing work woven in.
import { activity, story, lesson, worksheet, problems } from "./helpers.mjs";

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
    id: "demo-mon-numbers",
    title: "Seven walks and a bag of dates",
    type: "mathematics",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Work out each sum. Use real dates, raisins or buttons to count.",
    parent: {
      ready: "Twenty small things to count, such as dates, raisins or buttons, and two cushions for the two hills.",
      say: [
        "Hajar went between Safa and Marwa seven times. Let us count seven walks.",
        "Then we will do some sums with dates. These numbers are for practice, we made them up.",
      ],
      ask: [
        ["If you have walked four times, how many are left to make seven?", "Three."],
        ["How did you work that out?", "Counting on from four, or taking four from seven."],
      ],
      stuck: "Let him move the dates with his fingers. Skip the last two sums and come back tomorrow.",
    },
    walkthrough:
      "Zayd walks between the cushions and you count aloud together. At four walks, ask how many remain. Then lay out dates for the first sum and let him count before he says a number.",
    sources: [
      { claim: "Hajar went between Safa and Marwa seven times.", refs: ["bukhari:3364"] },
      { claim: "All other numbers in these sums are invented for practice and are not history.", refs: ["own"] },
    ],
    ...problems([
      ["You have walked 4 times between the cushions. You want to walk 7 times. 7 - 4 = ?", "3", "Count on from 4 to 7.", "5, 6, 7 is three more walks."],
      ["A bag has 9 dates. You add 6 more. 9 + 6 = ?", "15", "Put 9 down, then add 6 one at a time.", "9 and 1 is 10, and 5 more is 15."],
      ["There are 15 dates and you eat 3. 15 - 3 = ?", "12", "Take 3 away and count what is left.", "14, 13, 12."],
      ["  12\n+  7\n———", "19", "Add the ones first: 2 and 7.", "2 and 7 is 9, and there is 1 ten, so 19."],
      ["Share 12 dates fairly between 2 people. 12 ÷ 2 = ?", "6", "Give one to you, one to me, until none are left.", "Each person gets 6 dates."],
      ["You have 20 dates and give 8 to neighbours. 20 - 8 = ?", "12", "Take away 8 one at a time.", "20 take away 8 leaves 12."],
    ]),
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
        "Then Allah sent birds, flock after flock, throwing small stones of baked clay. The army was beaten, and the House stayed safe. People called that time the Year of the Elephant. In that year, Muhammad ﷺ was born.",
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
    id: "demo-wed-seerah",
    title: "A baby born in Makkah",
    type: "english_reading",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "You read one sentence, a grown-up reads the next. Circle any word you know.",
    parent: {
      ready: "The story on the screen, a pencil and paper. A calendar to find Monday.",
      say: [
        "Today we meet him: Muhammad ﷺ.",
        "When we hear his name we say a blessing for him: salla Allahu alayhi wa sallam.",
      ],
      ask: [
        ["Which day of the week was he born on?", "Monday."],
        ["What does the name Muhammad ﷺ make you think of?", "Praise: a person who is praised."],
        ["Who looked after him as a baby?", "His mother Aminah, and then Halimah who nursed him."],
      ],
      stuck: "Let him read only the three vocabulary words and you read the rest. Ask him to find Monday on the calendar.",
    },
    walkthrough:
      "Zayd reads the first sentence slowly. Help with Aminah and Abdullah. After the story he finds Monday on the calendar and says the blessing once with you.",
    sources: [
      { claim: "He was born on a Monday.", refs: ["muslim:1162"] },
      { claim: "His names include Muhammad and Ahmad.", refs: ["bukhari:3532"] },
      { claim: "His father Abdullah died before he was born; his mother was Aminah; he was nursed by Halimah of the tribe of Sa'd. Sirah reports.", refs: ["sirah:ibn-hisham"] },
      { claim: "Allah and His angels send blessings on the Prophet ﷺ, and believers are told to do the same.", refs: ["quran:33:56"] },
    ],
    ...story(
      "A Baby Born in Makkah",
      [
        "In Makkah there lived a woman named Aminah. Her husband, Abdullah, died before their baby was born. Then, on a Monday, Aminah had a baby boy.",
        "He was named Muhammad ﷺ. The name means the one who is praised. He later told us that he had other names too, and one of them is Ahmad.",
        "The books of the Seerah say that a kind woman named Halimah took him to her home in the countryside. She fed him and cared for him, and he grew strong in the fresh open air.",
      ],
      [
        ["born", "came into the world"],
        ["praised", "spoken well of"],
        ["nursed", "fed with milk and cared for as a baby"],
      ],
      ["On which day of the week was he born?", "Who took care of him in the countryside?"],
    ),
  }),
  activity({
    id: "demo-wed-writing",
    title: "My Seerah book: page one",
    type: "physical",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Make the first page of your own book about the life of the Prophet ﷺ.",
    parent: {
      ready: "Two sheets of paper folded in half, a pencil and colours. Staple or tie them later.",
      say: [
        "You are going to make your own book about the life of the Prophet ﷺ. This is page one.",
        "Out of respect we do not draw any prophet. We can draw places, things and animals.",
      ],
      ask: [
        ["What happened first in our story this week?", "The valley, the water or the House."],
        ["What will you draw?", "The Ka'bah, the Zamzam water, the elephant or the hills."],
      ],
      stuck: "You write the sentence in dotted letters and he traces it, or he writes only one word: Makkah.",
    },
    walkthrough:
      "Zayd draws the Ka'bah and two hills. He says a sentence: He was born in Makkah. You write it lightly and he writes it underneath. Praise one letter he wrote well.",
    sources: [
      { claim: "He was born in Makkah, in the Year of the Elephant.", refs: ["sirah:ibn-hisham"] },
      { claim: "He was born on a Monday.", refs: ["muslim:1162"] },
    ],
    ...worksheet(
      "A first page with a title, a picture of a place and one sentence in your own writing.",
      ["Folded paper", "Pencil", "Colours"],
      [
        ["Write the title on the front: The Life of the Prophet ﷺ.", "A grown-up may write it first for you to copy."],
        ["Draw a place from this week: the valley, the Ka'bah or the hills.", "We draw places and things, not prophets."],
        ["Say one sentence about your picture.", "For example: He was born in Makkah."],
        ["Write your sentence under the picture.", "Leave a finger space between words."],
        ["Write your name and today's day at the bottom."],
      ],
      ["Does your sentence start with a capital letter?", "Can you read your page to someone?"],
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
  activity({
    id: "demo-thu-numbers",
    title: "The honest market stall",
    type: "mathematics",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Run a little market. Work out each sum with coins or buttons, and always tell the truth about what you sell.",
    parent: {
      ready: "A few coins or buttons and three things from the kitchen to sell, such as an apple, a spoon and a box.",
      say: [
        "The people of Makkah travelled far to buy and sell.",
        "The Prophet ﷺ taught that when the buyer and seller are truthful and show any faults, their trade is blessed.",
      ],
      ask: [
        ["Your apple has a bruise. What should you say to the buyer?", "Show the bruise before they pay."],
        ["What happens if a seller hides something?", "The blessing goes from the trade."],
      ],
      stuck: "Swap places. You be the seller, make a mistake on purpose, and let him catch it.",
    },
    walkthrough:
      "Zayd sells you an apple for 6 buttons. You pay 10 and he counts out 4 change. Then he shows you a bruise on the apple before you pay for the next one.",
    sources: [
      { claim: "If buyer and seller are truthful and make faults clear, their trade is blessed; if they hide or lie, the blessing is lost.", refs: ["bukhari:2079"] },
      { claim: "The Quraysh made trading journeys in winter and summer.", refs: ["quran:106:1-2"] },
      { claim: "Prices and numbers are invented for practice.", refs: ["own"] },
    ],
    ...problems([
      ["An apple costs 6 buttons. A pear costs 5 buttons. 6 + 5 = ?", "11", "Start at 6 and count on 5.", "7, 8, 9, 10, 11."],
      ["You pay 10 buttons for something that costs 6. 10 - 6 = ?", "4", "Count up from 6 to 10.", "7, 8, 9, 10 is four."],
      ["A caravan has 8 camels and 9 more join. 8 + 9 = ?", "17", "Make 10 first: 8 and 2.", "8 and 2 is 10, and 7 more is 17."],
      ["  25\n- 12\n———", "13", "Take the ones away first, then the tens.", "5 take 2 is 3, 2 tens take 1 ten is 1 ten, so 13."],
      ["You have 18 dates to put equally into 3 bags. 18 ÷ 3 = ?", "6", "Put one in each bag until none are left.", "Each bag gets 6."],
    ]),
  }),
  activity({
    id: "demo-fri-seerah",
    title: "Gentle with a child: what Anas saw",
    type: "teaching",
    subjectId: "demo-seerah",
    minutes: 20,
    instructions: "Listen to the story, talk about it, then do one gentle thing today.",
    parent: {
      ready: "Sit together. Think of a time this week you stayed calm, or wished you had.",
      say: [
        "Allah says in the Qur'an that the Prophet ﷺ had a great character.",
        "A boy named Anas lived close to him for years. Listen to what he noticed.",
      ],
      ask: [
        ["What did Anas say he never heard?", "An angry word of impatience from him."],
        ["What can you do when someone makes a mistake?", "Speak softly, help to fix it."],
      ],
      stuck: "Play a game: one of you drops a spoon on purpose and the other practises a gentle answer.",
    },
    walkthrough:
      "Read the story. Share your own honest example: yesterday I spoke sharply and I am sorry. Then ask Zayd what gentle thing he will do before bedtime.",
    sources: [
      { claim: "Anas served him for ten years and was never told Uff or blamed with why did you do that.", refs: ["bukhari:6038", "muslim:2309"] },
      { claim: "Anas said he was sent on an errand, stopped where children were playing, and the Prophet ﷺ came up behind him smiling.", refs: ["muslim:2309"] },
      { claim: "You are of a great character.", refs: ["quran:68:4"] },
      { claim: "He said that whoever shows no mercy will not be shown mercy.", refs: ["bukhari:5997"] },
    ],
    ...lesson({
      title: "Anas and the Errand",
      paragraphs: [
        "Anas (may Allah be pleased with him) was a boy when he began to help the Prophet ﷺ at home and on journeys. One day he was sent on an errand. On the way he stopped where some children were playing.",
        "Then he felt a hand at the back of his neck. He turned round, and there was the Prophet ﷺ, smiling. He asked kindly if Anas had gone where he was sent. Anas said he was going now.",
        "Anas served him for ten years. He said that in all that time the Prophet ﷺ never even said Uff to him, a small word people say when they are annoyed.",
      ],
      moral: "Strong people can be gentle. We can remind without being unkind.",
      discussion: [
        "How do you think Anas felt when he saw the smile?",
        "Who in our home needs a gentle word today?",
        "What can we say instead of Uff?",
      ],
      tips: [
        "Tell one true story about your own patience or impatience.",
        "Keep it short and finish with something he can do today.",
        "Notice and praise the gentle thing when you see it later.",
      ],
      watchFor: [
        "He may bring up a time you were cross. Listen, and say sorry if it is fair.",
        "If he starts lecturing others about gentleness, remind him it begins with himself.",
      ],
      encourage: ["You spoke so softly just then.", "That was a gentle way to fix it."],
    }),
  }),
];
