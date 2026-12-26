// One GEM per question: id | answer | why it's a nice find (shown after the round is over).
// A GEM isn't the rarest answer. It should be guessable, a little surprising, and satisfying to land on.
const TEXT = `
geo-border-germany|Luxembourg|Small enough to cross in about an hour, yet it has three neighbours.
geo-border-russia|North Korea|The two meet along a border only about 17 km long.
geo-border-china|Bhutan|The mountain kingdom tucked between China and India.
geo-border-brazil|Suriname|The smallest independent country in South America.
geo-border-drc|Zambia|It wraps around the Congo's long southern "pedicle".
geo-border-turkey|Azerbaijan|They touch only through the exclave of Nakhchivan.
geo-med-coast|Monaco|Barely 4 km of coast, and all of it Mediterranean.
geo-black-sea|Georgia|Its Black Sea resort of Batumi has palm trees and pebble beaches.
geo-letter-z|Belize|The only country in Central America with English as its official language.
geo-capital-b|Bridgetown|The capital of Barbados grew up around a bridge over the Careenage.
geo-capital-m|Montevideo|The southernmost capital city in the Americas.
geo-capitals-africa|Windhoek|Namibia's capital hosts one of Africa's biggest Oktoberfests.
geo-capitals-europe|Valletta|The smallest capital city in the European Union.
geo-eu|Malta|The EU's smallest member state.
geo-euro|San Marino|Not in the EU, but it still mints its own euro coins.
geo-non-eu|Liechtenstein|One of only two countries surrounded entirely by landlocked countries.
geo-pop-50m|Myanmar|Home to more than 50 million people and thousands of temples at Bagan.
geo-south-hemisphere|Madagascar|Most of its wildlife is found nowhere else on Earth.
geo-equator|Sao Tome and Principe|You can stand on the Equator on a tiny island called Rolas.
geo-landlocked-africa|Lesotho|The only country that lies entirely above 1,000 metres.
geo-stan|Kyrgyzstan|Its name is often linked to forty clans of legend.
geo-south-america|Guyana|The only South American country with English as its official language.
geo-four-letters|Oman|The only country whose name starts with O.
geo-drive-left|Suriname|One of just two countries on mainland South America that drive on the left.
geo-caribbean|Montserrat|Its capital, Plymouth, was buried by a volcano.
geo-us-states-m|Maine|The only state that borders exactly one other state.
geo-us-states-n|Nebraska|The only state with a single-chamber parliament.
geo-us-state-capitals|Juneau|You can't drive there: it's reached by sea or air.
geo-canada|Yukon|Home of the Klondike Gold Rush.
geo-danube|Moldova|It touches the Danube for only a few hundred metres.
geo-german-states|Bremen|The smallest German state, and the home of four musical animals.
geo-deserts|Atacama|Some weather stations there have gone years without measurable rain.
geo-eight-thousanders|Annapurna|The first 8,000-metre peak ever climbed, in 1950.
geo-mountain-ranges|Atlas|Named after the Titan who held up the sky.
geo-tube|Waterloo and City|Two stations, and trains that never come above ground in service.
geo-italy-cities|Siena|Its Palio horse race runs around the main square.
geo-seas|Sargasso|The only sea with no coastline.
geo-uk-cities|Ely|A cathedral city small enough to be mistaken for a market town.
geo-japan-cities|Nara|Deer wander its streets and bow for crackers.
obj-feet|toe ring|Technically worn on your feet, and almost always forgotten.
obj-school-bag|crumbs|Nobody packs them. Everybody has them.
obj-batteries|pacemaker|The most important battery anyone carries.
obj-bathroom|rubber duck|A bath toy with its own collectors.
obj-camping|marshmallows|Not essential. Completely essential.
obj-wheels|suitcase|Wheels on luggage only became common in the 1970s.
obj-lock|canal|Boats go up and down hills thanks to locks.
obj-glass|hourglass|Glass outside, and sand (glass's main ingredient) inside.
obj-office|stress ball|The least productive, most useful thing on the desk.
obj-kitchen-drawer|melon baller|A tool with exactly one job.
obj-fold|origami|Folding as an art form.
obj-inflate|whoopee cushion|The Romans had a version too, or so the story goes.
obj-strings|hurdy gurdy|Strings, but played by turning a wheel.
obj-hang|dartboard|The one thing on the wall you're meant to throw things at.
obj-hat|deerstalker|Sherlock's hat, though the books never quite call it that.
obj-sharp|dart|Pointed by design, and thrown for fun.
obj-doors|advent calendar|Up to 25 doors, and chocolate behind them.
obj-christmas|gingerbread house|A decoration you can eat.
obj-stick|velcro|Inspired by burrs stuck to a dog's fur.
obj-plug|lava lamp|Invented in Britain in 1963.
obj-paper|kite|A piece of paper that flies.
obj-round|manhole cover|Round, so it can't fall down its own hole.
food-red-fruit|pomegranate|One fruit can hold hundreds of seeds.
food-breakfast|kippers|Smoked herring, once a British breakfast staple.
food-pizza-toppings|artichokes|One quarter of a classic quattro stagioni.
food-pasta|orecchiette|The name means "little ears".
food-caffeine|hot chocolate|Cocoa naturally contains a little caffeine.
food-underground|peanut|It flowers above ground, then buries its own pods.
food-japan|mochi|Rice pounded until it turns stretchy.
food-french-cheese|Roquefort|Ripened in caves in southern France.
food-chocolate-bars|Toblerone|There's a bear hidden in the mountain on the older logo.
food-served-chips|mussels|Moules-frites is a favourite in Belgium and northern France.
food-herbs|tarragon|The herb that makes a Bearnaise sauce.
food-spices|saffron|Hand-picked from crocus flowers, three threads at a time.
food-nuts|macadamia|Native to Australia, with a famously tough shell.
food-cocktails|dark n stormy|Dark rum and ginger beer, linked with Bermuda.
food-green-veg|okra|Also known as lady's fingers.
food-italian-desserts|affogato|Ice cream "drowned" in espresso.
food-biscuits|garibaldi|Named after an Italian general, and full of currants.
food-beans-pulses|borlotti|Speckled pink when raw, brown once cooked.
food-indian|kulfi|A dense frozen dessert, often set in cone moulds.
food-potato|gnocchi|Little potato dumplings, often mistaken for pasta.
food-fish|monk|An ugly fish with a very elegant fillet.
food-soup|gazpacho|The soup that's meant to be cold.
food-condiments|horseradish|The heat hits your nose, not your tongue.
food-orange-foods|salmon|Its colour comes from what it eats.
food-bread|pumpernickel|A dense German rye bread baked slowly for many hours.
food-vowel-fruit-veg|artichoke|You're eating a flower bud.
food-spanish|churros|Crisp, sugary, and best dunked in thick chocolate.
food-baking-ingredients|courgette|The secret of a very moist cake.
food-citrus|yuzu|A fragrant citrus much loved in Japanese cooking.
food-sandwich|crisps|Crunchy, cheap and completely valid.
nat-rainforest|okapi|It looks like a zebra, but its closest relative is the giraffe.
nat-ocean-mammals|narwhal|That "horn" is really a long spiral tooth.
nat-hibernate|bat|Its heartbeat can slow to a few beats a minute.
nat-flightless|kakapo|The world's only flightless parrot.
nat-stripes|okapi|Stripy legs help calves follow their mothers.
nat-australia|quokka|The smiling marsupial of Rottnest Island.
nat-fruit-trees|quince|Rock hard when raw, rosy and fragrant when cooked.
nat-arctic|narwhal|Known as the unicorn of the sea.
nat-winged-insects|earwig|Most people never notice its folded wings.
nat-nocturnal|aardvark|One of the first animals in the dictionary, and rarely seen awake.
nat-big-cats|serval|It has the longest legs for its size of any cat.
nat-dog-breeds|basenji|The dog that yodels rather than barks.
nat-garden-birds|goldcrest|Britain's smallest bird, along with the firecrest.
nat-trees-britain|yew|Some churchyard yews are thought to be over 1,000 years old.
nat-flowers|forget me not|A tiny blue flower with a very big request.
nat-sharks|goblin|A deep-sea shark with jaws that shoot forward.
nat-dinosaurs|ankylosaurus|Armoured all over, with a club for a tail.
nat-snakes|hognose|It plays dead when it feels threatened.
nat-collective|parliament|The collective noun for owls.
nat-baby-animals|leveret|A baby hare, born furry with its eyes open.
nat-african-safari|secretary bird|A long-legged bird of prey that stamps on snakes.
nat-farm|alpaca|It hums to its herd.
nat-rodents|capybara|The world's largest rodent, and possibly its calmest.
nat-reptiles|komodo dragon|The largest living lizard.
nat-black-white|puffin|Black and white, until you reach that beak.
nat-venomous|platypus|Males have a venomous spur on each back leg.
nat-shells|nautilus|A living relative of squid and octopus, with a spiral shell.
nat-poison-plants|rhubarb leaves|The stalks make crumble, but the leaves are toxic.
nat-aquatic|octopus|Three hearts, blue blood and eight arms.
br-trainers|Onitsuka Tiger|The Japanese brand that later grew into Asics.
br-german-cars|Trabant|East Germany's famous little car, with a body made of Duroplast.
br-japan-cars|Datsun|The old name for many Nissan cars.
br-british-cars|Reliant|Makers of the three-wheeled Robin.
br-phones|Nokia|It began in 1865 as a paper mill.
br-fast-food|Jollibee|The Philippines' favourite, with a smiling bee.
br-consoles|Atari|The name comes from the board game Go.
br-soft-drinks|Irn-Bru|Scotland's other national drink.
br-watches|Timex|It sold watches that "take a licking and keep on ticking".
br-laptops|Toshiba|A pioneer of the mass-market laptop in the 1980s.
br-sportswear|Slazenger|Supplier of Wimbledon's tennis balls since 1902.
br-supermarkets|Booths|A family-run chain in the north of England.
br-luxury-fashion|Moschino|The fashion house with a sense of humour.
br-social|Bebo|Remember sharing the luv?
br-airlines|Pan Am|It even took bookings for flights to the Moon.
br-banks|Coutts|Banker to the British royal family.
br-toys|Meccano|Invented in Liverpool as "Mechanics Made Easy".
br-streaming|Mubi|Every film picked by a person, not a formula.
br-crisps|Frazzles|Shaped like bacon, made from corn.
br-italian-cars|Vespa|Italian for "wasp".
br-coffee|Lavazza|Founded in Turin in 1895.
br-chocolate-makers|Tony's Chocolonely|Its bars break into deliberately unequal pieces.
br-clothes-abc|Birkenstock|A shoemaking name that goes back to 1774.
br-games-publishers|Konami|Up, up, down, down, left, right, left, right, B, A.
br-uk-high-street|Blockbuster|Be kind, rewind.
br-google-microsoft|Encarta|An encyclopaedia on a CD-ROM.
br-perfume-beauty|Lush|The company that gave the world the bath bomb.
sp-london-clubs|Leyton Orient|One of London's oldest professional clubs.
sp-world-cup|Uruguay|Winners of the very first World Cup, in 1930.
sp-racket|real tennis|The ancestor of tennis, played indoors with sloping roofs.
sp-f1-teams|Cadillac|The grid's new American name for 2026.
sp-ball|sepak takraw|Like volleyball, but played with the feet.
sp-olympic-hosts|Finland|Helsinki hosted the Summer Games in 1952.
sp-scottish-clubs|Queen of the South|Nicknamed the Doonhamers, and based in Dumfries.
sp-ice|curling|The stones traditionally come from Ailsa Craig in Scotland.
sp-olympic-sports|modern pentathlon|Five very different sports in one event.
sp-tennis-champions|Marin Cilic|Winner of the 2014 US Open.
sp-f1-champions|Jody Scheckter|Africa's only Formula 1 champion.
sp-premier-league-clubs|Swindon Town|One season, 1993-94, and 100 goals conceded.
sp-english-counties-cricket|Glamorgan|The only Welsh first-class county.
sp-test-cricket|Ireland|Awarded Test status in 2017.
sp-martial-arts|capoeira|A Brazilian martial art disguised as a dance.
sp-nba|Utah Jazz|The name came with the team from New Orleans.
sp-nfl|Green Bay Packers|The only major US team owned by its fans.
sp-champions-league-winners|Nottingham Forest|Two European Cups, but only one league title.
sp-track-field|steeplechase|Running, jumping, and a guaranteed soggy foot.
sp-gymnastics|pommel horse|It really did begin with a wooden horse for practising mounting.
sp-football-positions|sweeper|The spare defender behind the back line.
sp-swimming|doggy paddle|Everyone's first stroke.
sp-rugby-nations|Portugal|They beat Fiji at the 2023 World Cup.
sp-golf-terms|albatross|Three under par, and as rare as it sounds.
sp-winter-olympics|biathlon|Ski until your heart pounds, then shoot straight.
sp-equipment|boomerang|Sports equipment that delivers itself back.
sp-real-madrid|Michael Owen|A Ballon d'Or winner who spent one season in Spain.
sp-no-ball|archery|You're aiming at a very small circle.
sp-italian-champions|Sampdoria|Champions just once, in 1991.
sp-football-stadiums|Hampden Park|Once the largest stadium in the world.
ent-disney|Robin Hood|A fox plays the title role.
ent-nolan|Insomnia|A thriller set where the sun won't go down.
ent-spielberg|Duel|One man, one car and one very angry truck.
ent-tarantino|Jackie Brown|His only feature adapted from a novel.
ent-marvel|Squirrel Girl|In the comics, she has beaten Doctor Doom.
ent-dc|Plastic Man|A crook turned stretchy superhero.
ent-one-word-names|Bjork|She once arrived at the Oscars dressed as a swan.
ent-friends|Gunther|The actor got the part partly because he could work a coffee machine.
ent-harry-potter|Peeves|A major nuisance in the books, missing from the films.
ent-star-wars|Admiral Ackbar|It's a trap!
ent-simpsons|Hans Moleman|He was saying "Boo-urns".
ent-pixar|A Bug's Life|Pixar's second film, from 1998.
ent-musicals|Starlight Express|Performed entirely on roller skates.
ent-shakespeare|Cymbeline|A late play set in ancient Britain.
ent-pokemon-1|Ditto|A pink blob that can become anything.
ent-game-franchises|Worms|Turn-based warfare with exploding sheep.
ent-nintendo|Tingle|A 35-year-old man who wants to be a fairy.
ent-talking-animals|Watership Down|A film about rabbits that shocked a generation.
ent-long-tv|Red Dwarf|Three million years into deep space.
ent-bond-films|Octopussy|Roger Moore defuses a bomb dressed as a clown.
ent-beatles|Octopus's Garden|Written by Ringo.
ent-albums|Parachutes|Coldplay's debut, with a glowing globe on the cover.
ent-boy-bands|East 17|Named after the postcode for Walthamstow.
ent-dance|charleston|The dance craze of the 1920s.
ent-music-genres|sea shanty|Work songs that kept sailors pulling in time.
ent-fictional-dogs|Gromit|He never says a word, or needs to.
ent-board-games|Kerplunk|Named after the sound of falling marbles.
ent-fairy-tales|Rumpelstiltskin|Guessing his name is the whole point.
ent-classic-novels|Villette|Charlotte Bronte's last completed novel.
ent-colour-bands|King Crimson|Progressive rock pioneers from London.
sci-elements|Tungsten|It has the highest melting point of any metal.
sci-one-letter|Tungsten|W is for wolfram.
sci-odd-symbol|Antimony|Sb comes from its Latin name, stibium.
sci-named-people|Curium|Named after Marie and Pierre Curie.
sci-gases|Xenon|The name comes from the Greek for "stranger".
sci-named-places|Ytterbium|One of four elements named after the Swedish village of Ytterby.
sci-planets|Ceres|The only dwarf planet in the asteroid belt.
sci-moons|Enceladus|It sprays plumes of icy water into space.
sci-bones|coccyx|The remains of your tail.
sci-organs|skin|The body's largest organ.
sci-muscles|sartorius|The longest muscle in the body.
sci-programming|COBOL|Decades old, and still working in banks.
sci-clouds|lenticular|The cloud most likely to be mistaken for a UFO.
sci-measuring|sundial|No moving parts, apart from the Earth.
sci-lab|crucible|Built to survive ferocious heat.
sci-computer-parts|floppy disk|It lives on as the save icon.
sci-constellations|Cassiopeia|A bright W in the northern sky.
sci-ologies|mycology|The study of fungi.
sci-si-units|candela|The unit of brightness, named after the candle.
sci-units-length|furlong|Still used to measure horse races.
sci-blood|platelets|The tiny fragments that plug a cut.
sci-vitamins|niacin|Better known as vitamin B3.
sci-browsers-os|Netscape|It once ruled the web.
sci-scientists|Mary Anning|The fossil hunter of Lyme Regis.
sci-diseases|scarlet fever|The reason the Velveteen Rabbit's toys had to go.
sci-20th-inventions|sliced bread|First sold in 1928, and the best thing since.
sci-energy|geothermal|Heat from deep underground helps to warm most of Iceland's homes.
sci-space-missions|Philae|The first craft to make a soft landing on a comet.
sci-gemstones|opal|Australia produces most of the world's supply.
sci-rocks|pumice|The rock that floats.
sci-eye-ear|stirrup|The smallest bone in the human body.
sci-plant-parts|thorn|Every rose has one, although botanists call them prickles.
sci-maths-shapes|torus|The proper name for a doughnut.
sci-periods|Devonian|Known as the Age of Fishes.
sci-file-types|gif|Hard or soft G? The argument goes on.
his-us-presidents|Grover Cleveland|The first president to serve two separate terms.
his-uk-pms|Alec Douglas-Home|He gave up an earldom to take the job.
his-monarchs|Lady Jane Grey|Queen for about nine days.
his-wives|Anne of Cleves|She outlived Henry and all his other wives.
his-wonders|Petra|A city carved into rose-coloured rock.
his-soviet|Moldova|Known for some of the world's largest wine cellars.
his-yugoslavia|Slovenia|Its war of independence lasted just ten days.
his-greek-gods|Nemesis|The goddess of getting what you deserve.
his-roman-gods|Janus|Two faces, and the namesake of January.
his-egypt-gods|Bastet|The goddess with a cat's head.
his-emperors|Vespasian|He started the Colosseum, and taxed urine.
his-explorers|Ibn Battuta|He travelled around 117,000 km in the 14th century.
his-moonwalkers|Michael Collins|He orbited alone while the others walked.
his-ww2-battles|Monte Cassino|Four assaults on a hilltop monastery.
his-british-battles|Bosworth|Richard III lost his crown and his life there.
his-ancient-civilisations|Phoenicians|Traders whose alphabet became the ancestor of ours.
his-old-currencies|drachma|A name used since ancient Greece.
his-castles|Bodiam|The moated castle that looks like a child's drawing.
his-queens-women|Mary Seacole|She nursed soldiers in the Crimean War.
his-assassinated|Spencer Perceval|The only British Prime Minister to be assassinated.
his-french-leaders|Willy Brandt|Winner of the 1971 Nobel Peace Prize.
his-british-empire|Malta|Awarded the George Cross as an entire island.
his-crimes|Calico Jack|A pirate best known for his crewmates, Anne Bonny and Mary Read.
his-1960-africa|Madagascar|Independent from France on 26 June 1960.
his-inventors|Hedy Lamarr|A film star who co-invented a frequency-hopping radio system.
his-tudor-stuart|Regency|Nine years that gave us Beau Brummell and Pride and Prejudice.
his-ships|Mary Celeste|Found adrift in 1872 with nobody aboard.
his-philosophers|Diogenes|He lived in a large jar and mocked Plato.
his-ww1|Japan|It fought on the Allied side.
his-medieval-jobs|fletcher|The person who made the arrows.
gen-nato|Quebec|Say it "keh-beck".
gen-greek|Omicron|It simply means "little O".
gen-zodiac|goat|Hiding in both systems, if you count Capricorn.
gen-monopoly|Free Parking|Officially, nothing happens when you land there.
gen-mr-men|Topsy-Turvy|He does everything the wrong way round.
gen-chess|en passant|The pawn move that starts arguments.
gen-phobias|coulrophobia|The fear of clowns.
gen-card-games|cribbage|The card game with its own wooden board.
gen-religions|Zoroastrianism|One of the world's oldest organised religions.
gen-languages|Swahili|Its name comes from the Arabic for "coasts".
gen-currencies|zloty|The Polish word means "golden".
gen-colours|periwinkle|A colour named after a flower.
gen-q-words|quokka|A small smiling marsupial, worth 20 points in Scrabble.
gen-double-z|paparazzi|From a photographer called Paparazzo in La Dolce Vita.
gen-body-3|lip|Three letters, and right under your nose.
gen-units-time|fortnight|Short for "fourteen nights".
gen-anniversaries|tin|Ten years, and all you get is tin.
gen-punctuation|interrobang|A question mark and exclamation mark in one. Really?!
gen-uniform-jobs|lollipop lady|A uniform, a sign and total authority over traffic.
gen-musical-terms|pizzicato|Plucking strings that are normally bowed.
gen-bible-books|Habakkuk|Three short chapters and one great name.
gen-landmarks|Angkor Wat|It appears on Cambodia's flag.
gen-rhyme-cat|acrobat|It lands on its feet, too.
gen-knots|sheepshank|A knot that shortens a rope without cutting it.
gen-dwarfs|Bashful|Always the one people forget.
gen-sevens|samurai|The 1954 film that inspired The Magnificent Seven.
gen-occupations-ist|ventriloquist|A job that's all talk, with no lip movement.
gen-superstitions|three drains|Walk over two for luck, never three.
gen-hair|beehive|The towering style of 1960.
gen-words-ending-x|phoenix|It always comes back.
gen-park|bandstand|A stage that hardly ever has a band.
gen-party|pass the parcel|The most suspicious music-stopping in the world.
gen-money-slang|monkey|Five hundred pounds, for reasons nobody can prove.
gen-instruments|didgeridoo|Traditionally a branch hollowed out by termites.
`;

export const GEMS = new Map(TEXT.trim().split('\n').map((line) => {
  const [id, answer, note] = line.split('|');
  return [id, { answer, note }];
}));
