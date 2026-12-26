import { COUNTRIES } from '../countries.js';
import { makeQuestion, parseQuestions } from '../parse.js';

const REF = 'Jungleon country table (UN members, checked against the CIA World Factbook)';
const country = (id, level, prompt, test, asOf) => makeQuestion({
  id: 'geo-' + id, subject: 'geography', level, prompt, ref: REF, asOf,
  answers: COUNTRIES.filter(test).map((c) => ({ name: c.name, aliases: c.aliases, tier: c.tier })),
});
const capital = (id, level, prompt, test) => makeQuestion({
  id: 'geo-' + id, subject: 'geography', level, prompt, ref: REF,
  answers: COUNTRIES.filter(test).map((c) => ({ ...c.capital, tier: c.tier })),
});
const list = (id, level, prompt, codes, asOf) => country(id, level, prompt, (c) => codes.split(' ').includes(c.code), asOf);
const touches = (code) => (c) => c.borders.includes(code);

const fromTable = [
  country('border-germany', 'E', 'Countries that share a land border with Germany', touches('DE')),
  country('border-russia', 'M', 'Countries that share a land border with Russia', touches('RU')),
  country('border-china', 'M', 'Countries that share a land border with China', touches('CN')),
  list('border-brazil', 'M', 'Countries in South America that share a land border with Brazil', 'AR BO CO GY PE PY SR UY VE'),
  country('border-drc', 'H', 'Countries that border the Democratic Republic of the Congo', touches('CD')),
  country('border-turkey', 'M', 'Countries that share a land border with Turkey', touches('TR')),
  country('med-coast', 'M', 'Countries with a coastline on the Mediterranean Sea', (c) => c.has('m')),
  list('black-sea', 'E', 'Countries with a coastline on the Black Sea', 'BG GE RO RU TR UA'),
  country('letter-z', 'M', 'Countries with the letter Z in their English name', (c) => [c.name, ...(c.code === 'CZ' ? c.aliases : [])].join().toLowerCase().includes('z')),
  capital('capital-b', 'M', 'Capital cities beginning with the letter B', (c) => c.capital.name.startsWith('B')),
  capital('capital-m', 'H', 'Capital cities beginning with the letter M', (c) => c.capital.name.startsWith('M') && c.code !== 'VA'),
  capital('capitals-africa', 'H', 'Capital cities of African countries', (c) => c.continent === 'AF'),
  capital('capitals-europe', 'E', 'Capital cities of European countries', (c) => c.continent === 'EU'),
  country('eu', 'E', 'Member countries of the European Union', (c) => c.has('e'), '2026-10'),
  list('euro', 'E', 'Countries that use the euro as their currency', 'AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK', '2026-01'),
  list('non-eu', 'M', 'European countries that are not in the European Union', 'AL AD BY BA GE IS XK LI MD MC ME MK NO RU SM RS CH TR UA GB VA AM AZ KZ', '2026-10'),
  list('pop-50m', 'E', 'Countries with a population of more than 50 million', 'IN CN US ID PK NG BR BD RU ET MX JP EG PH CD VN IR TR DE TH TZ GB FR ZA IT KE MM CO KR SD UG', '2025-07'),
  country('south-hemisphere', 'M', 'Countries that lie entirely in the Southern Hemisphere', (c) => c.has('s')),
  list('equator', 'H', 'Countries whose territory is crossed by the Equator', 'EC CO BR ST GA CG CD UG KE SO MV ID KI'),
  country('landlocked-africa', 'H', 'Landlocked countries in Africa', (c) => c.continent === 'AF' && c.has('l')),
  country('stan', 'E', 'Countries whose names end in “stan”', (c) => c.name.endsWith('stan')),
  country('south-america', 'E', 'Independent countries in South America', (c) => c.continent === 'SA'),
  country('four-letters', 'M', 'Countries with exactly four letters in their English name', (c) => c.name.length === 4),
  country('drive-left', 'M', 'Countries where traffic drives on the left', (c) => c.has('d')),
];

