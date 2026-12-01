/* One-shot player material for Brindlewood Bay.
   Rules text is paraphrased from the rulebook; check your copy. Lines marked "tip" are suggestions, not rules.
   House rules for one-shots are listed in TABLE_RULES and flagged in docs/oneshot.md. */

window.ONESHOT = {
  /* ---------- Basic moves (back of every playbook) ---------- */
  basics: [
    {
      col: 1, name: "Playing the game",
      body: [
        ["p", "<b>Talk is free.</b> Chat, look round, ask plain questions – no dice."],
        ["p", "A move triggers when what you do fits it. <b>Say what you do and which ability you're leaning on, then roll.</b>"],
        ["p", "Roll 2d6 + ability. <b>6−</b> miss · <b>7–9</b> partial · <b>10+</b> hit · <b>12+</b> extra."],
        ["p", "<b>Advantage:</b> 3d6, keep the high two. <b>Disadvantage:</b> keep the low two. They cancel out and don't stack."],
      ],
    },
    {
      col: 1, name: "Abilities",
      body: [
        ["dl", [
          ["Vitality", "strength, speed, stamina"],
          ["Composure", "steady hands, a cool head, a poker face"],
          ["Reason", "books, method, examining a room"],
          ["Presence", "charm, nerve, holding a parlour"],
          ["Sensitivity", "the uncanny. The Keeper may call for it when something odd's afoot"],
        ]],
      ],
    },
    {
      col: 1, name: "Day Move",
      trigger: "When you risk trouble or face a fear in daylight, name what you're afraid will happen, then roll +ability.",
      results: [
        ["10+", "You pull it off, or keep your nerve."],
        ["7–9", "The Keeper says how it'd leave you exposed. Back off, or press on."],
        ["12+", "As 10+, plus a stroke of luck from the Keeper."],
      ],
      tips: ["Keep the fear concrete and personal; it gives the Keeper something sharp to play with."],
    },
    {
      col: 1, name: "Night Move",
      trigger: "As the Day Move, after dark. Name what you fear; the Keeper tells you how it's worse. Back off, or press on and roll +ability.",
      results: [
        ["10+", "You pull it off, or keep your nerve."],
        ["7–9", "You manage it, at a cost or with a snag."],
        ["12+", "As 10+, plus a stroke of luck from the Keeper."],
      ],
      tips: ["The odd things in the bay wake at dusk. Going anyway's half the point."],
    },
    {
      col: 2, name: "Meddling Move",
      trigger: "When you snoop, dig through records, or prise something out of someone, say how and roll +the fitting ability.",
      results: [
        ["Hit", "You turn up a Clue. The Keeper says what."],
        ["7–9", "There's a snag too – either with the Clue or in getting it."],
        ["12+", "You also catch a Void Clue or a glimpse of the town's dark secret (Keeper's pick)."],
      ],
      tips: [
        "Charm = Presence · eavesdrop = Composure · ledgers or a crime scene = Reason · climb, grab, swim = Vitality.",
        "Clues rarely come head-on. Fix someone's petty headache instead of asking straight about the corpse.",
      ],
    },
    {
      col: 2, name: "Cosy Move", tag: "no roll",
      trigger: "When you share a quiet moment with another Maven while one of you does her Cosy Activity, you may each clear a Condition. If it's your activity, you may also stumble on a Clue: tell the Keeper what. It can't crack the case solo.",
      tips: ["Ask someone round. \"Hold this skein while we talk.\""],
    },
    {
      col: 2, name: "Gold Crown Mysteries Move", tag: "once per case, whole table",
      trigger: "When someone cries \"This reminds me of Amanda Delacourt!\", name the novel (no repeats), Amanda's parallel scrape, and how she slipped out. Then either take 12+ on one fitting roll, or state a fact the Keeper must honour.",
    },
    {
      col: 2, name: "Occult Move",
      trigger: "When you try something supernatural for the first time, describe how it looks and roll +Sensitivity.",
      results: [
        ["Hit", "It works – and becomes a move any Maven may use."],
        ["7–9", "It works, though you mark your Crown of the Void."],
        ["Miss", "It can never work, and you mark your Crown of the Void."],
      ],
      tips: ["The Keeper may ask for a solid grounding in the fiction first."],
    },
    {
      col: 3, name: "Theorise",
      trigger: "When the Mavens compare notes openly on who did it, hold Clues equal to at least half the Complexity (rounded up), and agree, roll 2d6 + Clues your case uses or explains away − Complexity. No advantage or disadvantage.",
      results: [
        ["10+", "You're right. The Keeper hands you a shot at bringing the culprit down."],
        ["7–9", "You're right, though with a snag – or a risky confrontation."],
        ["6−", "Wrong. The Keeper makes a move."],
        ["12+", "Someone in the town's conspiracy also tips their hand."],
      ],
      tips: [
        "Argue it out in character. For each Clue, state who, when, and what it proves.",
        "No answer sits in an envelope. Your theory becomes the truth.",
      ],
    },
    {
      col: 3, name: "Crowns", tag: "after any roll",
      trigger: "Once the Keeper narrates a result, you may don a Crown. The roll steps up one band (miss → 7–9 → 10–11 → 12+), and what was just described never occurred. Tick a box:",
      results: [
        ["Queen", "Any box. Play that scene before the night's out."],
        ["Void", "The next box in line. It bites immediately."],
      ],
      after: "Theorise steps up only if every Maven dons a Crown.",
      tips: ["Let the calamity play out first; then decide whether to undo it."],
    },
    {
      col: 3, name: "Conditions",
      trigger: "When a move or the Keeper deals you one, note it down (Rattled, Grieving, Smitten, Furious…). Roll at disadvantage when it'd get in your way. Three max; a fourth forces a Crown instead. Clear via the Cosy Move.",
    },
    {
      col: 3, name: "Cosy Little Place",
      trigger: "Odds and ends in your house or handbag. To use an unmarked item, tick it for advantage. Ticked items stay in the fiction without further bonus.",
    },
  ],

  /* House rules for a single session; shown boxed on the back of each playbook. */
  tableRules: [
    "<b>Clues sit on cards in the middle.</b> A Clue counts at Theorise once it's on the table. You can pocket one secret, though it won't help the roll until shared.",
    "<b>You heard every scene; your Maven didn't.</b> Pass gossip along in play – a phone call, tea in the loft, \"I filled them in on the walk over.\"",
    "<b>Spotlight.</b> Pull off a marked question on screen, tick it. Spend a tick for advantage on any roll.",
    "<b>Call your shots.</b> \"I'd like a scene with ___ about ___.\"",
  ],

  /* ---------- Maven moves: one-shot selection from both rulebook sets ---------- */
  mavenMoves: {
    quincy: { name: "R. Quincy", text: "You've a medical past; say what. Add a <b>Medical Bag</b> to your Cosy Little Place. Using it for advantage leaves it unmarked.", tip: "For reading a corpse and patching folks up." },
    cadfael: { name: "Cadfael", text: "You're a dab hand with herbs: take <b>Herbalism</b> as a second Cosy Activity. When a tincture or poultice would serve, take a moment to brew it and add it to your Cosy Little Place.", tip: "For kitchen-stove remedies." },
    baracus: { name: "B.A. Baracus", text: "Once per case, when you or other Mavens would take physical harm, describe how you slip clear by a whisker.", tip: "Keeps everyone in one piece once." },
    hart: { name: "Jonathan Hart", text: "You once moved in the jet set, and the polish stuck. <b>+1 Presence</b> (max 3).", tip: "For charm and a glamorous past." },
    crockett: { name: "Sonny Crockett", text: "Heads turn when you enter a room. Describe your Style and add a <b>Stylish Wardrobe</b> to your Cosy Little Place. Using it for advantage leaves it unmarked.", tip: "For owning a parlour in the right coat." },
    steele: { name: "Remington Steele", text: "You pass easily for someone else. If a badge or disguise helps the ruse, you've got it: name it and add it to your Cosy Little Place.", tip: "For barefaced bluffs and disguises." },
    marple: { name: "Jane Marple", text: "By daylight, you may walk into any place and wander freely, so long as you do nothing openly hostile.", tip: "No-one suspects a quiet old lady." },
    ramotswe: { name: "Mma Ramotswe", text: "Take two extra Cosy Activities. Once per case, while doing one, trigger the Cosy Move with a local. In a Cosy Move with a Maven, whoever's doing her activity may find a Clue or clear an extra Condition.", tip: "For knowing half the parish." },
    shumway: { name: "Gordon Shumway", text: "You keep a remarkably sharp cat who does tricks and follows simple orders. Name it and add it to your Cosy Little Place. Using it for advantage leaves it unmarked.", tip: "Because cat." },
    poirot: { name: "Hercule Poirot", text: "<b>+1 Reason</b> (max 3).", tip: "The little grey cells." },
    encyclopedia: { name: "Encyclopedia Brown", text: "Once per case, drop a piece of real-world trivia about something in the scene. That trivia is a Clue.", tip: "For walking encyclopaedias." },
    holmes: { name: "Sherlock Holmes", text: "The first time you meet a Suspect, state a deduction from their appearance alone. It's true, though not a Clue and can't solve the case.", tip: "For pinning someone down at a glance." },
    seavers: { name: "Colt Seavers", text: "Once per case, take 12+ on one roll for a reckless physical stunt.", tip: "For leaping before you look." },
    knight: { name: "Michael Knight", text: "You've a trusty ride that's pulled you out of scrapes before – oversized sedan, motorbike, battered truck, or launch. Name it and add it to your Cosy Little Place. Using it for advantage leaves it unmarked.", tip: "For chases and fast exits." },
    frankjoe: { name: "Frank & Joe", text: "Once per case, when you'd suffer grave physical harm, you're knocked cold instead: take the Condition <i>A Little Rattled</i>. You come round in the ideal spot to keep digging.", tip: "For landing in the thick of it." },
    cooper: { name: "Dale Cooper", text: "<b>+1 Sensitivity</b> (max 3). At the start of the session, the Keeper hands you a Void Clue via an uneasy dream. Only one Maven may take this.", tip: "For strange dreams and darker tides." },
    fatherbrown: { name: "Father Brown", text: "Once per case, narrate a flashback from the killer's eyes. It needn't be true. Afterwards, the other Mavens draw a Clue from it; it can't solve the case solo.", tip: "For thinking like the culprit." },
    scarecrow: { name: "Scarecrow", text: "At the start of the session, a stranger slips something into your palm or leaves it where you'll spot it. The Keeper names it; it's a Clue for this case.", tip: "Someone behind the curtain's helping. Who?" },
  },

  /* "Which playbook?" guide on the Maven moves sheet. */
  picker: [
    ["read a body like a ledger and patch folks up", "The Retired Nurse"],
    ["hold a room, dress sharp, and bluff your way in", "The Former Starlet"],
    ["know everyone's secrets and keep a clever cat", "The Busybody"],
    ["rely on trivia, method, and the little grey cells", "The Schoolteacher"],
    ["climb, row, drive, and court trouble", "The Old Salt"],
    ["prod the uncanny things beneath the bay", "The Spiritualist"],
    ["build her from scratch off the full lists", "The Maven"],
  ],

  /* ---------- Common sheet content ---------- */
  spotlight: [
    "Did you quietly undercut a local official?",
    "Did you pass a bit of hard-won wisdom to someone young?",
    "Did you share a memory of late family?",
    "Did you act half your age?",
    "Did you fuss over someone?",
    "Did you prove you've “still got it”?",
  ],
  queen: [
    "<b>Flashback:</b> your fondest memory of your late partner.",
    "<b>Flashback:</b> how you fell short as a sister or daughter.",
    "<b>Flashback:</b> how you fell short as a mother.",
    "<b>Flashback:</b> your fondest memory with one of your children.",
    "<b>Today:</b> a private side few people ever glimpse.",
    "<b>Today:</b> a budding romance.",
    "<b>Today:</b> how you satisfy your physical desires.",
  ],
  void: [
    "<b>A Shadow in the Garden.</b> From now on, in cosy scenes about you, include a subtle hint of something dark.",
    "<b>The Chariot.</b> Reason −1, Sensitivity +1.",
    "<b>The Pallid Mask.</b> From now on, in any intimate chat, casually mention death, the afterlife, or the End of All Things.",
    "<b>The Pomegranate Kernel.</b> Take the Condition <i>Obsessed with the Void</i>. It never clears.",
    "<b>The Void.</b> Your Maven is lost to the Void. Narrate how. (In a one-shot, a neat curtain.)",
  ],
  abilities: ["Vitality", "Composure", "Reason", "Presence", "Sensitivity"],

  /* ---------- Playbooks ---------- */
  playbooks: [
    {
      id: "nurse", title: "The Retired Nurse",
      tagline: "She's seen far worse than a corpse before breakfast.",
      stats: { Vitality: 0, Composure: 2, Reason: 1, Presence: 0, Sensitivity: -1 },
      names: ["Doris", "Mavis", "Nellie", "Ruth"],
      styles: ["All the Cardigans", "Speed Walkin'", "Blouse Barn"],
      cozy: ["Knitting", "Baking"],
      careers: ["ward sister", "midwife", "army nurse", "ship's nurse"],
      items: ["a dented first-aid tin", "a shoebox of letters from old patients", "a blood-pressure cuff", "a ward photo, 1971"],
      stakes: ["a former patient who owes you their life", "the town doctor who never once listened", "a grandchild just back in town and in a scrape"],
      moves: ["quincy", "cadfael", "baracus"],
    },
    {
      id: "starlet", title: "The Former Starlet",
      tagline: "Two pictures, one scandal, and she still signs menus.",
      stats: { Vitality: 0, Composure: 1, Reason: 0, Presence: 2, Sensitivity: -1 },
      names: ["Georgina", "Marilyn", "Maxine", "Violet"],
      styles: ["Alexis Carrington Colby", "Up in Pumps", "Jackie O"],
      cozy: ["Charity Events", "Antiques & Furniture"],
      careers: ["actress", "nightclub singer", "model", "TV hostess"],
      items: ["a fur stole", "a signed co-star portrait", "a vanity case of stage make-up", "a scrapbook of notices, kind and cruel"],
      stakes: ["an old rival who's just moved to town", "the co-star you never quite got over", "a reporter fishing for your memoir"],
      moves: ["hart", "crockett", "steele"],
    },
    {
      id: "busybody", title: "The Busybody",
      tagline: "Nothing stirs in this village without her hearing by lunch.",
      stats: { Vitality: -1, Composure: 2, Reason: 0, Presence: 1, Sensitivity: 0 },
      names: ["Birdie", "Hyacinth", "Muriel", "Opal"],
      styles: ["Martha's Vineyard", "Blouse Barn", "All the Cardigans"],
      cozy: ["Gardening", "Quilting"],
      careers: ["postmistress", "church secretary", "telephone operator", "school receptionist"],
      items: ["binoculars, “for the birds”", "a heavily annotated parish directory", "a tin of shortbread for callers", "a police scanner"],
      stakes: ["a neighbour you've feuded with for thirty years", "the new minister you're determined to marry off", "a daughter who rarely rings"],
      moves: ["marple", "ramotswe", "shumway"],
    },
    {
      id: "teacher", title: "The Schoolteacher",
      tagline: "She marked three generations' homework and remembers every fib.",
      stats: { Vitality: -1, Composure: 1, Reason: 2, Presence: 0, Sensitivity: 0 },
      names: ["Ernestine", "Jane", "Laura", "Louise"],
      styles: ["Office Hours", "Dorothy Zbornak"],
      cozy: ["Collecting (stamps, buttons, pressed flowers…)", "Scrapbooking"],
      careers: ["teacher", "librarian", "headmistress", "crossword setter"],
      items: ["a red pen", "every Gold Crown Mystery, pencilled in the margins", "a card index of former pupils", "a magnifying glass"],
      stakes: ["a former pupil now sitting on the town council", "a crossword rival at the Gazette", "the teaching prize that went to the wrong woman"],
      moves: ["poirot", "encyclopedia", "holmes"],
    },
    {
      id: "salt", title: "The Old Salt",
      tagline: "Ran a lobster boat forty years; still won't touch a life jacket.",
      stats: { Vitality: 2, Composure: 1, Reason: 0, Presence: 0, Sensitivity: -1 },
      names: ["Barbara", "Billy", "Pearl", "Ruby"],
      styles: ["Goin' Fishin'", "Speed Walkin'"],
      cozy: ["Birding", "Cooking"],
      careers: ["lobsterwoman", "harbour pilot", "park ranger", "gym teacher"],
      items: ["a brass ship's compass", "a rowing skiff", "a thermos of something stouter than coffee", "a tide table scribbled in the margins"],
      stakes: ["the harbourmaster, who's carried a torch for years", "the rival who poached your best grounds", "a grandson itching to sell the boat"],
      moves: ["seavers", "knight", "frankjoe"],
    },
    {
      id: "spiritualist", title: "The Spiritualist",
      tagline: "Reads tea leaves at the church fête; now and then they answer back.",
      stats: { Vitality: -1, Composure: 0, Reason: 1, Presence: 0, Sensitivity: 2 },
      names: ["Daisy", "Jessica", "Rosemary"],
      styles: ["Hippy Dippy", "Martha's Vineyard"],
      cozy: ["Painting", "Pottery"],
      careers: ["astrologer", "antiques dealer", "folklorist", "hospice chaplain"],
      items: ["a tarot deck short one card", "a yard-sale crystal ball", "your late husband's pipe, still faintly scented", "a Ouija board up in the attic"],
      stakes: ["a sister who calls your gift rubbish", "a regular client who abruptly stopped coming", "your late partner, apparently trying to get a word in"],
      moves: ["cooper", "fatherbrown", "scarecrow"],
    },
    {
      id: "maven", title: "The Maven",
      tagline: "Make her your own.",
      custom: true,
      stats: { Vitality: 0, Composure: 1, Reason: 1, Presence: 0, Sensitivity: -1 },
      names: ["Barbara", "Billy", "Birdie", "Daisy", "Doris", "Ernestine", "Georgina", "Hyacinth", "Jane", "Jessica", "Laura", "Louise", "Marilyn", "Mavis", "Maxine", "Muriel", "Nellie", "Opal", "Pearl", "Rosemary", "Ruby", "Ruth", "Violet"],
      styles: ["Alexis Carrington Colby", "All the Cardigans", "Blouse Barn", "Dorothy Zbornak", "Goin' Fishin'", "Hippy Dippy", "Jackie O", "Martha's Vineyard", "Office Hours", "Speed Walkin'", "Up in Pumps"],
      cozy: ["Antiques & Furniture", "Baking", "Birding", "Charity Events", "Cooking", "Gardening", "Knitting", "Painting", "Pottery", "Quilting", "Scrapbooking", "Collecting"],
      careers: [],
      items: [],
      stakes: ["a rival", "an old flame", "a grandchild", "a grudge"],
      moves: [],
    },
  ],
};
