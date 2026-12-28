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
  ['beach', 'goa beach sea island andaman lakshadweep maldives bali phuket pattaya thailand gokarna pondicherry puducherry varkala kovalam alibaug alibag konkan malvan tarkarli kerala mauritius hawaii andamans nicobar havelock neil.?island port.?blair karwar murudeshwar udupi mangalore kanyakumari rameswaram mahabalipuram digha mandarmani vizag visakhapatnam daman diu ganpatipule guhagar diveagar kashid harihareshwar dapoli ratnagiri sindhudurg vengurla palolem calangute baga krabi koh.?samui langkawi boracay sri.?lanka seychelles fiji miami cancun santorini mykonos ibiza bora.?bora zanzibar da.?nang nha.?trang'],
  ['snow', 'snow ski skiing manali shimla kashmir gulmarg srinagar auli sikkim gangtok switzerland iceland sonmarg pahalgam dalhousie kufri solang rohtang tawang pelling lachung lachen yumthang zurich interlaken lucerne alps norway finland lapland alaska antarctica sapporo'],
  ['mountain', 'mountain hill trek trekking hike hiking himalaya ladakh leh spiti rishikesh mussoorie nainital uttarakhand himachal darjeeling dharamshala ooty kodaikanal lonavala mahabaleshwar matheran nepal kasol kullu kinnaur kedarnath badrinath chardham valley.?of.?flowers chopta tungnath mcleodganj bir kasauli lansdowne almora ranikhet kanatal chakrata yercaud coonoor valparai idukki vagamon panchgani igatpuri bhandardara lavasa amboli khandala kalsubai harishchandragad sandakphu kalimpong kurseong shillong ziro kohima bhutan thimphu paro tibet everest annapurna pokhara'],
  ['forest', 'forest jungle safari camp camping wayanad munnar coorg corbett ranthambore kabini dandeli meghalaya bandipur nagarahole mudumalai periyar thekkady tadoba kanha bandhavgarh pench sariska gir kaziranga manas sundarbans chikmagalur sakleshpur agumbe chirapunji cherrapunji dawki amazon kenya masai.?mara serengeti tanzania borneo'],
  ['desert', 'desert rajasthan jaisalmer jodhpur bikaner pushkar kutch dubai egypt jaipur udaipur ajmer mount.?abu chittorgarh alwar bharatpur sikar osian khuri bhuj rann abu.?dhabi qatar doha oman muscat saudi riyadh jordan petra morocco marrakech cairo sharjah'],
  ['home', 'home house flat flatmate room roommate apartment rent pg hostel family maintenance society'],
  ['party', 'party partie birthday bday wedding shaadi sangeet anniversary diwali holi christmas bachelor bachelorette concert festival'],
  ['food', 'food dinner lunch breakfast brunch restaurant cafe pizza snack tiffin mess coffee tea chai'],
  ['road', 'road roadtrip drive ride bike car carpool trip tour travel vacation holiday'],
  ['city', 'city office work team mumbai delhi bangalore bengaluru pune hyderabad chennai kolkata london paris singapore tokyo bangkok agra varanasi banaras kashi ayodhya prayagraj lucknow kanpur noida gurgaon gurugram chandigarh amritsar ahmedabad surat vadodara baroda rajkot indore bhopal gwalior nagpur nashik aurangabad kolhapur solapur thane navi.?mumbai raipur ranchi patna gaya guwahati bhubaneswar cuttack mysore mysuru hampi hubli belgaum belagavi coimbatore madurai trichy tirupati shirdi vijayawada warangal kochi cochin trivandrum thrissur kozhikode calicut kathmandu colombo dhaka hanoi saigon ho.?chi.?minh kuala.?lumpur jakarta manila hong.?kong macau shanghai beijing seoul kyoto osaka istanbul moscow berlin munich frankfurt amsterdam brussels vienna prague budapest rome venice florence milan madrid barcelona lisbon athens dublin edinburgh manchester new.?york boston chicago seattle san.?francisco los.?angeles las.?vegas washington toronto vancouver montreal sydney melbourne brisbane perth auckland europe usa america japan china korea vietnam cambodia australia canada'],
].map(([scene, words]) => [scene, new RegExp(`\\b(${words.replaceAll(' ', '|')})s?\\b`, 'i')]);

const guessScene = (name) => PICKS.find(([, words]) => words.test(name))?.[0] ?? null;

/** The scene people chose for the group, or else a guess from its name. `null` is the plain desk. */
export const sceneOf = ({ scene, name }) =>
  (scene === 'none' ? null : Object.hasOwn(SCENES, scene ?? '') ? scene : guessScene(name));

/** A group is a trip or event, or a flat whose money is shown month by month. */
export const TYPES = [['trip', 'Trip or event'], ['flat', 'Monthly (flat)']];

/** What was chosen for the group. Groups made before there was a choice go by their picture. */
export const typeOf = (group) => (TYPES.some(([id]) => id === group.kind) ? group.kind : sceneOf(group) === 'home' ? 'flat' : 'trip');

/** A picture for a new group, only where the one its name picks would not suit what was chosen. */
export function sceneFor(kind, name) {
  const guess = guessScene(name);
  if (kind === 'flat') return guess === 'home' ? undefined : 'home';
  return guess === 'home' ? 'road' : undefined;
}

/** How a saved choice reads; a group without one matches its name. */
export const sceneLabel = (scene) => SCENES[scene] ?? (scene === 'none' ? 'None' : 'Match the name');

/** Groups under the heading of their scene. Both the headings and the groups under them keep the order given. */
export function byScene(groups) {
  const found = new Map();
  for (const group of groups) {
    const label = SCENES[sceneOf(group)] ?? 'Other';
    if (!found.has(label)) found.set(label, []);
    found.get(label).push(group);
  }
  return [...found];
}
