// One row per country: code | name = aliases | capital = aliases | continent | tier | tags | neighbours
// tier: how readily it comes to mind (0 common, 1 uncommon, 2 rare)
// tags: l landlocked, i island nation, e EU member, m Mediterranean coast, b Black Sea coast,
//       s wholly in the Southern Hemisphere, q crossed by the Equator, d drives on the left
// 193 UN members plus Vatican City, Palestine, Kosovo and Taiwan. Borders on land only.
const ROWS = `
AF|Afghanistan|Kabul|AS|0|l|CN IR PK TJ TM UZ
AL|Albania|Tirana|EU|1|m|GR ME MK XK
DZ|Algeria|Algiers|AF|0|m|LY ML MR MA NE TN
AD|Andorra|Andorra la Vella|EU|1|l|ES FR
AO|Angola|Luanda|AF|1|s|CD CG NA ZM
AG|Antigua and Barbuda=Antigua|Saint John's|NA|2|id|
AR|Argentina|Buenos Aires|SA|0|s|BO BR CL PY UY
AM|Armenia|Yerevan|AS|1|l|AZ GE IR TR
AU|Australia|Canberra|OC|0|sid|
AT|Austria|Vienna|EU|0|le|CH CZ DE HU IT LI SI SK
AZ|Azerbaijan|Baku|AS|1|l|AM GE IR RU TR
BS|Bahamas|Nassau|NA|0|id|
BH|Bahrain|Manama|AS|1|i|
BD|Bangladesh|Dhaka=Dacca|AS|0|d|IN MM
BB|Barbados|Bridgetown|NA|0|id|
BY|Belarus|Minsk|EU|0|l|LT LV PL RU UA
BE|Belgium|Brussels|EU|0|e|DE FR LU NL
BZ|Belize|Belmopan|NA|1||GT MX
BJ|Benin|Porto-Novo|AF|2||BF NE NG TG
BT|Bhutan|Thimphu|AS|1|ld|CN IN
BO|Bolivia|Sucre=La Paz|SA|0|ls|AR BR CL PE PY
BA|Bosnia and Herzegovina=Bosnia=Bosnia Herzegovina|Sarajevo|EU|1|m|HR ME RS
BW|Botswana|Gaborone|AF|1|lsd|NA ZA ZM ZW
BR|Brazil|Brasilia|SA|0|q|AR BO CO GF GY PE PY SR UY VE
BN|Brunei=Brunei Darussalam|Bandar Seri Begawan|AS|2|d|MY
BG|Bulgaria|Sofia|EU|0|eb|GR MK RO RS TR
BF|Burkina Faso|Ouagadougou|AF|1|l|BJ CI GH ML NE TG
BI|Burundi|Gitega=Bujumbura|AF|2|ls|CD RW TZ
KH|Cambodia|Phnom Penh|AS|0||LA TH VN
CM|Cameroon|Yaounde|AF|0||CF CG GA GQ NG TD
CA|Canada|Ottawa|NA|0||US DK
CV|Cape Verde=Cabo Verde|Praia|AF|1|i|
CF|Central African Republic=CAR|Bangui|AF|2|l|CD CG CM SD SS TD
TD|Chad|N'Djamena|AF|0|l|CF CM LY NE NG SD
CL|Chile|Santiago|SA|0|s|AR BO PE
CN|China=Peoples Republic of China=PRC|Beijing=Peking|AS|0||AF BT IN KG KZ KP LA MM MN NP PK RU TJ VN
CO|Colombia|Bogota|SA|0|q|BR EC PA PE VE
KM|Comoros|Moroni|AF|2|is|
CG|Republic of the Congo=Congo=Congo Brazzaville=Congo Republic|Brazzaville|AF|1|q|AO CD CF CM GA
CD|DR Congo=Democratic Republic of the Congo=DRC=Congo Kinshasa=Zaire|Kinshasa|AF|1|q|AO BI CF CG RW SS TZ UG ZM
CR|Costa Rica|San Jose|NA|0||NI PA
CI|Ivory Coast=Cote d'Ivoire|Yamoussoukro|AF|0||BF GH GN LR ML
HR|Croatia|Zagreb|EU|0|em|BA HU ME RS SI
CU|Cuba|Havana|NA|0|i|
CY|Cyprus|Nicosia|EU|0|iemd|GB
CZ|Czechia=Czech Republic|Prague|EU|0|le|AT DE PL SK
DK|Denmark|Copenhagen|EU|0|e|DE CA
DJ|Djibouti|Djibouti=Djibouti City|AF|2||ER ET SO
DM|Dominica|Roseau|NA|2|id|
DO|Dominican Republic|Santo Domingo|NA|0|i|HT
TL|East Timor=Timor-Leste|Dili|AS|2|isd|ID
EC|Ecuador|Quito|SA|0|q|CO PE
EG|Egypt|Cairo|AF|0|m|IL LY PS SD
SV|El Salvador|San Salvador|NA|1||GT HN
GQ|Equatorial Guinea|Malabo=Ciudad de la Paz|AF|2||CM GA
ER|Eritrea|Asmara|AF|1||DJ ET SD
EE|Estonia|Tallinn|EU|0|e|LV RU
SZ|Eswatini=Swaziland|Mbabane=Lobamba|AF|2|lsd|MZ ZA
ET|Ethiopia|Addis Ababa|AF|0|l|DJ ER KE SD SO SS
FJ|Fiji|Suva|OC|0|isd|
FI|Finland|Helsinki|EU|0|e|NO RU SE
FR|France|Paris|EU|0|em|AD BE CH DE ES IT LU MC BR SR
GA|Gabon|Libreville|AF|2|q|CG CM GQ
GM|Gambia|Banjul|AF|1||SN
GE|Georgia|Tbilisi|AS|0|b|AM AZ RU TR
DE|Germany|Berlin|EU|0|e|AT BE CH CZ DK FR LU NL PL
GH|Ghana|Accra|AF|0||BF CI TG
GR|Greece|Athens|EU|0|em|AL BG MK TR
GD|Grenada|Saint George's|NA|1|id|
GT|Guatemala|Guatemala City|NA|0||BZ HN MX SV
GN|Guinea|Conakry|AF|1||CI GW LR ML SL SN
GW|Guinea-Bissau|Bissau|AF|2||GN SN
GY|Guyana|Georgetown|SA|1|d|BR SR VE
HT|Haiti|Port-au-Prince|NA|0|i|DO
HN|Honduras|Tegucigalpa|NA|1||GT NI SV
HU|Hungary|Budapest|EU|0|le|AT HR RO RS SI SK UA
IS|Iceland|Reykjavik|EU|0|i|
IN|India|New Delhi=Delhi|AS|0|d|BD BT CN MM NP PK
ID|Indonesia|Jakarta=Nusantara|AS|0|iqd|MY PG TL
IR|Iran|Tehran|AS|0||AF AM AZ IQ PK TM TR
IQ|Iraq|Baghdad|AS|0||IR JO KW SA SY TR
IE|Ireland=Republic of Ireland=Eire|Dublin|EU|0|ied|GB
IL|Israel|Jerusalem=Tel Aviv|AS|0|m|EG JO LB PS SY
IT|Italy|Rome|EU|0|em|AT CH FR SI SM VA
JM|Jamaica|Kingston|NA|0|id|
JP|Japan|Tokyo|AS|0|id|
JO|Jordan|Amman|AS|0||IL IQ PS SA SY
KZ|Kazakhstan|Astana=Nur-Sultan|AS|0|l|CN KG RU TM UZ
KE|Kenya|Nairobi|AF|0|qd|ET SO SS TZ UG
KI|Kiribati|Tarawa=South Tarawa|OC|2|iqd|
XK|Kosovo|Pristina|EU|1|l|AL ME MK RS
KW|Kuwait|Kuwait City|AS|0||IQ SA
KG|Kyrgyzstan|Bishkek|AS|1|l|CN KZ TJ UZ
LA|Laos|Vientiane|AS|0|l|CN KH MM TH VN
LV|Latvia|Riga|EU|0|e|BY EE LT RU
LB|Lebanon|Beirut|AS|0|m|IL SY
LS|Lesotho|Maseru|AF|1|lsd|ZA
LR|Liberia|Monrovia|AF|1||CI GN SL
LY|Libya|Tripoli|AF|0|m|DZ EG NE SD TD TN
LI|Liechtenstein|Vaduz|EU|1|l|AT CH
LT|Lithuania|Vilnius|EU|0|e|BY LV PL RU
LU|Luxembourg|Luxembourg=Luxembourg City|EU|0|le|BE DE FR
MG|Madagascar|Antananarivo|AF|0|is|
MW|Malawi|Lilongwe|AF|1|lsd|MZ TZ ZM
MY|Malaysia|Kuala Lumpur|AS|0|d|BN ID TH
MV|Maldives|Male|AS|0|iqd|
ML|Mali|Bamako|AF|0|l|BF CI DZ GN MR NE SN
MT|Malta|Valletta|EU|0|iemd|
MH|Marshall Islands|Majuro|OC|2|i|
MR|Mauritania|Nouakchott|AF|2||DZ ML SN
MU|Mauritius|Port Louis|AF|1|isd|
MX|Mexico|Mexico City|NA|0||BZ GT US
FM|Micronesia=Federated States of Micronesia|Palikir|OC|2|i|
MD|Moldova|Chisinau|EU|0|l|RO UA
MC|Monaco|Monaco|EU|0|m|FR
MN|Mongolia|Ulaanbaatar=Ulan Bator|AS|0|l|CN RU
ME|Montenegro|Podgorica|EU|1|m|AL BA HR RS XK
MA|Morocco|Rabat|AF|0|m|DZ ES
MZ|Mozambique|Maputo|AF|1|sd|MW SZ TZ ZA ZM ZW
MM|Myanmar=Burma|Naypyidaw=Nay Pyi Taw|AS|1||BD CN IN LA TH
NA|Namibia|Windhoek|AF|1|sd|AO BW ZA ZM
NR|Nauru|Yaren|OC|2|isd|
NP|Nepal|Kathmandu|AS|0|ld|CN IN
NL|Netherlands=Holland|Amsterdam=The Hague|EU|0|e|BE DE
NZ|New Zealand|Wellington|OC|0|isd|
NI|Nicaragua|Managua|NA|1||CR HN
NE|Niger|Niamey|AF|1|l|BF BJ DZ LY ML NG TD
NG|Nigeria|Abuja|AF|0||BJ CM NE TD
KP|North Korea=DPRK|Pyongyang|AS|0||CN KR RU
MK|North Macedonia=Macedonia|Skopje|EU|1|l|AL BG GR RS XK
NO|Norway|Oslo|EU|0||FI RU SE
OM|Oman|Muscat|AS|0||AE SA YE
PK|Pakistan|Islamabad|AS|0|d|AF CN IN IR
PW|Palau|Ngerulmud=Melekeok|OC|2|i|
PS|Palestine|Ramallah=East Jerusalem|AS|0|m|EG IL JO
PA|Panama|Panama City|NA|0||CO CR
PG|Papua New Guinea|Port Moresby|OC|1|isd|ID
PY|Paraguay|Asuncion|SA|0|ls|AR BO BR
PE|Peru|Lima|SA|0|s|BO BR CL CO EC
PH|Philippines|Manila|AS|0|i|
PL|Poland|Warsaw|EU|0|e|BY CZ DE LT RU SK UA
PT|Portugal|Lisbon|EU|0|e|ES
QA|Qatar|Doha|AS|0||SA
RO|Romania|Bucharest|EU|0|eb|BG HU MD RS UA
RU|Russia|Moscow|EU|0|b|AZ BY CN EE FI GE KP KZ LT LV MN NO PL UA
RW|Rwanda|Kigali|AF|0|ls|BI CD TZ UG
KN|Saint Kitts and Nevis=St Kitts|Basseterre|NA|2|id|
LC|Saint Lucia|Castries|NA|1|id|
VC|Saint Vincent and the Grenadines=St Vincent|Kingstown|NA|2|id|
WS|Samoa|Apia|OC|1|isd|
SM|San Marino|San Marino=City of San Marino|EU|1|l|IT
ST|Sao Tome and Principe=Sao Tome|Sao Tome|AF|2|iq|
SA|Saudi Arabia|Riyadh|AS|0||AE IQ JO KW OM QA YE
SN|Senegal|Dakar|AF|0||GM GN GW ML MR
RS|Serbia|Belgrade|EU|0|l|BA BG HR HU ME MK RO XK
SC|Seychelles|Victoria|AF|1|isd|
SL|Sierra Leone|Freetown|AF|1||GN LR
SG|Singapore|Singapore|AS|0|id|
SK|Slovakia|Bratislava|EU|0|le|AT CZ HU PL UA
SI|Slovenia|Ljubljana|EU|0|em|AT HR HU IT
SB|Solomon Islands|Honiara|OC|2|isd|
SO|Somalia|Mogadishu|AF|0|q|DJ ET KE
ZA|South Africa|Pretoria=Cape Town=Bloemfontein|AF|0|sd|BW LS MZ NA SZ ZW
KR|South Korea=Korea|Seoul|AS|0||KP
SS|South Sudan|Juba|AF|1|l|CD CF ET KE SD UG
ES|Spain|Madrid|EU|0|em|AD FR GB MA PT
LK|Sri Lanka|Colombo=Sri Jayawardenepura Kotte=Kotte|AS|0|id|
SD|Sudan|Khartoum|AF|0||CF EG ER ET LY SS TD
SR|Suriname|Paramaribo|SA|1|d|BR GF GY
SE|Sweden|Stockholm|EU|0|e|FI NO
CH|Switzerland|Bern=Berne|EU|0|l|AT DE FR IT LI
SY|Syria|Damascus|AS|0|m|IL IQ JO LB TR
TW|Taiwan|Taipei|AS|0|i|
TJ|Tajikistan|Dushanbe|AS|1|l|AF CN KG UZ
TZ|Tanzania|Dodoma|AF|0|sd|BI CD KE MW MZ RW UG ZM
TH|Thailand|Bangkok|AS|0|d|KH LA MM MY
TG|Togo|Lome|AF|1||BF BJ GH
TO|Tonga|Nuku'alofa|OC|1|isd|
TT|Trinidad and Tobago=Trinidad|Port of Spain|NA|0|id|
TN|Tunisia|Tunis|AF|0|m|DZ LY
TR|Turkey=Turkiye|Ankara|AS|0|mb|AM AZ BG GE GR IQ IR SY
TM|Turkmenistan|Ashgabat|AS|1|l|AF IR KZ UZ
TV|Tuvalu|Funafuti|OC|2|isd|
UG|Uganda|Kampala|AF|0|lqd|CD KE RW SS TZ
UA|Ukraine|Kyiv=Kiev|EU|0|b|BY HU MD PL RO RU SK
AE|United Arab Emirates=UAE|Abu Dhabi|AS|0||OM SA
GB|United Kingdom=UK=Great Britain=Britain|London|EU|0|id|IE CY ES
US|United States=USA=US=America=United States of America|Washington DC=Washington|NA|0||CA MX
UY|Uruguay|Montevideo|SA|0|s|AR BR
UZ|Uzbekistan|Tashkent|AS|1|l|AF KG KZ TJ TM
VU|Vanuatu|Port Vila|OC|2|is|
VA|Vatican City=Vatican=Holy See|Vatican City|EU|0|l|IT
VE|Venezuela|Caracas|SA|0||BR CO GY
VN|Vietnam|Hanoi|AS|0||CN KH LA
YE|Yemen|Sanaa=Sana'a=Aden|AS|1||OM SA
ZM|Zambia|Lusaka|AF|1|lsd|AO BW CD MW MZ NA TZ ZW
ZW|Zimbabwe|Harare|AF|0|lsd|BW MZ ZA ZM`;

const split = (s) => { const [name, ...aliases] = s.split('='); return { name, aliases }; };

export const COUNTRIES = ROWS.trim().split('\n').map((row) => {
  const [code, name, capital, continent, tier, tags, borders] = row.split('|');
  return {
    code, ...split(name), capital: split(capital), continent, tier: Number(tier),
    has: (tag) => tags.includes(tag),
    borders: borders ? borders.split(' ') : [],
  };
});
