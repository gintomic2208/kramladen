// Kramlinge: Karten-Daten. Reines ES-Modul ohne DOM. Weltbeschreibung: docs/monsterwelt.md

export const GAME = {
  title: 'Kramladen',
  tcgName: 'Kramlinge',
  tagline: 'Alles, was verschwindet, wird irgendwann wach.',
};

export const ELEMENTS = [
  { id: 'glut', name: 'Glut', color: '#e4572e' },
  { id: 'tropf', name: 'Tropf', color: '#2f80d8' },
  { id: 'moos', name: 'Moos', color: '#4f9d3a' },
  { id: 'knister', name: 'Knister', color: '#f2b705' },
  { id: 'staub', name: 'Staub', color: '#9a78a8' },
  { id: 'reif', name: 'Reif', color: '#58bfd0' },
];

export const RARITIES = [
  { id: 'common', name: 'Alltäglich', color: '#8d99a6' },
  { id: 'uncommon', name: 'Ungewöhnlich', color: '#3fa66b' },
  { id: 'rare', name: 'Selten', color: '#3b7dd8' },
  { id: 'epic', name: 'Episch', color: '#9b4fd0' },
  { id: 'legendary', name: 'Legendär', color: '#e8a21a' },
  { id: 'secret', name: 'Geheim', color: '#e8457c' },
];

export const SETS = [
  { id: 'sofa', name: 'Unterm Sofa', level: 1, color: '#2b6f77', color2: '#f08a4b',
    description: 'Die ersten Kramlinge: geboren aus Krümeln, Socken und verlorenem Kleingeld.' },
  { id: 'hof', name: 'Hinterhofnacht', level: 4, color: '#26315f', color2: '#f4d35e',
    description: 'Zwischen Mülltonnen, Wäscheleine und Fahrradleichen wird es nach Mitternacht lebendig.' },
  { id: 'dach', name: 'Omas Dachboden', level: 8, color: '#6b2d3c', color2: '#d9b26f',
    description: 'Vergessene Schätze aus Truhen und Hutschachteln. Die ältesten Kramlinge der Welt.' },
];

