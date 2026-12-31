// NPCs, quests and artifacts. Karma decides which skill tree unlocks.
// THEME: satirical crime-drama — the hero is "Top G," a swaggering,
// cartoonishly confident fixer searching the underworld for his brother
// "Top T," taken by the crews. Parody, original characters, no real people.
export const NPCS = [
  {
    id: 'mira', name: 'Mira, the Pawn Broker', color: '#7a5aa0',
    x: 30, y: 47,
    greet: "You're the brother, ain't you? Franco owes me coin and a story. Take this — an old Ember Charm he left as pledge. It burns brighter the kinder you are to people.",
    give: { artifact: 'ember_charm' },
    quest: { id: 'lost_cat', title: 'Find Buttons the cat', desc: "Mira's cat Buttons ran off toward the park pond. Bring it home.", kind: 'good', reward: 2 },
  },
  {
    id: 'doc', name: 'Dr. Hale, Town Clinician', color: '#5db6e5',
    x: 40, y: 17,
    greet: "Three folks came in last night, shaken. A thug named Sledge is shaking down the market square. I can't stop him. Maybe you can. Take this Field Diode — it drinks pain and gives it back.",
    give: { artifact: 'field_diode' },
    quest: { id: 'sledge', title: 'Deal with Sledge the Shakedown', desc: 'Sledge terrorizes the square. Help him see reason… or don\'t. The town will remember how.', kind: 'choice', reward: 3 },
  },
  {
    id: 'kid', name: 'Pip, Street Kid', color: '#e8c04a',
    x: 63, y: 29,
    greet: "Mister! Mister! I saw a fella in a green jacket by the chapel at night. Big brother kind of face. He dropped this Whisper Shard and ran when I waved.",
    quest2: { id: 'pip_witness', title: 'Pip Saw More', desc: 'Pip will only say more with coin for sweets. Earn his trust: 3 coins buys the rest of the story.', kind: 'good', reward: 3 },
    give: { artifact: 'whisper_shard' },
    quest: { id: 'pip_food', title: 'Buy Pip a Diner Meal', desc: 'Pip hasn\'t eaten since morning. The Copper Cup is up north.', kind: 'good', reward: 2 },
  },
  {
    id: 'sledge', name: 'Sledge, Shakedown Boss', color: '#d05050',
    x: 39, y: 58,
    greet: "Town pays me to leave 'em alone. You want through the square, you pay too. Or we do this the loud way.",
    give: null,
    quest: { id: 'sledge2', title: 'Sledge stands in your way', desc: 'Pay him 50 coin (reckless-free), or fight him (reckless).', kind: 'choice', reward: 3 },
  },
  {
    id: 'sheriff', name: 'Sheriff Boone', color: '#8be26a',
    x: 77, y: 26,
    greet: "Sledge has run this square for a year because nobody stood up. You did. Take this Iron Sigil — my grandfather carried it through the mine collapse. It hardens a good heart.",
    give: { artifact: 'iron_sigil' },
    quest: null,
  },
  {
    id: 'hermit', name: 'Old Fen, Forest Hermit', color: '#a0c890',
    x: 104, y: 39,
    greet: "Hrm. A green jacket asking about another green jacket. The Gray Syndicate took him, boy. East, past the river, behind the gate that isn't there. Their boss feeds on what people give up. Take my Veil Key — and don't thank me. Thanks feeds them too.",
    quest2: { id: 'fen_hunters', title: 'The Veil Hunters', desc: 'Three Veil hunters patrol the north-west mountains, sniffing for runaways. Thin their numbers and the veil thins with them.', kind: 'choice', reward: 4 },
    give: { artifact: 'veil_key' },
    quest: { id: 'fen_herbs', title: 'Gather 3 Frost Herbs', desc: 'Fen needs 3 frost herbs from the forest floor before he can speak plainly. They grow along the east path.', kind: 'good', reward: 2 },
  },
  {
    id: 'agatha', name: 'Granny Agatha, Keeper of Names', color: '#e8c04a',
    x: 21, y: 37,
    greet: "Come closer, child, my eyes are gone but my ears are not. Three nights now someone has been TAKEN from Rusthaven. First the baker's boy, then the ferryman's daughter, last night Widow Cane's son. I write down every name this town loses. You will bring them back to me.",
    quest2: { id: 'scrapbook', title: 'The Franco Scrapbook', desc: 'Agatha kept every scrap your brother left: visit the Bakery, the Pawn Shop, and the Railway Depot, and each one holds a piece of his trail east.', kind: 'good', reward: 6 },
    give: null,
    quest: { id: 'abductions', title: 'EPIC: The Vanishing Three', desc: 'People are being snatched from Rusthaven. Question the diner, the bar, and the sheriff\'s board for who saw what. (Walk to each marked door.)', kind: 'good', reward: 8 },
  },
  {
    id: 'ash', name: 'Mr. Ash, Gray Syndicate Boss', color: '#c05a8a',
    x: 116, y: 10,
    greet: "You bring him his coat? No. You bring me your doubt, and I will give it shape. Your brother SOLD himself, wanderer. The signing is holy. The leaving is sin.",
    give: null,
    quest: null, // handled specially in main.js — boss
  },
  {
    id: 'franco', name: 'Top T, Your Brother', color: '#8be26a',
    x: 116, y: 11,
    greet: "...they kept taking, I kept giving. It felt like flying, little brother. Then it felt like nothing at all. Nobody owns Top T. Nobody.",
    give: null,
    quest: null, // handled specially — rescue turn-in then he runs
  },
  // Franco-clue quest givers (new faces with their own stakes in the trail)
  {
    id: 'millie', name: 'Millie, the Depot Clerk', color: '#5db6e5',
    x: 70, y: 64,
    greet: "The night train east? You're the third person asking. A big fella in a green jacket bought ONE ticket, then tore it in half and asked for the SECOND. Like he wanted a copy. Then the hooded ones came through and I remembered nothing, they say.",
    give: null,
    quest: { id: 'millie_manifest', title: 'The Missing Manifest', desc: 'The depot manifest page was torn out by Syndicate hands. Kill 4 Syndicate crew members in the north-west camp and bring the peace back — Millie remembers where she hid the page.', kind: 'choice', reward: 5 },
  },
  {
    id: 'widow', name: 'Widow Cane', color: '#b088a8',
    x: 34, y: 50,
    greet: "They took my son into the darkstone camps. A green-jacketed man tried to STOP them. I saw him knocked down, I saw them drag HIM too — different camp, the dusk-worshippers. You kill the men who hold my boy, and I'll tell every mother in Rusthaven what you did.",
    give: null,
    quest: { id: 'widow_vengeance', title: 'Blood for the Widow', desc: 'Cut down 5 Dusk Kings in the south-east camp. The Widow counts every one from her window.', kind: 'choice', reward: 5 },
  },
  {
    id: 'blacksmith_n', name: 'Gert, the Blacksmith\u2019s Widow', color: '#c9862b',
    x: 44, y: 14,
    greet: "My late man forged for a green-jacketed soldier the week he vanished. Paid in ASH MOB coin — that dead-eyed outfit from the east pays in nothing else. Bring me their medallions off their corpses and I'll read the mint-marks for you.",
    give: null,
    quest: { id: 'gert_coins', title: 'The Ash Mob Medallions', desc: 'Slay 4 crew members anywhere and collect their Ash Mob medallions. Gert reads the mint-marks to trace where Top T was taken.', kind: 'choice', reward: 4 },
  },
];

