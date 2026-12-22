# Modul-Verträge (verbindlich)

Spiel: First-Person-Kartenladen-Simulation (3D, three.js, Vite, reines ES-Modul-JavaScript, kein Framework, keine
externen Laufzeit-Assets). Alle Texte im Spiel: **Deutsch**. Alles eigenständig: nichts von Pokémon oder
TCG Card Simulator (keine Namen, Figuren, Kartenlayouts, Texte, Assets). Keine Dateien aus dem Netz laden;
Grafik = Canvas/three.js-Code, Audio = WebAudio-Code.

Jede Datei hat genau einen Besitzer. Fremde Dateien nicht ändern; Wünsche im Abschlussbericht melden.

| Pfad | Besitzer |
|---|---|
| `docs/research.md` | Recherche |
| `src/data/cards.js`, `src/art/*`, `docs/monsterwelt.md` | Karten/Art |
| `src/audio/*` | Audio |
| `src/sim/*`, `tests/*`, `src/main.js`, `index.html`, `docs/design.md`, `README.md`, `CREDITS.md` | Haupt-Session |
| `src/world/*` | 3D-Welt (später) |
| `src/ui/*` | UI (später) |

## `src/data/cards.js` (reine Daten, muss in Node ohne DOM importierbar sein)

```js
export const GAME = { title, tcgName, tagline };            // Spielname und Name des Sammelkartenspiels
export const ELEMENTS = [{ id, name, color }];              // 5-7 eigene Elemente
export const RARITIES = [{ id, name, color }];              // genau diese ids, in dieser Reihenfolge:
  // 'common','uncommon','rare','epic','legendary','secret'
export const SETS = [{ id, name, level, color, color2, description }]; // 3 Editionen; level = 1, 4, 8
export const CARDS = [{ id, set, num, name, element, rarity, hp, attack: {name, damage}, flavor, baseValue, art }];
export const cardById = new Map(CARDS.map(c => [c.id, c]));
```
- Je Edition 36 Karten: 14 common, 10 uncommon, 6 rare, 3 epic, 2 legendary, 1 secret.
- `id` eindeutig (String). `num` 1..36 je Set. `baseValue` in Euro (Zahl > 0); Richtwerte:
  common 0.05–0.30, uncommon 0.25–1.00, rare 1.20–4.00, epic 5–14, legendary 22–55, secret 90–160.
  Höhere Editionen am oberen Rand. Mittlerer Boosterwert soll ungefähr 60-90 % des Booster-Verkaufspreises
  (Set 1: ca. 4 €, Set 2: 6 €, Set 3: 9 €) betragen.
- `art`: beliebiges Parameterobjekt, das cardArt.js braucht (Körperform, Farben, Seed …).

## `src/art/cardArt.js` (Browser; Kreaturen werden mit three.js offscreen gerendert)

```js
export function drawCard(card, { foil = false, variant = null, grade = 0, width = 250 } = {}) -> HTMLCanvasElement  // Seitenverhältnis 5:7
export function cardURL(card, opts) -> string   // data-URL, gecacht
export function cardBackURL() -> string
export function packURL(setId) -> string        // Booster-Verpackung (ca. 200x300)
export function drawMonster(ctx, card, x, y, size)  // nur das Monster, für Poster/Figuren/Menü
export function drawPackArt(setId, width) -> HTMLCanvasElement
```

## `src/audio/audio.js` (WebAudio, alles synthetisiert)

```js
export const audio = {
  init(),                          // nach erster Nutzergeste; mehrfach aufrufbar; vorher sind alle Aufrufe no-ops
  setVolumes({ master, music, sfx }),  // je 0..1
  playMusic(id),                   // 'menu' | 'day' | 'evening'; Überblendung; gleicher Track = no-op
  stopMusic(),
  sfx(name),                       // 'click','hover','cash','coins','pack_rip','card_flip','rare','legendary',
                                   // 'place','order','door','levelup','error','dayend','footstep','scan'
};
```
Importierbar in Node ohne Fehler (AudioContext erst in init()).

## Verdrahtung (src/main.js, Haupt-Session)

```js
const world = createWorld(canvas, { onTarget, onInteract });   // src/world/world.js
const ui = createUI(rootDiv, { world, audio, actions });        // src/ui/ui.js
world.setGame(game); ui.setGame(game);     // game = createGame(...) aus src/sim/game.js; bei neuem Spiel erneut
// pro Frame: if (!ui.paused()) game.tick(dt);  world.update(dt, ui.paused());  ui.update(dt);
actions = { newGame(), continueGame(), saveNow() -> bool, quitToMenu(), saveStatus() -> 'ok'|'none'|'restored'|'corrupt',
            getSettings() -> obj, setSettings(patch) }   // setSettings speichert und ruft audio.setVolumes + world.setSettings
settings = { master:0.8, music:0.6, sfx:0.8, sensitivity:1, fov:75, quality:'hoch'|'niedrig', speed:1|2|3 }
```
UI und Welt abonnieren Sim-Ereignisse mit `game.on(fn)`: door, delivery, levelup{level,unlocks}, sale{total},
packOpened{cards}, tournament{players,fees}, opened, dayEnd{summary}, dayStart{graded,relief}.

### src/world/world.js (Besitzer 3D-Welt)
```js
createWorld(canvas, { onTarget(target|null), onInteract(target, button /* 'primary'(E oder Linksklick) | 'secondary'(R oder Rechtsklick) */) })
  -> { setGame(game), update(dt, paused), setControls(bool),       // false = UI offen: kein Laufen/Umsehen
       lockPointer(), unlockPointer(), setSettings(s),
       startBuild(typeOrNull, moveId) , cancelBuild(), building() -> bool, // Platzieren: Vorschau grün/rot, R dreht, Klick setzt
                                                             // (game.placeFurniture / game.moveFurniture), Esc bricht ab
       menuMode(bool),                                       // Kamerafahrt durch den Laden fürs Hauptmenü
       debug: { teleport(x,z,yaw,pitch), target() } }
target = { type: 'shelf'|'case'|'table'|'decor'|'counter'|'box'|'storage'|'sign'|'computer'|'customer', id }
```
Die Welt ändert den Spielzustand nur beim Möbel-Platzieren; alles andere macht die UI über onInteract.
`game.state` wird jeden Frame gelesen (Möbel, Regalinhalt, Vitrine, Kartons, Kunden, holding, phase, minute, expansion).
Raster: 1 Feld = 1 Einheit, Feld (x,z) hat Mittelpunkt (x, z); z=0 ist die Vorderwand mit Tür bei DOOR, der Laden
wächst nach +x/+z (EXPANSIONS). Kasse: COUNTER-Felder, Spieler steht bei CASHIER_SPOT, siehe src/sim/constants.js.

### src/ui/ui.js (Besitzer UI, CSS in src/ui/ui.css)
```js
createUI(root, { world, audio, actions }) -> { setGame(game), update(dt), paused(), showMenu(), onTarget(t), onInteract(t, button),
                                               toast(text) }
```
