# Kramladen – die Welt der Kramlinge

**Spiel:** Kramladen · **Sammelkartenspiel:** Kramlinge · *„Alles, was verschwindet, wird irgendwann wach.“*

## Die Welt
In einer Stadt voller Altbauten bleibt nichts für immer verloren. Was lange genug unbeachtet liegt (eine Socke,
ein Knopf, ein Kronkorken), sammelt Staub, Wärme oder Frost an und wacht als **Kramling** auf. Kramlinge sind
frech, eigen und hängen an ihrem Ding. Der Laden der Spielfigur ist der Ort, an dem man ihre Karten tauscht.

## Elemente
| Element | Herkunft | Schauplatz auf der Karte |
|---|---|---|
| Glut | Heizungen, Öfen, Kerzen | Heizungskeller |
| Tropf | Abflüsse, Pfützen | Badezimmerfliesen |
| Moos | Blumenkästen, Ritzen | Blätter und Gänseblümchen |
| Knister | Steckdosen, Kabel | Kabeldschungel |
| Staub | Sofaritzen, Ecken | Lichtstrahl voller Flusen |
| Reif | Gefrierfach, Zugluft | Eiszapfen |

## Editionen (je 36 Karten)
1. **Unterm Sofa** (ab Level 1): Krümel, Socken, Kleingeld. Geheim: Fernbedienor.
2. **Hinterhofnacht** (ab Level 4): Mülltonnen, Wäscheleine, Trafokasten. Geheim: Blackoutbringer.
3. **Omas Dachboden** (ab Level 8): Truhen, Hutschachteln, Erbstücke. Geheim: Die Verlorene Socke.

Nummern: 1–14 Alltäglich, 15–24 Ungewöhnlich, 25–30 Selten, 31–33 Episch, 34–35 Legendär, 36 Geheim.

## Preise und angenommene Boosterverteilung
`baseValue` ist auf diese Verteilung abgestimmt (5 Karten): 3× common, 1× uncommon, 1× Seltenheitsplatz mit
rare 88,7 % · epic 9 % · legendary 2 % · secret 0,3 %. Erwartungswert ohne Foil: ca. 3,50 € / 5,10 € / 6,80 €
bei Boosterpreisen von 4 / 6 / 9 €. Foil-Aufschläge erhöhen ihn; dann die Chancen entsprechend ansetzen.

## Grafik (`src/art/`)
- `ink.js`: Zeichenwerkzeug. Formen sind Punktlisten; `P` malt sie mit Kontur, Licht von links oben, Schatten und
  Oberfläche (Fell, Strick, Holz, Metall, Eis …). Dazu Augen, Münder, Arme, Flügel, Kronen.
- `kram-sofa.js`, `kram-hof.js`, `kram-dach.js`: eine eigene Zeichnung je Karte unter ihrer Karten-id. Eine neue Karte
  braucht dort einen Eintrag. `card.art.seed` steuert nur Farbton und Streuung.
- `scene.js`: Schauplatz = Bühne der Edition + Beiwerk des Elements, mit unscharfer Ferne.
- `cardArt.js`: Kartenlayout als Schublade aus dem Kramladen (Schildhalter mit Namen, Angriff als Preiszeile, Ausdauer
  als Knopf). Rahmen: gestrichenes Holz, Lack mit Naht, Emaille, Damast mit Gold, getriebenes Gold, randlos (Geheim).
  Ab „Selten“ steigt das Monster aus dem Rahmen. Außerdem Foil, Booster, Kartenrücken.
- `drawMonster(ctx, card, x, y, size)`: `x, y` ist die **linke obere Ecke** eines Quadrats der Kantenlänge `size`.
