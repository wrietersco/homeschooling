// Week 1, Maths. Every answer is checked by the publish script.
import { activity, problems } from "./helpers.mjs";

export const MATHS_ACTIVITIES = [
  activity({
    id: "demo-mon-maths",
    title: "Seven walks and a bag of dates",
    type: "mathematics",
    subjectId: "demo-maths",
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
      ["You have walked 4 times between the cushions. You want to walk 7 times. 7 - 4 = ?", "3", "7-4", "Count on from 4 to 7.", "5, 6, 7 is three more walks."],
      ["A bag has 9 dates. You add 6 more. 9 + 6 = ?", "15", "9+6", "Put 9 down, then add 6 one at a time.", "9 and 1 is 10, and 5 more is 15."],
      ["There are 15 dates and you eat 3. 15 - 3 = ?", "12", "15-3", "Take 3 away and count what is left.", "14, 13, 12."],
      ["  12\n+  7\n———", "19", "12+7", "Add the ones first: 2 and 7.", "2 and 7 is 9, and there is 1 ten, so 19."],
      ["Share 12 dates fairly between 2 people. 12 ÷ 2 = ?", "6", "12/2", "Give one to you, one to me, until none are left.", "Each person gets 6 dates."],
      ["You have 20 dates and give 8 to neighbours. 20 - 8 = ?", "12", "20-8", "Take away 8 one at a time.", "20 take away 8 leaves 12."],
    ]),
  }),
  activity({
    id: "demo-tue-maths",
    title: "Bundles of ten",
    type: "mathematics",
    subjectId: "demo-maths",
    minutes: 20,
    instructions: "Make tens and ones with straws or sticks, then work out each sum.",
    parent: {
      ready: "About 50 straws, sticks or pieces of dry spaghetti, and some hair bands or string.",
      say: [
        "Ten ones make one ten. Let us tie them into a bundle.",
        "Now a number like 34 is three bundles and four loose ones.",
      ],
      ask: [
        ["How many bundles and loose ones make 25?", "Two bundles and five ones."],
        ["What is ten more than 25?", "35, one more bundle."],
      ],
      stuck: "Stay with numbers under 20: one bundle and some loose ones.",
    },
    walkthrough:
      "Zayd counts ten straws and ties them. Say a number, such as 23, and he builds it. Then add one bundle and ask what the number is now.",
    sources: [{ claim: "Practice numbers, checked by script.", refs: ["own"] }],
    ...problems([
      ["You have 3 tens and 4 ones. 30 + 4 = ?", "34", "30+4", "Count the bundles first: ten, twenty, thirty.", "Thirty and four more is 34."],
      ["You have 2 tens and 7 ones. 20 + 7 = ?", "27", "20+7", "Two bundles, then count on.", "Twenty and seven is 27."],
      ["What is 10 more than 23? 23 + 10 = ?", "33", "23+10", "Add one more bundle.", "Two tens become three tens: 33."],
      ["What is 10 less than 45? 45 - 10 = ?", "35", "45-10", "Take one bundle away.", "Four tens become three tens: 35."],
      ["  24\n+ 13\n———", "37", "24+13", "Ones first, then tens.", "4 and 3 is 7. 2 tens and 1 ten is 3 tens: 37."],
      ["58 is 50 and how many ones? 58 - 50 = ?", "8", "58-50", "Look at the last digit.", "58 is 5 tens and 8 ones."],
    ]),
  }),
  activity({
    id: "demo-thu-maths",
    title: "The honest market stall",
    type: "mathematics",
    subjectId: "demo-maths",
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
      ["An apple costs 6 buttons. A pear costs 5 buttons. 6 + 5 = ?", "11", "6+5", "Start at 6 and count on 5.", "7, 8, 9, 10, 11."],
      ["You pay 10 buttons for something that costs 6. 10 - 6 = ?", "4", "10-6", "Count up from 6 to 10.", "7, 8, 9, 10 is four."],
      ["A caravan has 8 camels and 9 more join. 8 + 9 = ?", "17", "8+9", "Make 10 first: 8 and 2.", "8 and 2 is 10, and 7 more is 17."],
      ["  25\n- 12\n———", "13", "25-12", "Take the ones away first, then the tens.", "5 take 2 is 3, 2 tens take 1 ten is 1 ten, so 13."],
      ["You have 18 dates to put equally into 3 bags. 18 ÷ 3 = ?", "6", "18/3", "Put one in each bag until none are left.", "Each bag gets 6."],
    ]),
  }),
  activity({
    id: "demo-fri-maths",
    title: "What time is it?",
    type: "mathematics",
    subjectId: "demo-maths",
    minutes: 15,
    instructions: "Move the hands of a paper clock, then work out each sum.",
    parent: {
      ready: "A paper plate clock with two card hands, or any clock you can turn.",
      say: [
        "The short hand tells the hour. The long hand tells the minutes.",
        "Let us find the time we get ready for Jumu'ah.",
      ],
      ask: [
        ["Where is the long hand at an o'clock time?", "Pointing to the 12."],
        ["How many days until next Friday?", "Seven."],
      ],
      stuck: "Only do o'clock times, and tie them to his day: breakfast, lunch, bed.",
    },
    walkthrough:
      "Zayd makes 8 o'clock, then 9 o'clock. Ask him to show the time he woke up. Then do the sums, turning the hands for each one.",
    sources: [{ claim: "Practice numbers, checked by script.", refs: ["own"] }],
    ...problems([
      ["It is 9 o'clock. What hour is it 2 hours later? 9 + 2 = ?", "11 o'clock", "9+2", "Move the short hand two numbers on.", "9, then 10, then 11."],
      ["Washing takes 10 minutes and dressing takes 5 minutes. 10 + 5 = ?", "15 minutes", "10+5", "Start at 10 and count on 5.", "10 and 5 is 15."],
      ["Half an hour is 30 minutes. Two half hours: 30 + 30 = ?", "60 minutes", "30+30", "Count in tens.", "60 minutes is one hour."],
      ["A week has 7 days. Two weeks: 7 + 7 = ?", "14 days", "7+7", "Use two hands and count.", "7 and 7 is 14."],
      ["It is 11 o'clock. Lunch is at 1 o'clock. Count on from 11 to 1. How many hours is that?", "2 hours", "clock:11>1", "Turn the short hand and count each jump.", "11 to 12 is one hour, 12 to 1 is another."],
    ]),
  }),
];