export const ARTIFACTS = {
  witness_ledger: { name: "Agatha's Ledger", desc: 'Every name Rusthaven lost, in one handwriting. The crews fear it.' },
  ember_charm:  { name: 'Ember Charm',   desc: '+ Light path. Heal nearby allies when karma is good.' },
  field_diode:  { name: 'Field Diode',   desc: '+ Reflects some damage back at attackers.' },
  whisper_shard:{ name: 'Whisper Shard', desc: 'Reveals where Franco was last seen (quest ping).' },
  ashen_ledger: { name: 'Ash Mob Ledger', desc: 'Gert\u2019s reading of the medallion marks: Top T went east through the crew camps. Chain complete.' },
  iron_sigil:   { name: 'Iron Sigil',    desc: '+ Light path. Armor plating while your karma is good.' },
  void_fang:    { name: 'Void Fang',     desc: '+ Dark path. Dark Matter bolt, fuelled by Reckless points.' },
  veil_key:     { name: 'Veil Key',      desc: 'Unseals the Veil Gate on the north road. The sect cannot hide what it locked.' },
};

export const KARMA = {
  goodTitle: ['Stranger', 'Helpful Soul', 'Good Samaritan', 'Town Guardian', 'Rusthaven Saint'],
  badTitle:  ['Troublemaker', 'Shady Character', 'Reckless', 'Menace', 'Dark Matter Wielder'],
};
// Interior rooms. Each is entered through a door tile on the overworld and
