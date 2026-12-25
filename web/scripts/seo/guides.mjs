// Curated landing pages: /learn/guides/<slug>. The headings and introductions
// are written here; every fact, picture and clip is pulled from the worlds at
// build time, so an answer can never drift from what Wikido says.
//
// A reference is "topic/scene" (the scene itself) or "topic/scene#spot" (one
// card of it). A question is [question, reference, part, [from, to]?] where part
// is "body", "fact" or "narration" and [from, to] picks sentences.

export const GUIDES = [
  {
    slug: "human-body-for-kids",
    title: "The Human Body for Kids: Pictures and Audio",
    heading: "The human body, explained for children",
    description: "Muscles, heart, lungs, brain, senses, digestion, skin and bones: short illustrated explanations for children, each with audio to listen to.",
    intro: [
      "Children usually meet their body one question at a time: why am I out of breath, what is inside my arm, how does my tongue know it is lemon? This page gathers the parts they ask about most, so you can answer the question in front of you and leave the rest for later.",
      "Play one clip, then ask your child to point to that part of their own body and tell you what it does in their own words. The full picture of each scene is one tap away when they want more.",
    ],
    sections: [
      { heading: "The parts that keep you going", items: ["living-things/human-body#heart-blood", "living-things/human-body#lungs-breathing", "living-things/human-body#stomach-digestion", "living-things/human-body#brain-nerves"] },
      { heading: "Moving, sensing and staying protected", items: ["living-things/human-body#muscles", "living-things/human-body#senses", "living-things/human-body#skin"] },
      { heading: "Look closer", items: ["living-things/inside-a-bone", "living-things/brain-our-senses", "living-things/human-body"] },
    ],
    faq: [
      ["What does the heart do?", "living-things/human-body#heart-blood", "body", [0, 3]],
      ["How many muscles are in the body?", "living-things/human-body#muscles", "body", [0, 3]],
      ["What is the biggest organ of the body?", "living-things/human-body#skin", "body", [0, 1]],
      ["What does bone marrow make?", "living-things/inside-a-bone#bone-marrow", "body"],
      ["How do our ears hear?", "living-things/brain-our-senses#hearing-ears", "body"],
    ],
  },
  {
    slug: "animal-groups-for-kids",
    title: "Animal Groups for Kids: Mammals, Birds, Fish and More",
    heading: "Animal groups: how to tell them apart",
    description: "Mammals, birds, fish, reptiles, amphibians and insects explained for children, with a picture and audio for each group.",
    intro: [
      "Sorting animals is a good first taste of science, because a child can do it: look at the body, look for a clue, make a decision. Feathers, gills, dry scales and six legs are clues anyone can check.",
      "Read or play two groups, then name an animal and ask which group it belongs to and why. Whales, penguins and spiders make good puzzles.",
    ],
    sections: [
      { heading: "The six groups", items: ["living-things/types-of-animals#mammals", "living-things/types-of-animals#birds", "living-things/types-of-animals#fish", "living-things/types-of-animals#reptiles", "living-things/types-of-animals#amphibians", "living-things/types-of-animals#insects"] },
      { heading: "Warm blood, cold blood and the whole picture", items: ["living-things/types-of-animals#warm-or-cold", "living-things/types-of-animals", "animals/animal-kingdom-overview"] },
    ],
    faq: [
      ["Are whales fish?", "living-things/types-of-animals#mammals", "body", [4, 5]],
      ["Are spiders insects?", "living-things/types-of-animals#insects", "fact"],
      ["What does the word amphibian mean?", "living-things/types-of-animals#amphibians", "body", [0, 1]],
      ["What makes a bird a bird?", "living-things/types-of-animals#birds", "body", [0, 2]],
      ["How do fish breathe?", "living-things/types-of-animals#fish", "body", [0, 2]],
    ],
  },
  {
    slug: "solar-system-for-kids",
    title: "The Solar System for Kids: Sun, Planets and Moon",
    heading: "The solar system, one stop at a time",
    description: "The Sun, rocky planets, gas giants, Saturn's rings, the asteroid belt and the Moon, explained for children with pictures and audio.",
    intro: [
      "Space is easier to hold in your head when you travel through it in order: start at the Sun, pass the small rocky planets, cross the asteroid belt and arrive at the giants.",
      "Try it as a walk across a room. Put a lamp at one end for the Sun and let your child stop at each place, play the clip and say one thing they remember before moving on.",
    ],
    sections: [
      { heading: "From the Sun outwards", items: ["astronomy/solar-system-overview#the-sun", "astronomy/solar-system-overview#rocky-planets", "astronomy/solar-system-overview#asteroid-belt", "astronomy/solar-system-overview#gas-giants", "astronomy/solar-system-overview#saturns-rings"] },
      { heading: "Close up", items: ["astronomy/the-sun-closeup", "astronomy/the-moon-closeup", "astronomy/solar-system-overview"] },
    ],
    faq: [
      ["Which planets are the rocky planets?", "astronomy/solar-system-overview#rocky-planets", "body", [0, 1]],
      ["Which planets are the gas giants?", "astronomy/solar-system-overview#gas-giants", "body"],
      ["Where is the asteroid belt?", "astronomy/solar-system-overview#asteroid-belt", "body", [0, 1]],
      ["Why does the Moon have craters?", "astronomy/the-moon-closeup#moon-craters", "body"],
      ["What are sunspots?", "astronomy/the-sun-closeup#sunspots", "body"],
    ],
  },
  {
    slug: "life-cycles-for-kids",
    title: "Life Cycles for Kids: Butterfly, Frog and Sunflower",
    heading: "Life cycles: butterfly, frog and sunflower",
    description: "Follow a butterfly, a frog and a sunflower through every stage, with illustrated pages and audio for young learners.",
    intro: [
      "A life cycle is a story with the same ending and beginning, which is why children like telling it back. These three go well together: an insect, an amphibian and a plant, each changing in a very different way.",
      "After listening, write each stage on a slip of paper and let your child put the slips in a circle. If you can, plant a seed the same day and keep a drawing diary of what changes.",
    ],
    sections: [
      { heading: "The butterfly", items: ["life-cycles/butterfly-life-cycle#butterfly-egg", "life-cycles/butterfly-life-cycle#caterpillar", "life-cycles/butterfly-life-cycle#chrysalis", "life-cycles/butterfly-life-cycle#adult-butterfly"] },
      { heading: "The frog", items: ["life-cycles/frog-life-cycle#frog-eggs", "life-cycles/frog-life-cycle#tadpoles", "life-cycles/frog-life-cycle#froglet", "life-cycles/frog-life-cycle#adult-frog"] },
      { heading: "The sunflower", items: ["life-cycles/sunflower-life-cycle#sunflower-seed", "life-cycles/sunflower-life-cycle#sprout", "life-cycles/sunflower-life-cycle#young-plant", "life-cycles/sunflower-life-cycle#mature-sunflower"] },
    ],
    faq: [
      ["What hatches from a frog's egg?", "life-cycles/frog-life-cycle#tadpoles", "body", [0, 1]],
      ["What is a chrysalis?", "life-cycles/butterfly-life-cycle#chrysalis", "body"],
      ["How does a butterfly come out of the chrysalis?", "life-cycles/butterfly-life-cycle#adult-butterfly", "body"],
      ["What is inside a sunflower seed?", "life-cycles/seed-germination#seed-embryo", "body"],
    ],
  },
  {
    slug: "water-cycle-and-weather-for-kids",
    title: "The Water Cycle and Weather for Kids",
    heading: "Where rain comes from: the water cycle and weather",
    description: "Evaporation, clouds, rain, rivers, lightning, rainbows and snow explained for children with pictures and audio.",
    intro: [
      "Weather is the one science lesson that happens outside the window every day. The pages here follow a drop of water up from the sea and back again, then look at the dramatic things the sky does on the way.",
      "Put a lid on a bowl of warm water and watch drops gather underneath, then play the cloud clip and ask your child what the lid was pretending to be.",
    ],
    sections: [
      { heading: "A drop's journey", items: ["planet-earth/the-water-cycle-journey#ocean-evaporation", "planet-earth/the-water-cycle-journey#cloud-formation", "planet-earth/the-water-cycle-journey#rain-and-snow", "planet-earth/the-water-cycle-journey#river-flow"] },
      { heading: "In the sky", items: ["planet-earth/weather-patterns#lightning", "planet-earth/weather-patterns#rainbows", "planet-earth/weather-patterns#snow"] },
      { heading: "Look closer", items: ["planet-earth/cloud-factory", "planet-earth/river-journey", "planet-earth/the-water-cycle-journey"] },
    ],
    faq: [
      ["What is evaporation?", "planet-earth/the-water-cycle-journey#ocean-evaporation", "body", [0, 3]],
      ["What is precipitation?", "planet-earth/the-water-cycle-journey#rain-and-snow", "body", [0, 2]],
      ["How do rainbows happen?", "planet-earth/weather-patterns#rainbows", "body"],
      ["What is a floodplain?", "planet-earth/river-journey#river-floodplain", "body", [0, 1]],
    ],
  },
  {
    slug: "countries-and-continents-for-kids",
    title: "Countries and Continents for Kids, with Audio",
    heading: "Countries and continents to visit from home",
    description: "Picture pages about continents and a growing set of countries, including Türkiye, Pakistan, India, Saudi Arabia and the United Kingdom, with audio.",
    intro: [
      "Geography sticks when a place has something to look at: a mountain, a market, a bridge, a food. This is a selection of the places Wikido's globe has pictures for so far, not an atlas of every country.",
      "Let your child choose a place, find it on a globe or wall map first, then listen. Finish by asking what they would pack if they were going there.",
    ],
    sections: [
      { heading: "Continents", items: ["our-earth/asia-continent-wonder", "our-earth/africa-wonders", "our-earth/europe-continent", "our-earth/antarctica-icy-continent"] },
      { heading: "Countries", items: ["our-earth/turkiye-wonderland", "our-earth/pakistan-land-of-mountains-and-flavor", "our-earth/india-incredible-journeys", "our-earth/saudi-arabia-desert-wonders", "our-earth/united-kingdom-green-and-grand"] },
    ],
    faq: [
      ["Which is the biggest continent?", "our-earth/asia-continent-wonder", "narration", [0, 3]],
      ["Are there countries in Antarctica?", "our-earth/antarctica-icy-continent", "narration", [2, 3]],
      ["Is Türkiye the same country as Turkey?", "our-earth/turkiye-wonderland", "narration", [0, 2]],
      ["What is the capital of Saudi Arabia?", "our-earth/saudi-arabia-desert-wonders#riyadh-skyline", "body", [0, 1]],
      ["What is the national animal of Pakistan?", "our-earth/pakistan-land-of-mountains-and-flavor#markhor-pakistans-animal", "body", [0, 1]],
    ],
  },
  {
    slug: "free-audio-lessons-for-homeschooling",
    title: "Free Audio Lessons for Homeschooling",
    heading: "Free picture and audio lessons for learning at home",
    description: "Free illustrated lessons with audio for homeschooling: living things, animals, space, Earth, life cycles, Europe and tools. No sign-in needed.",
    intro: [
      "Every Wikido lesson is a picture with things to find in it and a short explanation for each one. There is nothing to sign up for: open a page, press play and listen together.",
      "A simple routine that fits in a quarter of an hour: look at the picture and guess what you will hear, play two or three clips, then have your child explain one of them back to you. Pick one book below and take a page a day.",
    ],
    sections: [
      { heading: "Start a book", items: ["living-things/living-things-overview", "animals/animal-kingdom-overview", "astronomy/astronomy-overview", "planet-earth/earth-overview", "life-cycles/life-cycles-overview", "europe/europe-overview", "tools/tools-overview"] },
    ],
    faq: [
      ["What is a life cycle?", "life-cycles/life-cycles-overview", "narration", [0, 1]],
      ["What does a telescope do?", "astronomy/astronomy-overview#telescope", "body"],
      ["How do plants get their food?", "living-things/kinds-of-living-things#plants", "body", [0, 2]],
      ["What do fungi do for nature?", "living-things/kinds-of-living-things#fungi", "body", [3, 5]],
    ],
  },
];