// Reihenfolge je Edition: 14 common, 10 uncommon, 6 rare, 3 epic, 2 legendary, 1 secret.
// Name | Element | Angriff | Spruch. Das Aussehen steht je Karten-id in src/art/kram-<edition>.js.
const ROWS = {
  sofa: `
Fusselknäul|staub|Fusselwolke|Besteht zu neun Zehnteln aus Pullover.
Krümelkalle|glut|Zwiebackstoß|Weiß genau, wer gestern im Bett Kekse aß.
Sockenschluck|tropf|Einzelsockenraub|Frisst immer nur die linke.
Knopfklops|moos|Vier-Loch-Blick|Näht sich selbst wieder an.
Pfützling|tropf|Platschpatsch|Entsteht, wo jemand nasse Stiefel abstellt.
Zischel|glut|Heizungsbiss|Schläft zusammengerollt am Heizkörper.
Brösling|moos|Kekspanzer|Trägt seine Vorräte auf dem Rücken.
Funzel|knister|Wackelkontakt|Leuchtet nur, wenn keiner hinsieht.
Mausepelz|staub|Huschangriff|Keine Maus. Darauf besteht er.
Frösteline|reif|Zugluft|Kommt durch die Ritze unterm Fenster.
Büroklemmer|knister|Verhaken|Hängt an allem, was er einmal mochte.
Glimmbert|glut|Zündelfinger|Sucht seit Jahren nach dem letzten Streichholz.
Schimmelchen|moos|Sporenniesen|Gießt sich selbst mit kaltem Tee.
Reifzwerg|reif|Eiswürfelwurf|Ist aus einem Glas gefallen und geblieben.
Löffelhannes|staub|Umrührhieb|Der sechste Löffel aus dem Sechser-Set.
Kabelaal|knister|Stromschlinge|Verknotet sich, sobald du wegschaust.
Tropfnase|tropf|Schnupfenschwall|Hat immer ein bisschen Husten.
Münzmolch|moos|Zinsbiss|Bewacht siebenunddreißig Cent.
Aschenpiepser|glut|Funkenpicken|Niest Glut, entschuldigt sich sofort.
Murmelmuffel|reif|Glaskugelrollen|Liegt genau dort, wo man barfuß hintritt.
Wollmausbär|staub|Knäuelramme|Drei Jahre nicht gesaugt, und da steht er.
Batterix|knister|Restladung|Fast leer, aber sehr motiviert.
Teebeutelgeist|moos|Kamillenschwaden|Zieht seit Dienstag.
Zahnpastuss|tropf|Minzstrahl|Kommt von vorne und hinten gleichzeitig raus.
Schlüsselschlingel|knister|Aussperren|Hat deinen Schlüssel. Seit heute Morgen.
Glutglatze|glut|Wachsregen|Hält die Kerze gerade, meistens.
Fröstlfink|reif|Kälteschnabel|Singt nur bei offenem Kühlschrank.
Staubsaurus|staub|Niesorkan|Die Urform unter allen Sofas.
Moosmops|moos|Grasnarbenwalze|Schnarcht im Blumenkasten.
Strudelina|tropf|Abflusssog|Zieht den Stöpsel aus reiner Neugier.
Sofaschreck|staub|Ritzengriff|Greift nach allem, was zwischen die Polster rutscht.
Toasterix|glut|Knusperexplosion|Stellt sich selbst immer auf Stufe sechs.
Brausebold|tropf|Sprudelbeben|Niemals schütteln.
Kissenkönig|staub|Federsturm|Herrscht über alle Ritzen und ein Kuschelkissen.
Sicherungsdrache|knister|Kurzschluss|Wenn er gähnt, ist der ganze Block dunkel.
Fernbedienor|knister|Alle Kanäle|Seit 1998 vermisst. Niemand hat unter ihm nachgesehen.`,
  hof: `
Tonnentapsi|moos|Deckelklappern|Sortiert Müll nach Geschmack.
Laternenlurch|knister|Flackerzunge|Wartet unter der kaputten Laterne.
Pfandfred|tropf|Flaschendrehen|Acht Cent sind acht Cent.
Klammeraffchen|glut|Leinenschwung|Zwickt Wäsche und Waden.
Ascheimerich|staub|Deckelschild|Riecht streng, meint es gut.
Gullygucker|tropf|Kanalblick|Sieht alles von unten.
Kronkorko|knister|Zischdeckel|Sammelt sich nach jedem Hoffest.
Ritzenkraut|moos|Pflasterbruch|Wächst durch jeden Beton.
Mondmotte|staub|Lampentaumel|Verwechselt jede Klingel mit dem Mond.
Grillgnom|glut|Kohlenkick|Bleibt, bis der Rost kalt ist.
Nieselnick|tropf|Dauerregen|Trägt den Schirm falsch herum.
Frostfahrrad|reif|Klingelfrost|Lebt in einem Sattel, den keiner abholt.
Spatzenspecht|moos|Brötchenklau|Kennt jede Bäckerei im Viertel.
Zündschnecke|glut|Kriechfunke|Braucht für den Hof eine ganze Nacht.
Reklamerich|knister|Neonblenden|Eins seiner Buchstaben ist ausgefallen.
Regenrinnling|tropf|Fallrohrrutsche|Gurgelt nach Mitternacht.
Dosendieter|reif|Blechschlag|War mal eine Ravioli-Dose.
Katzenklappe|staub|Schattensprung|Geht rein, raus, rein, raus.
Kellerassel-Kurt|moos|Einrollen|Hat den Kellerschlüssel. Irgendwo.
Funkenfuchtel|glut|Wunderkerzenwirbel|Feiert noch immer Silvester.
Eiszapferl|reif|Tauschlag|Tropft dir genau in den Kragen.
Antennenuhu|knister|Empfangsstörung|Dreht den Kopf, bis das Bild kommt.
Schuhschnabel Horst|staub|Stiefeltritt|Ein Schuh hängt an der Leitung. Er wohnt darin.
Hydrantel|tropf|Hochdruck|Öffnet sich nur an heißen Tagen.
Brandmaurer|glut|Ziegelwurf|Baut jede Nacht eine Reihe weiter.
Efeutatze|moos|Rankengriff|Klettert drei Stockwerke für ein Stück Wurst.
Raureifreiher|reif|Frostschwinge|Steht auf einem Bein, weil das andere friert.
Laubbläserich|moos|Herbstorkan|Kommt sonntags um sieben.
Schattenmieter|staub|Nachtruhe|Zahlt keine Miete, beschwert sich aber.
Trafotrampel|knister|Überspannung|Brummt in dem grauen Kasten an der Ecke.
Gullyhydra|tropf|Rückstau|Steigt auf, wenn es drei Tage schüttet.
Glutkutter|glut|Schornsteinfauch|Schläft im kältesten Kamin der Straße.
Winterdienstus|reif|Salzlawine|Räumt nie vor der eigenen Tür.
Hausmeisterich|staub|Hausordnung|Hängt Zettel auf. Mit drei Ausrufezeichen.
Kiezkaiser|moos|Revierbrüllen|Der älteste Kater, der nie einer war.
Blackoutbringer|knister|Stadtfinsternis|In seiner Nacht sah man zum ersten Mal wieder Sterne.`,
  dach: `
Mottenminna|staub|Lochfraß|Liebt Kaschmir, duldet Wolle.
Fingerhütchen|moos|Nadelabwehr|Zu klein für jeden Finger.
Gebissgustl|tropf|Klappern|Lag zu lange im Wasserglas.
Talgtorsten|glut|Heißes Wachs|Brennt an beiden Enden.
Brillenbruno|knister|Lesestrahl|Sucht die Brille, die er trägt.
Mottenkugel|reif|Duftschock|Hält alle auf Abstand.
Spinnwebsi|staub|Klebenetz|Webt Gardinen für die Dachluke.
Dielenwurm|moos|Knarzen|Jedes Knarren ist ein Gruß.
Tintenfips|tropf|Klecks|Schreibt nachts fremde Tagebücher weiter.
Stopfpilz|glut|Stopfstoß|Wächst im Nähkörbchen.
Wackeldackelin|staub|Nicken|Ist mit allem einverstanden.
Schneekugler|reif|Gestöber|Schüttle ihn, und er vergisst alles.
Plattenpaul|knister|Nadelsprung|Wiederholt sich, wiederholt sich.
Kuckuckskralle|moos|Zur vollen Stunde|Kommt immer drei Minuten zu spät raus.
Einweckelse|tropf|Gummiring|Haltbar bis 1974.
Bügelbrummer|glut|Dampfstoß|Keine Falte entkommt.
Zinnsoldatchen|reif|Strammstehen|Hat nur ein Bein und übt trotzdem Marschieren.
Fotofrieda|staub|Blitzlicht|Weiß, wie alle früher aussahen.
Nussknurrer|moos|Knackbiss|Einmal im Jahr wird er gebraucht.
Röhrenrudi|knister|Testbild|Rauscht leise bis Sendeschluss.
Puppenwagner|tropf|Überrollen|Fährt von allein, wenn der Boden schief ist.
Lockenwickla|glut|Heißwickel|Die Frisur hält.
Frostsparbuch|reif|Zinseszins|Angelegt 1962, nie abgehoben.
Hutschachtler|staub|Überraschung|Unter dem Hut ist noch ein Hut.
Nähmaschinella|knister|Zickzackstich|Rattert, obwohl der Strom abgestellt ist.
Ofenrohrotto|glut|Rußfahne|Kennt jedes Schlupfloch zwischen den Stockwerken.
Truhentrude|moos|Zuschnappen|Verrät nichts, ehe du fragst.
Kristalllüsterl|reif|Prismenregen|Klirrt, wenn jemand die Unwahrheit sagt.
Standuhrbert|staub|Zeitschlag|Wenn er stehen bleibt, gähnt das ganze Haus.
Goldrandtasse|tropf|Sonntagsgeschirr|Darf nie benutzt werden und ist darüber beleidigt.
Feuerzeugfürst|glut|Familienfunke|Erbstück mit sehr kurzer Zündschnur.
Grammophönix|knister|Ewige Schallplatte|Verbrennt und spielt die B-Seite.
Eisblumengräfin|reif|Fensterfrost|Malt Gärten auf die Dachluke.
Erbstückdrache|staub|Nachlass|Liegt auf allem, worüber sich die Familie streitet.
Urmoos der Alte|moos|Jahresringe|Älter als das Haus. Das Haus weiß es.
Die Verlorene Socke|tropf|Wiederkehr|Sie ist zurück. Und sie erinnert sich an alles.`,
};

