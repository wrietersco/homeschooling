// Wikido topic pack: PAKISTAN — A TRUST TO KEEP (≈ages 7–11).
// The history of Pakistan told as a lesson in honest trade, justice, effort and
// wise leadership. Scene graph:
//
//   a-trust-to-keep                  — a land, a story, a job for you
//     ├─ honest-trade                — why business matters in Islam
//     ├─ justice-for-all             — Allah's way brings fairness to everyone
//     ├─ tie-your-camel              — trust Allah AND do the work
//     ├─ mughal-empire               — a mighty empire that grew weak
//     │    └─ traders-who-ruled      — the East India Company
//     │         └─ road-to-pakistan  — 1857 to 1947
//     └─ just-leader                 — power is a responsibility
//          └─ wise-minds             — science, people and world affairs
//
// Art rule for this world: never depict a prophet, Maryam or a companion, and
// paint no likeness of a real historical person (show objects and places instead).
// Repaint WITHOUT the spot list: the shared generator draws every spot's subject
// and label into the picture, which breaks that rule here.
export default {
  id: "pakistan-a-trust",
  title: "Pakistan: A Trust to Keep",
  emoji: "🇵🇰",
  tagline: "Honest trade, justice and wise leaders — the story of our land, and your part in it",
  cover: { src: "/wikido/pakistan-a-trust/a-trust-to-keep.jpg", alt: "Northern mountains, a great river, a busy market and a red sandstone mosque, with two children looking at a map" },
  rootSceneId: "a-trust-to-keep",
  artStyle:
    "True-to-life, highly detailed naturalistic illustration like a modern children's history encyclopedia: accurate period architecture, clothing, ships, tools, materials and landscapes, warm natural light, dignified and calm. No cartoon shapes, no caricature, no violence, no blood, no text, no words, no lettering. Wide 16:9 composition.",
  scenes: {
    "a-trust-to-keep": {
      id: "a-trust-to-keep",
      title: "A Trust to Keep",
      artPrompt:
        "A wide, hopeful panorama of Pakistan at golden morning, one single continuous landscape. COMPOSITION (left to right): on the far LEFT a small bazaar stall with cloth, spices and a brass weighing scale; LEFT of centre the red sandstone Badshahi Mosque of Lahore with white marble domes; in the CENTRE a camel resting with its rope tied to a post beside a broad river; RIGHT of centre an old stone Mughal fort gate; on the far RIGHT, in the foreground, a Pakistani girl in shalwar kameez and dupatta and a Pakistani boy in shalwar kameez at a wooden table studying a map and a globe; snowy northern mountains across the background.",
      image: { src: "/wikido/pakistan-a-trust/a-trust-to-keep.jpg", alt: "A bazaar stall, a red sandstone mosque, a tied camel by a river, an old fort gate and two children studying a map" },
      narration:
        "This land has a long story. It has had rich markets, mighty emperors, clever visitors, and brave people who asked for freedom. And the story is not finished, because you are in it. Allah gave us a trust: to live His way, to be fair to all people, and to work hard. Explore, and find out how!",
      audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.mp3",
      hotspots: [
        {
          id: "trade", label: "Honest Trade", blurb: "Why business matters in Islam", x: 9, y: 62, childSceneId: "honest-trade",
          audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.trade.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.trade.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.trade.fact.mp3",
          info: {
            title: "Honest Trade",
            body: [
              "Islam honours people who buy and sell honestly. Before he received his first revelation, Prophet Muhammad (peace be upon him) worked as a trader, and people called him Al-Amin, the Trustworthy.",
              "Good business feeds families, gives people work, and helps a nation stand on its own feet. Step inside the market!",
            ],
            fact: "The Qur'an says that Allah has allowed trade and forbidden interest. You can find it in chapter 2, verse 275.",
          },
        },
        {
          id: "justice", label: "Justice for All", blurb: "Allah's way is good for everyone", x: 32, y: 38, childSceneId: "justice-for-all",
          audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.justice.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.justice.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.justice.fact.mp3",
          info: {
            title: "Justice for All",
            body: [
              "Allah's deen is not only about prayer. It also tells us how to treat people: fairly, kindly and truthfully.",
              "A fair land protects everyone, Muslim and not Muslim, rich and poor, strong and weak. Step inside to see what justice means.",
            ],
            fact: "The Qur'an says that Allah sent His messengers with guidance so that people would stand up for justice. It is in chapter 57, verse 25.",
          },
        },
        {
          id: "effort", label: "Tie Your Camel", blurb: "Trust Allah and do your part", x: 56, y: 68, childSceneId: "tie-your-camel",
          audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.effort.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.effort.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.effort.fact.mp3",
          info: {
            title: "Tie Your Camel",
            body: [
              "Everything happens by Allah's will. We are His servants. But a good servant does not sit and wait. A good servant gets up and does what the Master has asked.",
              "Step inside and meet a man, a camel, and a very wise answer.",
            ],
            fact: "The Qur'an says Allah will not change the condition of a people until they change what is in themselves. It is in chapter 13, verse 11.",
          },
        },
        {
          id: "history", label: "The Mughal Story", blurb: "A mighty empire, and what went wrong", x: 87, y: 34, childSceneId: "mughal-empire",
          audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.history.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.history.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.history.fact.mp3",
          info: {
            title: "The Mughal Story",
            body: [
              "For a long time, Muslim emperors called the Mughals ruled much of South Asia, including the land that is now Pakistan.",
              "Their empire was rich and powerful. Yet in the end, a company of traders from far away took over. How could that happen? Step inside.",
            ],
            fact: "The first Mughal emperor, Babur, began the empire in the year 1526.",
          },
        },
        {
          id: "leaders", label: "Leaders Wanted", blurb: "Power is a responsibility", x: 85, y: 68, childSceneId: "just-leader",
          audio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.leaders.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.leaders.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/a-trust-to-keep.leaders.fact.mp3",
          info: {
            title: "Leaders Wanted",
            body: [
              "A nation needs people who are good and also ready to lead. If good people stay away, others will make the decisions.",
              "Leading is not about being important. It is about taking care of people. Step inside to see what a just leader does.",
            ],
            fact: "Prophet Muhammad (peace be upon him) taught that each of us is like a shepherd, and each of us will be asked about those in our care.",
          },
        },
      ],
    },
    "honest-trade": {
      id: "honest-trade",
      title: "Honest Trade",
      artPrompt:
        "An old Arabian marketplace in late afternoon, a still life with no one in it. Absolutely no people, no human figures, no faces, no hands anywhere in the picture. COMPOSITION (left to right): on the LEFT resting camels loaded with bundles beside the desert edge; LEFT of centre open sacks of grain and dates, one showing darker damp grain underneath; in the CENTRE a large brass balance scale, perfectly level, on a wooden table; on the RIGHT a market stall with folded cloth, clay jars of oil and a leather purse with silver coins; mud-brick houses and palm trees behind.",
      image: { src: "/wikido/pakistan-a-trust/honest-trade.jpg", alt: "A camel caravan, sacks of grain, a level brass scale and a market stall with cloth and coins" },
      narration:
        "Welcome to the market! In Islam, earning honestly is a noble thing. A truthful trader helps families, gives people jobs and makes a whole community stronger. Tap around and learn the rules of a trader people can trust.",
      audio: "/wikido/pakistan-a-trust/audio/honest-trade.mp3",
      hotspots: [
        {
          id: "trader-prophet", label: "The Trustworthy Trader", blurb: "The Prophet worked in trade", x: 14, y: 57,
          audio: "/wikido/pakistan-a-trust/audio/honest-trade.trader-prophet.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/honest-trade.trader-prophet.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/honest-trade.trader-prophet.fact.mp3",
          info: {
            title: "The Trustworthy Trader",
            body: [
              "Prophet Muhammad (peace be upon him) travelled with trade caravans and looked after the business of Khadijah (may Allah be pleased with her), a respected businesswoman of Makkah.",
              "He was honest about what he sold and kept his promises. His good name was worth more than gold.",
            ],
            fact: "Khadijah was so impressed by his honesty that she asked to marry him.",
          },
        },
        {
          id: "no-cheating", label: "No Tricks", blurb: "The wet grain in the sack", x: 36, y: 80,
          audio: "/wikido/pakistan-a-trust/audio/honest-trade.no-cheating.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/honest-trade.no-cheating.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/honest-trade.no-cheating.fact.mp3",
          info: {
            title: "No Tricks",
            body: [
              "One day the Prophet (peace be upon him) put his hand into a pile of food in the market and found it wet underneath. The seller said rain had fallen on it.",
              "The Prophet asked why he had not put the wet part on top, so that people could see it. Then he said that whoever cheats is not one of us.",
            ],
            fact: "This story is recorded in Sahih Muslim, one of the most trusted books of hadith.",
          },
        },
        {
          id: "fair-scales", label: "Fair Scales", blurb: "Give full measure", x: 63, y: 48,
          audio: "/wikido/pakistan-a-trust/audio/honest-trade.fair-scales.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/honest-trade.fair-scales.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/honest-trade.fair-scales.fact.mp3",
          info: {
            title: "Fair Scales",
            body: [
              "When you sell something, give the full amount you promised. Not a little less, even when nobody is looking.",
              "Allah is always looking. A fair scale is a small act of worship.",
            ],
            fact: "The Qur'an tells us to weigh with justice and not to make the balance fall short. It is in chapter 55, verse 9.",
          },
        },
        {
          id: "strong-nation", label: "Why Business Matters", blurb: "A nation that earns can help itself", x: 88, y: 64,
          audio: "/wikido/pakistan-a-trust/audio/honest-trade.strong-nation.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/honest-trade.strong-nation.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/honest-trade.strong-nation.fact.mp3",
          info: {
            title: "Why Business Matters",
            body: [
              "A country that makes and sells good things has money for schools, hospitals and roads. A country that only borrows and buys must often do what others say.",
              "You can start small: learn to count costs, keep your word, serve your customer and share with people in need.",
            ],
            fact: "Zakat, one of the pillars of Islam, takes a share of saved wealth and gives it to people who need it.",
          },
        },
      ],
    },
    "justice-for-all": {
      id: "justice-for-all",
      title: "Justice for All",
      artPrompt:
        "A calm city square in a fair and well cared for Muslim town of long ago. COMPOSITION (left to right): on the LEFT a public well where an old woman and a child of modest means are filling clay pots; LEFT of centre a mosque doorway with open doors, and further back other homes and places of worship standing safely; in the CENTRE a stone courthouse step with a large level balance scale; on the RIGHT a farmer and a merchant in different clothes standing side by side, speaking politely; trees give shade, soft morning light.",
      image: { src: "/wikido/pakistan-a-trust/justice-for-all.jpg", alt: "A town square with a public well, a mosque doorway, a balance scale on courthouse steps and two neighbours talking" },
      narration:
        "Justice means giving everyone what is rightfully theirs. Allah's deen came as guidance and mercy for all people. When Muslims live it truly, their neighbours of every kind should feel safe. Tap to see how.",
      audio: "/wikido/pakistan-a-trust/audio/justice-for-all.mp3",
      hotspots: [
        {
          id: "mercy", label: "A Mercy to the Worlds", blurb: "Guidance for all people", x: 36, y: 34,
          audio: "/wikido/pakistan-a-trust/audio/justice-for-all.mercy.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.mercy.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.mercy.fact.mp3",
          info: {
            title: "A Mercy to the Worlds",
            body: [
              "Allah told Prophet Muhammad (peace be upon him) that he was sent as a mercy to the worlds. That means his guidance is good for all of humanity.",
              "We share it best by the way we behave: truthful, helpful and fair.",
            ],
            fact: "You can find these words in the Qur'an, chapter 21, verse 107.",
          },
        },
        {
          id: "even-yourself", label: "Fair Even When It Is Hard", blurb: "Tell the truth, even about yourself", x: 62, y: 53,
          audio: "/wikido/pakistan-a-trust/audio/justice-for-all.even-yourself.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.even-yourself.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.even-yourself.fact.mp3",
          info: {
            title: "Fair Even When It Is Hard",
            body: [
              "The Qur'an asks us to stand firmly for justice, even if it is against ourselves, our parents or our relatives.",
              "It also says not to let anger at other people make us unfair to them. That is a very high standard!",
            ],
            fact: "Look for these in the Qur'an: chapter 4, verse 135, and chapter 5, verse 8.",
          },
        },
        {
          id: "neighbours", label: "Every Neighbour", blurb: "No one is forced to believe", x: 86, y: 56,
          audio: "/wikido/pakistan-a-trust/audio/justice-for-all.neighbours.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.neighbours.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.neighbours.fact.mp3",
          info: {
            title: "Every Neighbour",
            body: [
              "The Qur'an says there is no forcing anyone to accept the religion. Faith comes from the heart.",
              "A just ruler protects the lives, homes and places of worship of people who believe differently.",
            ],
            fact: "Read it in the Qur'an, chapter 2, verse 256.",
          },
        },
        {
          id: "the-weak", label: "Care for the Weak", blurb: "Who needs your help?", x: 15, y: 56,
          audio: "/wikido/pakistan-a-trust/audio/justice-for-all.the-weak.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.the-weak.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/justice-for-all.the-weak.fact.mp3",
          info: {
            title: "Care for the Weak",
            body: [
              "You can tell how fair a place is by looking at how it treats people with the least: orphans, the poor, the old and the sick.",
              "Justice starts at home. Do you share fairly with your brothers, sisters and friends?",
            ],
            fact: "The Qur'an reminds us again and again to care for orphans and to feed the poor.",
          },
        },
      ],
    },
    "tie-your-camel": {
      id: "tie-your-camel",
      title: "Tie Your Camel",
      artPrompt:
        "A bright desert oasis, one single continuous landscape. Absolutely no people, no human figures, no faces, no hands anywhere in the picture. COMPOSITION (left to right): on the LEFT a tall date palm with ripe dates, some fallen on the sand; in the CENTRE a camel with its rope firmly tied to a wooden post; RIGHT of centre a freshly ploughed field with a wooden plough and an open bag of seeds under gathering rain clouds; on the far RIGHT a low wooden desk in the shade with an open book, a reed pen and an oil lamp.",
      image: { src: "/wikido/pakistan-a-trust/tie-your-camel.jpg", alt: "A date palm, a tied camel, a farmer sowing seeds and a desk with an open book" },
      narration:
        "Some people say, whatever Allah wants will happen, so why should I do anything? But Allah also wants us to try! We make the effort, we pray, and then we trust Him with the result. Tap the camel to hear why.",
      audio: "/wikido/pakistan-a-trust/audio/tie-your-camel.mp3",
      hotspots: [
        {
          id: "the-camel", label: "Tie It, Then Trust", blurb: "The famous answer about a camel", x: 52, y: 52,
          audio: "/wikido/pakistan-a-trust/audio/tie-your-camel.the-camel.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.the-camel.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.the-camel.fact.mp3",
          info: {
            title: "Tie It, Then Trust",
            body: [
              "A man asked the Prophet (peace be upon him) whether he should tie his camel and trust in Allah, or leave it loose and trust in Allah.",
              "The answer was clear: tie it, and trust in Allah. Trusting Allah and doing your work go together.",
            ],
            fact: "This saying is recorded in the hadith collection of Imam Tirmidhi.",
          },
        },
        {
          id: "palm-tree", label: "Shake the Tree", blurb: "Maryam's dates", x: 11, y: 28,
          audio: "/wikido/pakistan-a-trust/audio/tie-your-camel.palm-tree.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.palm-tree.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.palm-tree.fact.mp3",
          info: {
            title: "Shake the Tree",
            body: [
              "When Maryam (peace be upon her) was tired and alone, Allah told her to shake the trunk of a palm tree, and fresh dates would fall for her.",
              "Allah could have put the dates straight into her hand. He asked her to do her small part.",
            ],
            fact: "You can read about this in Surah Maryam, chapter 19, verse 25.",
          },
        },
        {
          id: "sow-seeds", label: "Sow the Seed", blurb: "No seed, no harvest", x: 74, y: 66,
          audio: "/wikido/pakistan-a-trust/audio/tie-your-camel.sow-seeds.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.sow-seeds.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.sow-seeds.fact.mp3",
          info: {
            title: "Sow the Seed",
            body: [
              "Only Allah can make a seed sprout and send the rain. But the farmer who never plants will never have a harvest.",
              "A nation is the same. Good things grow when people plough, plant, build and study.",
            ],
            fact: "The Qur'an says that a person gets only what they strive for. It is in chapter 53, verse 39.",
          },
        },
        {
          id: "my-part", label: "My Part Today", blurb: "What will you do?", x: 88, y: 82,
          audio: "/wikido/pakistan-a-trust/audio/tie-your-camel.my-part.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.my-part.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/tie-your-camel.my-part.fact.mp3",
          info: {
            title: "My Part Today",
            body: [
              "We are Allah's servants. A servant who loves his Master is busy: praying, learning, helping and putting wrong things right.",
              "Choose one job today. Make your intention, do it well, and ask Allah to bless it.",
            ],
            fact: "Good deeds done regularly, even small ones, are very dear to Allah.",
          },
        },
      ],
    },
    "mughal-empire": {
      id: "mughal-empire",
      title: "The Mighty Mughals",
      artPrompt:
        "The Mughal world around the year 1700, one single continuous landscape. COMPOSITION (left to right): on the LEFT a market with bales of fine white cotton cloth, a handloom and baskets of spices; in the CENTRE the red sandstone walls, white domes and gardens of a grand Mughal palace; RIGHT of centre an ornate empty golden throne under a canopy in an open pavilion, nobody near it; on the far RIGHT the sea with tall European wooden sailing ships approaching under darkening clouds.",
      image: { src: "/wikido/pakistan-a-trust/mughal-empire.jpg", alt: "A rich cloth market, a red Mughal palace, an empty golden throne and sailing ships approaching the shore" },
      narration:
        "The Mughals ruled a land famous for its cloth, spices and beautiful buildings. But being rich today does not mean being safe tomorrow. Over many years their empire grew weak. Tap to find the reasons, then follow the ships.",
      audio: "/wikido/pakistan-a-trust/audio/mughal-empire.mp3",
      hotspots: [
        {
          id: "riches", label: "A Rich Land", blurb: "Cloth the world wanted", x: 12, y: 66,
          audio: "/wikido/pakistan-a-trust/audio/mughal-empire.riches.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.riches.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.riches.fact.mp3",
          info: {
            title: "A Rich Land",
            body: [
              "Weavers here made cotton cloth so fine that people across the world wanted it. Farmers, craftsmen and merchants made the empire very wealthy.",
              "Many different people lived, worked and traded here.",
            ],
            fact: "Some Bengal muslin was so light that poets called it woven air.",
          },
        },
        {
          id: "great-buildings", label: "Grand Buildings", blurb: "Beauty that still stands", x: 31, y: 30,
          audio: "/wikido/pakistan-a-trust/audio/mughal-empire.great-buildings.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.great-buildings.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.great-buildings.fact.mp3",
          info: {
            title: "Grand Buildings",
            body: [
              "The Mughals built forts, gardens and mosques. You can still visit the Lahore Fort and the Badshahi Mosque today.",
              "Beautiful buildings are wonderful. But a nation also needs good schools, strong defence, honest officers and new ideas.",
            ],
            fact: "Emperor Aurangzeb had the Badshahi Mosque built. It was finished in 1673.",
          },
        },
        {
          id: "quarrels", label: "The Empire Cracks", blurb: "Fighting over the throne", x: 69, y: 52,
          audio: "/wikido/pakistan-a-trust/audio/mughal-empire.quarrels.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.quarrels.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.quarrels.fact.mp3",
          info: {
            title: "The Empire Cracks",
            body: [
              "After Emperor Aurangzeb died in 1707, princes and nobles fought for power. Governors began to rule their regions by themselves.",
              "In 1739 an invader from Persia, Nader Shah, robbed Delhi and carried away great treasures. There was not one single reason for the fall. There were many.",
            ],
            fact: "Nader Shah took the famous Peacock Throne, a throne covered in jewels.",
          },
        },
        {
          id: "the-ships", label: "Follow the Ships", blurb: "Visitors who came to trade", x: 91, y: 44, childSceneId: "traders-who-ruled",
          audio: "/wikido/pakistan-a-trust/audio/mughal-empire.the-ships.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.the-ships.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/mughal-empire.the-ships.fact.mp3",
          info: {
            title: "Follow the Ships",
            body: [
              "Traders from Europe arrived by sea. They had strong ships, good guns, careful records and clever plans.",
              "At first they asked only to buy and sell. Step inside and see what happened next.",
            ],
            fact: "The Mughals had a powerful army on land, but no great navy to control the seas.",
          },
        },
      ],
    },
    "traders-who-ruled": {
      id: "traders-who-ruled",
      title: "Traders Who Became Rulers",
      artPrompt:
        "An eighteenth century port on the coast of Bengal, one single continuous landscape. COMPOSITION (left to right): on the LEFT tall English wooden sailing ships anchored in the harbour; LEFT of centre a warehouse with stacked bales and a barrel holding an open ledger and quill; in the CENTRE a fortified stone trading post with a row of red-coated soldiers standing at ease; RIGHT of centre a table with a rolled parchment, a red wax seal and bags of coins; on the far RIGHT an empty dry cracked field and a small thatched hut under a heavy sky.",
      image: { src: "/wikido/pakistan-a-trust/traders-who-ruled.jpg", alt: "Sailing ships, a warehouse with an account book, a walled trading post, a sealed treaty and a farmer's dry field" },
      narration:
        "The East India Company began as a group of businessmen in England. They watched, learned and planned while local rulers quarrelled. Little by little, the shopkeepers became the bosses. Tap to see how.",
      audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.mp3",
      hotspots: [
        {
          id: "the-company", label: "A Company Arrives", blurb: "Businessmen with a plan", x: 11, y: 40,
          audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.the-company.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.the-company.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.the-company.fact.mp3",
          info: {
            title: "A Company Arrives",
            body: [
              "The English East India Company was started in the year 1600. Its ships reached the port of Surat in 1608.",
              "The Mughal emperor later allowed the Company to trade. It seemed like good business for everyone.",
            ],
            fact: "The Company belonged to shareholders: people who put money in and hoped to get more money back.",
          },
        },
        {
          id: "they-learned", label: "They Studied Us", blurb: "Knowledge was their tool", x: 26, y: 79,
          audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.they-learned.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.they-learned.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.they-learned.fact.mp3",
          info: {
            title: "They Studied Us",
            body: [
              "Company men learned the languages, the customs and the money matters of the land. They noticed who was angry with whom and who wanted the throne.",
              "Knowing about people and politics gave them power. We must learn these things too, and use them for good.",
            ],
            fact: "Rich local bankers also helped the Company, because they thought it would be good for their own business.",
          },
        },
        {
          id: "plassey", label: "Plassey, 1757", blurb: "A battle won before it began", x: 65, y: 57,
          audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.plassey.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.plassey.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.plassey.fact.mp3",
          info: {
            title: "Plassey, 1757",
            body: [
              "At the Battle of Plassey, the Company faced the ruler of Bengal. His army was much bigger.",
              "But the Company had made a secret deal with one of his own commanders, Mir Jafar, who held back his soldiers. Betrayal opened the door.",
            ],
            fact: "In 1765 the Mughal emperor gave the Company the right to collect taxes in Bengal.",
          },
        },
        {
          id: "unfair-rule", label: "Profit Without Justice", blurb: "When money matters more than people", x: 89, y: 50,
          audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.unfair-rule.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.unfair-rule.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.unfair-rule.fact.mp3",
          info: {
            title: "Profit Without Justice",
            body: [
              "The Company collected heavy taxes and sent much wealth to Britain. Around 1770 a terrible famine struck Bengal, and millions of people died.",
              "Business is good when it is honest and kind. Power and money without justice hurt people.",
            ],
            fact: "Even during the famine, the Company kept collecting taxes.",
          },
        },
        {
          id: "freedom-road", label: "The Road to Freedom", blurb: "What did the people do next?", x: 76, y: 34, childSceneId: "road-to-pakistan",
          audio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.freedom-road.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.freedom-road.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/traders-who-ruled.freedom-road.fact.mp3",
          info: {
            title: "The Road to Freedom",
            body: [
              "The Company used deals, money and soldiers to take one area after another. It also used quarrels between local rulers, a trick often called divide and rule.",
              "People did not accept this forever. Step inside to walk the road to freedom.",
            ],
            fact: "A company with shareholders ended up with its own army of more than two hundred thousand soldiers.",
          },
        },
      ],
    },
    "road-to-pakistan": {
      id: "road-to-pakistan",
      title: "The Road to Pakistan",
      artPrompt:
        "A long road running towards sunrise, one single continuous landscape. COMPOSITION (left to right): on the LEFT an old sandstone city gate of the eighteen hundreds under a grey sky; LEFT of centre a wooden desk by the roadside with a poetry book, an ink pot and a pen, nobody sitting at it; in the CENTRE the tall white Minar-e-Pakistan tower of Lahore; RIGHT of centre families seen from behind walking with bundles and ox carts; on the far RIGHT a large flag of Pakistan, dark green with a white stripe at the pole side, white crescent and star, flying in bright morning sun. No other flags, no portraits, no famous persons.",
      image: { src: "/wikido/pakistan-a-trust/road-to-pakistan.jpg", alt: "An old city gate, a poet's desk, the Minar-e-Pakistan tower, families walking with carts and the flag of Pakistan" },
      narration:
        "Freedom did not fall from the sky. People thought, wrote, argued, organised and sacrificed for many years. In August 1947, Pakistan was born. Walk along the road, and remember: keeping a country good takes work too.",
      audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.mp3",
      hotspots: [
        {
          id: "war-1857", label: "1857: Enough!", blurb: "The War of Independence", x: 13, y: 40,
          audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.war-1857.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.war-1857.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.war-1857.fact.mp3",
          info: {
            title: "1857: Enough!",
            body: [
              "In 1857 Muslims, Hindus and others rose against the Company. They fought bravely but did not win.",
              "In 1858 the British government took over from the Company, and the last Mughal emperor, Bahadur Shah Zafar, was sent far away. British rule lasted until 1947.",
            ],
            fact: "Bahadur Shah Zafar was also a poet. He spent his last years in Rangoon, in Burma.",
          },
        },
        {
          id: "iqbal", label: "Iqbal's Dream", blurb: "A poet who woke people up", x: 37, y: 72,
          audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.iqbal.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.iqbal.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.iqbal.fact.mp3",
          info: {
            title: "Iqbal's Dream",
            body: [
              "Allama Iqbal was a poet and thinker. He told young Muslims to wake up, know themselves and act.",
              "In 1930 he spoke of a Muslim state in the north-west of India. A big change often begins as an idea.",
            ],
            fact: "Iqbal studied in Lahore, England and Germany.",
          },
        },
        {
          id: "jinnah", label: "Jinnah's Work", blurb: "Law, patience and unity", x: 57, y: 34,
          audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.jinnah.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.jinnah.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.jinnah.fact.mp3",
          info: {
            title: "Jinnah's Work",
            body: [
              "Muhammad Ali Jinnah, called Quaid-e-Azam, the Great Leader, was a skilled lawyer. He used careful arguments, discipline and unity.",
              "In 1940 in Lahore, his party asked for separate Muslim states. In 1947 Pakistan became a country. In India, leaders such as Gandhi and Nehru led their people to independence.",
            ],
            fact: "Jinnah told the people of Pakistan that they were free to go to their temples, mosques or any other place of worship.",
          },
        },
        {
          id: "the-journey", label: "A Hard Journey", blurb: "Many families left their homes", x: 73, y: 72,
          audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.the-journey.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.the-journey.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.the-journey.fact.mp3",
          info: {
            title: "A Hard Journey",
            body: [
              "When the land was divided, millions of people left their homes to cross the new border. It was a very hard and dangerous time, and many lost their lives.",
              "Some neighbours of different religions protected each other. That was justice and courage.",
            ],
            fact: "It was one of the largest movements of people in history.",
          },
        },
        {
          id: "your-turn", label: "Now It Is Your Turn", blurb: "The story continues with you", x: 85, y: 22,
          audio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.your-turn.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.your-turn.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/road-to-pakistan.your-turn.fact.mp3",
          info: {
            title: "Now It Is Your Turn",
            body: [
              "A flag and a border do not make a country just. People do, every day, by being honest, hardworking and brave.",
              "Ask at home: what did our family do in 1947, or where did they live? Then think about what you want to build.",
            ],
            fact: "Pakistan celebrates its Independence Day on the fourteenth of August.",
          },
        },
      ],
    },
    "just-leader": {
      id: "just-leader",
      title: "The Just Leader",
      artPrompt:
        "A simple dignified council room in a historic South Asian Muslim town, with carved arched windows, red brick and white plaster. All people are South Asian in shalwar kameez, shawls, dupattas and caps. COMPOSITION (left to right): on the LEFT an arched window looking out over flat-roofed homes, fields and a minaret; LEFT of centre a shepherd's wooden staff leaning on the wall with sheep grazing seen through a second arch; in the CENTRE a low wooden table with a level brass balance scale and an open book; RIGHT of centre floor cushions in a circle where a few men and women sit consulting; on the far RIGHT a lit brass lantern beside a wide open carved door.",
      image: { src: "/wikido/pakistan-a-trust/just-leader.jpg", alt: "A window over a town, a shepherd's staff, a balance scale, a circle of cushions and an open door with a lantern" },
      narration:
        "Somebody will lead. Should it be someone who only wants riches, or someone who fears Allah and cares for people? Good Muslims should prepare to take that job and do it justly. Tap to learn what the job asks of you.",
      audio: "/wikido/pakistan-a-trust/audio/just-leader.mp3",
      hotspots: [
        {
          id: "step-up", label: "Step Forward", blurb: "Why good people must get involved", x: 14, y: 55,
          audio: "/wikido/pakistan-a-trust/audio/just-leader.step-up.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/just-leader.step-up.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/just-leader.step-up.fact.mp3",
          info: {
            title: "Step Forward",
            body: [
              "Saying that Allah will fix everything, while doing nothing, leaves the deciding to others. People with power make the rules about schools, money, courts and safety.",
              "So learn, serve, and be ready to lead. Seek power to do good for people, never to show off.",
            ],
            fact: "Prophet Yusuf (peace be upon him) asked to be put in charge of the storehouses, because he knew how to guard them well. It is in the Qur'an, chapter 12, verse 55.",
          },
        },
        {
          id: "shepherd", label: "Like a Shepherd", blurb: "A leader looks after people", x: 32, y: 46,
          audio: "/wikido/pakistan-a-trust/audio/just-leader.shepherd.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/just-leader.shepherd.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/just-leader.shepherd.fact.mp3",
          info: {
            title: "Like a Shepherd",
            body: [
              "A shepherd watches the flock, finds it food and protects it. A leader does the same for people.",
              "Power is a trust from Allah. The leader will be asked about how it was used.",
            ],
            fact: "A just ruler is named first among the seven whom Allah will shade on the Day of Judgement, in a hadith recorded by Bukhari.",
          },
        },
        {
          id: "consult", label: "Ask and Listen", blurb: "Wise leaders take advice", x: 70, y: 62,
          audio: "/wikido/pakistan-a-trust/audio/just-leader.consult.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/just-leader.consult.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/just-leader.consult.fact.mp3",
          info: {
            title: "Ask and Listen",
            body: [
              "A wise leader does not think he knows everything. He asks people who understand, listens to those who disagree, and then decides.",
              "This is called shura, which means consultation.",
            ],
            fact: "A chapter of the Qur'an is named Ash-Shura, Consultation.",
          },
        },
        {
          id: "leader-mind", label: "A Leader's Mind", blurb: "Step into the room of learning", x: 57, y: 84, childSceneId: "wise-minds",
          audio: "/wikido/pakistan-a-trust/audio/just-leader.leader-mind.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/just-leader.leader-mind.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/just-leader.leader-mind.fact.mp3",
          info: {
            title: "A Leader's Mind",
            body: [
              "A kind heart is not enough to run a country. A leader must understand science, money, people and the world.",
              "Step inside and see the tools of a wise leader.",
            ],
            fact: "The first word revealed of the Qur'an was Iqra, which means read.",
          },
        },
      ],
    },
    "wise-minds": {
      id: "wise-minds",
      title: "Tools of a Wise Leader",
      artPrompt:
        "A warm room of learning in present-day Pakistan with carved wooden arches and bookshelves. COMPOSITION (left to right): on the LEFT a brass telescope, a glass prism casting a rainbow and a microscope; LEFT of centre two chairs facing each other with two cups of tea; in the CENTRE a large globe and a world map; RIGHT of centre a ledger, an abacus and a modern laptop; on the far RIGHT tall shelves of books where a Pakistani girl in dupatta and a Pakistani boy in shalwar kameez read together. No flags.",
      image: { src: "/wikido/pakistan-a-trust/wise-minds.jpg", alt: "A telescope and prism, two chairs for conversation, a globe and world map, a ledger and laptop, and two children reading" },
      narration:
        "The Mughals had great riches, but others were learning new things quickly. We do not want to be caught sleeping! A wise person studies Allah's book and Allah's world. Pick up the tools.",
      audio: "/wikido/pakistan-a-trust/audio/wise-minds.mp3",
      hotspots: [
        {
          id: "science", label: "Science", blurb: "Study how Allah's world works", x: 9, y: 66,
          audio: "/wikido/pakistan-a-trust/audio/wise-minds.science.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/wise-minds.science.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/wise-minds.science.fact.mp3",
          info: {
            title: "Science",
            body: [
              "Science helps us grow food, heal the sick, build machines and defend the country.",
              "Muslim scholars asked big questions. Ibn al-Haytham tested ideas about light with experiments, and al-Khwarizmi wrote a famous book on algebra.",
            ],
            fact: "The word algebra comes from the Arabic title of al-Khwarizmi's book.",
          },
        },
        {
          id: "people", label: "Understanding People", blurb: "Psychology: how hearts and minds work", x: 36, y: 72,
          audio: "/wikido/pakistan-a-trust/audio/wise-minds.people.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/wise-minds.people.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/wise-minds.people.fact.mp3",
          info: {
            title: "Understanding People",
            body: [
              "Psychology is the study of how people think and feel. It helps a leader listen, settle quarrels and teach well.",
              "It also helps you notice tricks: flattery, frightening stories, or someone trying to make friends into enemies.",
            ],
            fact: "Before you believe or share a story, the Qur'an teaches us to check it. See chapter 49, verse 6.",
          },
        },
        {
          id: "world", label: "World Affairs", blurb: "Know what other nations are doing", x: 55, y: 57,
          audio: "/wikido/pakistan-a-trust/audio/wise-minds.world.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/wise-minds.world.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/wise-minds.world.fact.mp3",
          info: {
            title: "World Affairs",
            body: [
              "What happens in one country can change prices, jobs and safety in another. A leader watches, reads and thinks ahead.",
              "The Prophet (peace be upon him) sent letters to rulers of other lands, and asked Zayd ibn Thabit to learn another community's writing so that messages could be trusted.",
            ],
            fact: "Surah Ar-Rum, chapter 30 of the Qur'an, begins by speaking about the Romans, a great power of that time.",
          },
        },
        {
          id: "money", label: "Money and Trade", blurb: "Know who holds the purse", x: 70, y: 85,
          audio: "/wikido/pakistan-a-trust/audio/wise-minds.money.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/wise-minds.money.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/wise-minds.money.fact.mp3",
          info: {
            title: "Money and Trade",
            body: [
              "A leader must understand earning, saving, debt and trade. The Company gained power through money as well as soldiers.",
              "Practise now: keep a little notebook of what you earn, spend, save and give.",
            ],
            fact: "The longest verse in the Qur'an is about writing down debts carefully. It is chapter 2, verse 282.",
          },
        },
        {
          id: "both-together", label: "Heart and Mind Together", blurb: "Deen and knowledge as partners", x: 91, y: 62,
          audio: "/wikido/pakistan-a-trust/audio/wise-minds.both-together.mp3",
          bodyAudio: "/wikido/pakistan-a-trust/audio/wise-minds.both-together.body.mp3",
          factAudio: "/wikido/pakistan-a-trust/audio/wise-minds.both-together.fact.mp3",
          info: {
            title: "Heart and Mind Together",
            body: [
              "Knowledge without good character can be used to harm. Good character without knowledge can be easily fooled. We need both.",
              "Pray, learn the Qur'an, study hard, and ask Allah: my Lord, increase me in knowledge.",
            ],
            fact: "That prayer, Rabbi zidni ilma, is in the Qur'an, chapter 20, verse 114.",
          },
        },
      ],
    },
  },
};