const written = parseQuestions('geography', `
@geo-caribbean|M|Islands and island groups in the Caribbean|ref=Encyclopaedia Britannica: West Indies|ignore=island islands
Jamaica, Cuba, Barbados, Bahamas, Puerto Rico, Hispaniola=Haiti=Dominican Republic, Trinidad=Trinidad and Tobago, Saint Lucia // Antigua=Antigua and Barbuda, Aruba, Grenada, Cayman=Grand Cayman, Tobago, Curacao, Martinique, Guadeloupe, Turks and Caicos, British Virgin=Virgin, US Virgin=United States Virgin, Saint Kitts=Saint Kitts and Nevis, Dominica, Saint Vincent=Saint Vincent and the Grenadines, Bermuda // Anguilla, Montserrat, Barbuda, Nevis, Bonaire, Saint Martin=Sint Maarten, Saint Barts=Saint Barthelemy, Saba, Sint Eustatius=Saint Eustatius=Statia, Tortola, Virgin Gorda, Saint Thomas, Saint Croix, Saint John, Mustique, Canouan, Bequia, Union, Carriacou, Necker, Anegada, Margarita=Isla Margarita, Tortuga, Isla de la Juventud=Isle of Youth, Cayman Brac, Little Cayman, Roatan, Cozumel
@geo-us-states-m|M|US states beginning with the letter M
Massachusetts, Maryland, Michigan, Minnesota, Mississippi, Missouri, Montana, Maine
@geo-us-states-n|M|US states beginning with the letter N
New York, New Jersey, New Mexico, Nevada, North Carolina, North Dakota // Nebraska, New Hampshire
@geo-us-state-capitals|H|State capitals of the United States|ignore=city
Boston, Phoenix, Denver, Atlanta, Honolulu, Sacramento, Austin, Nashville, Salt Lake // Tallahassee, Indianapolis, Baton Rouge, Santa Fe, Raleigh, Columbus, Oklahoma, Little Rock, Albany, Richmond, Juneau, Topeka, Des Moines, Boise, Lincoln, Montgomery, Hartford, Springfield, Jackson, Trenton, Annapolis // Dover, Frankfort, Augusta, Lansing, Saint Paul, Jefferson, Helena, Carson, Concord, Bismarck, Columbia, Harrisburg, Providence, Pierre, Montpelier, Olympia, Charleston, Madison, Cheyenne, Salem
@geo-canada|M|Provinces and territories of Canada
Ontario, Quebec, British Columbia=BC, Alberta, Nova Scotia // Manitoba, Saskatchewan, New Brunswick, Newfoundland and Labrador=Newfoundland, Prince Edward Island=PEI, Yukon // Nunavut, Northwest Territories
@geo-danube|H|Countries the River Danube flows through or along
Germany, Austria, Hungary, Romania // Slovakia, Serbia, Bulgaria, Croatia // Ukraine, Moldova
@geo-german-states|H|Federal states of Germany
Bavaria=Bayern, Berlin, Hamburg // Saxony=Sachsen, Hesse=Hessen, Bremen, Brandenburg, North Rhine-Westphalia=Nordrhein-Westfalen=NRW, Baden-Wurttemberg // Lower Saxony=Niedersachsen, Rhineland-Palatinate=Rheinland-Pfalz, Saarland, Saxony-Anhalt=Sachsen-Anhalt, Thuringia=Thuringen, Schleswig-Holstein, Mecklenburg-Vorpommern=Mecklenburg-Western Pomerania
@geo-deserts|H|Named deserts of the world|ignore=desert
Sahara, Gobi, Kalahari, Arabian, Mojave // Atacama, Namib, Sonoran, Great Victoria, Thar=Great Indian, Negev, Antarctic, Arctic, Simpson, Gibson // Great Sandy, Chihuahuan, Great Basin, Patagonian, Taklamakan, Karakum, Kyzylkum, Syrian, Rub al Khali=Empty Quarter, Libyan, Nubian, Tanami, Sinai=Sinai Peninsula, Danakil, Karoo, Painted, Judaean, Sechura, Nafud, Registan, Colorado, Ordos, Tabernas, Eastern, Western, Strzelecki, Black Rock, Chalbi, Dasht-e Kavir, Dasht-e Lut=Lut, Kubuqi, Tengger, Tenere, Badain Jaran, Aralkum, Death Valley
@geo-eight-thousanders|H|Mountains taller than 8,000 metres|ignore=mount mountain|ref=UIAA list of eight-thousanders
Everest=Chomolungma=Sagarmatha, K2=Godwin Austen // Annapurna=Annapurna I, Kangchenjunga=Kanchenjunga, Lhotse, Nanga Parbat // Makalu, Cho Oyu, Dhaulagiri, Manaslu, Gasherbrum I=Hidden Peak, Broad Peak, Gasherbrum II, Shishapangma
@geo-mountain-ranges|M|Mountain ranges anywhere in the world|ignore=mountains mountain range
Alps, Himalayas, Andes, Rockies=Rocky, Pyrenees // Appalachians=Appalachian, Atlas, Urals=Ural, Pennines, Carpathians=Carpathian, Dolomites, Apennines, Caucasus, Cairngorms, Sierra Nevada, Cascades=Cascade, Karakoram, Hindu Kush, Drakensberg, Great Dividing, Smoky=Great Smoky // Balkans=Balkan, Blue Ridge, Blue, Tatras=Tatra, Jura, Vosges, Harz, Altai, Tian Shan, Kunlun, Zagros, Taurus, Pamirs=Pamir, Ozarks, Teton, Adirondacks, Catskills, Southern Alps, Sierra Madre, Brooks, Alaska, Rwenzori, Ethiopian Highlands, Scandinavian, Dinaric Alps, Grampians, Brecon Beacons, Mourne, Snowdonia, Western Ghats, Eastern Ghats, Sudetes, Rhodope, Alborz, Black Hills, White, Green, Transantarctic, Hoggar=Ahaggar, Pontic, Massif Central, Lebanon=Mount Lebanon, Anti-Lebanon, Crimean, Lesser Caucasus, Greater Caucasus, Eifel, Sayan, Armenian Highlands, Vinson Massif
@geo-tube|M|London Underground lines|ignore=line|ref=Transport for London
Central, Northern, Victoria, Piccadilly, Bakerloo, Jubilee, Circle, District // Metropolitan, Hammersmith and City // Waterloo and City
@geo-italy-cities|E|Cities in Italy|ref=ISTAT list of Italian communes
Rome=Roma, Milan=Milano, Venice=Venezia, Florence=Firenze, Naples=Napoli, Turin=Torino, Pisa, Verona // Bologna, Genoa=Genova, Palermo, Bari, Siena, Parma, Catania, Rimini, Bergamo, Modena, Lecce, Como, Padua=Padova, Trieste, Perugia, Cagliari // Brescia, Ravenna, Ferrara, Mantua=Mantova, Vicenza, Treviso, Udine, Trento, Bolzano, Salerno, Syracuse=Siracusa, Messina, Livorno=Leghorn, Lucca, Ancona, Pescara, Foggia, Taranto, Brindisi, Cremona, Piacenza, Reggio Emilia, Reggio Calabria, Arezzo, Matera, Assisi, Monza, Novara, Trapani, Sassari, Olbia, La Spezia, Savona, Pavia, Latina, Terni, Prato, Pistoia, Grosseto, Viterbo, Orvieto, Agrigento, Marsala, Aosta, Cosenza, Catanzaro, Potenza, Benevento, Caserta, Alessandria, Asti, Varese, Lecco, Lodi, Sondrio, Cuneo, L'Aquila, Imola
@geo-seas|H|Seas of the world with “Sea” in their name|ignore=sea
Mediterranean, Red, Black, Dead, North, Caribbean, Baltic, Irish // Caspian, Adriatic, Aegean, Arabian, South China, Coral, Tasman, Norwegian, Ionian, Bering, Barents, Weddell, Celtic // Yellow, White, Aral, Tyrrhenian, Ligurian, Marmara, Azov, Japan=of Japan, East China, Philippine, Java, Timor, Arafura, Banda, Sulu, Celebes, Okhotsk, Kara, Laptev, East Siberian, Chukchi, Beaufort, Greenland, Labrador, Ross, Amundsen, Bellingshausen, Sargasso, Andaman, Galilee, Flores, Molucca, Ceram, Bismarck, Solomon, Scotia, Alboran, Balearic, Levantine, Cretan, Wadden, Salton, Lincoln, Bali, Savu, Baffin=Baffin Bay, Laccadive, Libyan, Thracian, Visayan, Sibuyan, Koro, Pechora, Halmahera, Argentine, Davis, Archipelago, Wandel
@geo-uk-cities|E|Places in the United Kingdom with official city status|ref=UK Government list of cities (2022 Jubilee honours included)|asof=2024-01
London=City of London, Manchester, Birmingham, Liverpool, Leeds, Edinburgh, Glasgow, Cardiff, Belfast, Bristol, Newcastle=Newcastle upon Tyne, Sheffield, Oxford, Cambridge, York // Nottingham, Leicester, Southampton, Portsmouth, Aberdeen, Dundee, Swansea, Bath, Brighton=Brighton and Hove, Plymouth, Exeter, Norwich, Coventry, Derby, Hull=Kingston upon Hull, Sunderland, Bradford, Milton Keynes, Canterbury, Durham, Inverness, Stirling, Perth, Newport, Wolverhampton, Stoke=Stoke on Trent, Westminster, Winchester, Gloucester, Lincoln, Peterborough, Chester, Worcester // Lancaster, Carlisle, Preston, Salford, Wakefield, Ripon, Ely, Truro, Wells, Lichfield, Hereford, Salisbury, Saint Albans, Chichester, Chelmsford, Southend=Southend on Sea, Colchester, Doncaster, Dunfermline, Wrexham, Bangor, Saint Davids, Saint Asaph, Derry=Londonderry, Lisburn, Newry, Armagh
@geo-japan-cities|M|Cities in Japan|ignore=city
Tokyo, Osaka, Kyoto, Hiroshima, Nagasaki, Yokohama // Nagoya, Sapporo, Kobe, Fukuoka, Nara, Nagano, Fukushima, Sendai // Kawasaki, Saitama, Kanazawa, Niigata, Kumamoto, Kagoshima, Okayama, Shizuoka, Hamamatsu, Kitakyushu, Chiba, Sakai, Hakodate, Matsuyama, Naha, Oita, Miyazaki, Himeji, Gifu, Toyama, Takamatsu, Kamakura, Nikko, Aomori, Akita, Morioka, Yamagata, Utsunomiya, Toyota, Mito, Otsu, Wakayama, Matsumoto, Asahikawa, Otaru, Beppu, Saga, Tokushima, Kochi, Fukui, Kofu, Tottori, Matsue, Yamaguchi, Tsu, Maebashi, Takayama, Atami, Kurashiki, Nagaoka, Iwaki, Fujisawa, Machida, Hachioji
`);

export default [...fromTable, ...written];