const DIST = ['common', 14, 'uncommon', 10, 'rare', 6, 'epic', 3, 'legendary', 2, 'secret', 1];
const RARITY_BY_NUM = [];
for (let i = 0; i < DIST.length; i += 2) RARITY_BY_NUM.push(...Array(DIST[i + 1]).fill(DIST[i]));

const HP = { common: 40, uncommon: 60, rare: 80, epic: 120, legendary: 170, secret: 220 };
const DMG = { common: 10, uncommon: 30, rare: 50, epic: 80, legendary: 120, secret: 180 };
// Grundwert in Euro je Edition (Sofa, Hof, Dachboden); Streuung ±20 %.
const VALUE = {
  common: [0.08, 0.14, 0.23], uncommon: [0.35, 0.6, 0.82], rare: [1.5, 2.4, 3.3],
  epic: [6.5, 9, 11.6], legendary: [28, 36, 45], secret: [115, 130, 132],
};

export const CARDS = SETS.flatMap((set, si) => ROWS[set.id].trim().split('\n').map((row, i) => {
  const [name, element, attack, flavor] = row.split('|');
  const num = i + 1;
  const rarity = RARITY_BY_NUM[i];
  const seed = (si + 1) * 1009 + num * 7919;
  const step = (seed * 31) % 5; // 0..4
  return {
    id: `${set.id}-${String(num).padStart(2, '0')}`,
    set: set.id, num, name, element, rarity,
    hp: HP[rarity] + si * 10 + step * 5,
    attack: { name: attack, damage: DMG[rarity] + si * 10 + ((seed * 17) % 4) * 5 },
    flavor,
    baseValue: Math.round(VALUE[rarity][si] * (0.8 + step * 0.1) * 100) / 100,
    art: { seed },
  };
}));

export const cardById = new Map(CARDS.map(c => [c.id, c]));
