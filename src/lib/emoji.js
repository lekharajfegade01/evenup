const PICKS = [
  ['🍽️', 'dinner lunch breakfast brunch meal food restaurant bistro cafe pizza biryani thali dosa snack'],
  ['☕', 'coffee tea chai'],
  ['🍻', 'beer drink bar pub wine liquor'],
  ['🏠', 'hotel villa airbnb hostel stay room rent resort flat'],
  ['⛽', 'fuel petrol diesel gas toll'],
  ['🚕', 'cab taxi uber ola auto rickshaw scooter bike car bus parking'],
  ['✈️', 'flight plane airport'],
  ['🚆', 'train metro railway'],
  ['🛒', 'grocery groceries shopping market vegetable milk'],
  ['🎟️', 'ticket movie cinema concert museum entry'],
  ['💡', 'electricity wifi internet water bill recharge'],
].map(([emoji, words]) => [emoji, new RegExp(`\\b(${words.replaceAll(' ', '|')})s?\\b`, 'i')]);

/** A picture for an expense, guessed from its description. */
export const emojiFor = (desc) => PICKS.find(([, words]) => words.test(desc))?.[0] ?? '🧾';
