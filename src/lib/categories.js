/** What expenses are sorted into: a name and a picture for each. */
export const CATEGORIES = {
  food: ['Food and drinks', '🍽️'],
  groceries: ['Groceries', '🛒'],
  stay: ['Rent and stay', '🏠'],
  travel: ['Travel', '🚕'],
  bills: ['Bills', '💡'],
  fun: ['Fun and tickets', '🎟️'],
  shopping: ['Shopping', '🛍️'],
  health: ['Health', '💊'],
  other: ['Other', '🧾'],
};

// The first line with a matching word wins, so a "bike rent" is travel and a "hotel dinner" is food.
const PICKS = [
  ['🍽️', 'food', 'dinner lunch breakfast brunch meal food restaurant bistro cafe pizza burger biryani thali dosa snack swiggy zomato'],
  ['☕', 'food', 'coffee tea chai'],
  ['🍻', 'food', 'beer drink bar pub wine liquor alcohol'],
  ['⛽', 'travel', 'fuel petrol diesel gas toll'],
  ['🚕', 'travel', 'cab taxi uber ola rapido auto rickshaw scooter bike car bus parking'],
  ['✈️', 'travel', 'flight plane airport'],
  ['🚆', 'travel', 'train metro railway irctc'],
  ['🏠', 'stay', 'hotel villa airbnb hostel stay room rent resort flat oyo'],
  ['🛒', 'groceries', 'grocery groceries vegetable fruit milk market supermarket blinkit zepto bigbasket dmart'],
  ['💡', 'bills', 'electricity wifi internet water bill recharge maid'],
  ['🎟️', 'fun', 'ticket movie cinema concert museum entry party game'],
  ['💊', 'health', 'medicine doctor hospital pharmacy chemist clinic'],
  ['🛍️', 'shopping', 'shopping clothes shoe gift amazon flipkart souvenir'],
].map(([emoji, category, words]) => [emoji, category, new RegExp(`\\b(${words.replaceAll(' ', '|')})s?\\b`, 'i')]);

const pick = (desc) => PICKS.find(([, , words]) => words.test(desc)) ?? ['🧾', 'other'];

export const guessCategory = (desc) => pick(desc)[1];

/** The category someone chose, or else a guess from the description, so that older expenses count too. */
export const categoryOf = (e) => (Object.hasOwn(CATEGORIES, e.category ?? '') ? e.category : guessCategory(e.desc));

/** A picture for an expense: as close to its description as possible, without contradicting its category. */
export function emojiFor(e) {
  const [emoji, category] = pick(e.desc);
  return category === categoryOf(e) ? emoji : CATEGORIES[categoryOf(e)][1];
}
