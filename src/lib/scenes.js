/** What a group's screen can look like behind its cards. */
export const SCENES = {
  beach: 'Beach',
  mountain: 'Mountains',
  snow: 'Snow',
  forest: 'Forest',
  desert: 'Desert',
  road: 'Road trip',
  city: 'City',
  home: 'Home',
  food: 'Food',
  party: 'Party',
};

// The first line with a matching word wins, so a "Goa road trip" is a beach and a "Mumbai flat" is a home.
const PICKS = [
  ['beach', 'goa beach sea island andaman lakshadweep maldives bali phuket pattaya thailand gokarna pondicherry puducherry varkala kovalam alibaug alibag konkan malvan tarkarli kerala mauritius hawaii'],
  ['snow', 'snow ski skiing manali shimla kashmir gulmarg srinagar auli sikkim gangtok switzerland iceland'],
  ['mountain', 'mountain hill trek trekking hike hiking himalaya ladakh leh spiti rishikesh mussoorie nainital uttarakhand himachal darjeeling dharamshala ooty kodaikanal lonavala mahabaleshwar matheran nepal'],
  ['forest', 'forest jungle safari camp camping wayanad munnar coorg corbett ranthambore kabini dandeli meghalaya'],
  ['desert', 'desert rajasthan jaisalmer jodhpur bikaner pushkar kutch dubai egypt'],
  ['home', 'home house flat flatmate room roommate apartment rent pg hostel family maintenance society'],
  ['party', 'party partie birthday bday wedding shaadi sangeet anniversary diwali holi christmas bachelor bachelorette concert festival'],
  ['food', 'food dinner lunch breakfast brunch restaurant cafe pizza snack tiffin mess coffee tea chai'],
  ['road', 'road roadtrip drive ride bike car carpool trip tour travel vacation holiday'],
  ['city', 'city office work team mumbai delhi bangalore bengaluru pune hyderabad chennai kolkata london paris singapore tokyo bangkok'],
].map(([scene, words]) => [scene, new RegExp(`\\b(${words.replaceAll(' ', '|')})s?\\b`, 'i')]);

const guessScene = (name) => PICKS.find(([, words]) => words.test(name))?.[0] ?? null;

/** The scene people chose for the group, or else a guess from its name. `null` is the plain desk. */
export const sceneOf = ({ scene, name }) =>
  (scene === 'none' ? null : Object.hasOwn(SCENES, scene ?? '') ? scene : guessScene(name));

/** How a saved choice reads; a group without one matches its name. */
export const sceneLabel = (scene) => SCENES[scene] ?? (scene === 'none' ? 'None' : 'Match the name');
