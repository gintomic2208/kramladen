# Spieldesign

Grundlage: `research.md` (Genre-Analyse). Monsterwelt, Elemente und Kartenlisten: `monsterwelt.md`.

## Technik (Entscheidung)
Leeres Projekt, daher frei gewählt: **three.js + Vite, reines JavaScript**. Läuft in jedem Browser ohne Engine-Installation,
First-Person-3D wie im Genre, Grafik und Klang lassen sich vollständig im Code erzeugen (keine Lizenzfragen),
Spiellogik ohne DOM mit `node --test` prüfbar.

## Aufbau
`src/sim` Logik (Zustand = JSON) · `src/data` Karten · `src/art` Kartengrafik · `src/world` 3D · `src/ui` Oberfläche ·
`src/audio` Klang (3D-Modelle aus spi3der unter `src/world/models`) · `src/main.js` Verdrahtung.

## Kernschleife
Bestellen → Karton tragen → Regal einräumen → Preis setzen → Laden öffnen → kassieren → Gewinn in Ware, Karten,
Möbel, Lizenzen und Erweiterung stecken → Level steigt → Neues wird frei.
Zweite Schleife: Booster selbst öffnen → Album füllen → Doppelte in die Vitrine, an den Händler oder zur Bewertung.

## Meilensteine
1. Logik + Tests (Kernschleife headless spielbar)
2. 3D-Laden und Oberfläche für die Kernschleife
3. Booster, Album, Vitrine, Personal, Tische, Turniere, Erweiterung
4. Tutorial, Einstellungen, Audio, Speichern
5. Durchspielen, Fehler beheben, Dokumentation

## Wirtschaft (Zahlen in `src/sim/constants.js`)
- Start: 250 €, zwei Regale, ein Karton Booster.
- Einkauf liegt bei ca. 60 % des Richtpreises. Kunden kaufen bis zum Richtpreis fast immer (95 %), danach fällt die
  Chance linear und ist bei rund +60 % null.
- Richt- und Kartenpreise schwanken täglich (Waren ±2,5 %, Karten ±7 %, Rückkehr zum Mittel, Grenzen 0,65–1,5).
- Fixkosten je Tag: Miete (8/18/32/55 €), Löhne (Kasse 35, Einräumen 28), Strom (1 € je Möbel).
- Kein Softlock: ohne Geld, Ware und Karten gibt es beim Tageswechsel eine Starthilfe.

## Booster
Sonderdrucke je Karte: Holo 5 % (Wert ×3), Gold 1 % (×8), RGB-Prisma 0,2 % (×25).

6 Karten: 3× gewöhnlich, 1× gewöhnlich/ungewöhnlich (75/25), 1× ungewöhnlich, 1× selten 90 % / episch 8 % /
legendär 1,8 % / geheim 0,2 %. Kartenwerte sind je Edition so skaliert, dass ein
Booster im Mittel 80 % seines Richtpreises wert ist: Öffnen lohnt sich als Glücksspiel und fürs Album, ist aber kein
Geldautomat (Händler zahlt 40 %).

## Kunden
- **Stöberer:** kaufen Ware aus Regalen. **Sammler:** bevorzugen die Vitrine, dreifaches Kartenbudget.
  **Spieler:** setzen sich an freie Tische (3 € je Partie) und kaufen danach ein.
- Jeder hat Budget und Geduld und sagt, was ihn stört (leeres Regal, zu teuer, Schlange).
- Manche riechen streng: mit dem Duftspray (Klick auf den Kunden) beheben, sonst leidet der Ruf.
- Ruf und Dekoration bestimmen, wie oft Kunden kommen.

## Kasse
Artikel einzeln scannen, dann bar (Wechselgeld zusammenzählen) oder Karte (Betrag eintippen).

## Tag
09:00–19:00, 1,5 Spielminuten je Sekunde (ca. 7 Minuten je Tag, Tempo 1–3×). Vor dem Öffnen steht die Zeit.
Nach Ladenschluss werden die Kunden in der Schlange noch bedient, dann folgt die Bilanz.

## Progression
Level 1 Grundware · 2 Vitrine, Deckbox · 3 Spieltisch, Display, Bewertung · 4 zweite Edition, Einräumhilfe,
Erweiterung 1 · 5 Kassenkraft, Turniere, Sammelordner · 6 Spielautomat · 7 Plüsch, Spielmatte, Erweiterung 2 ·
8 dritte Edition · 9 Statue · 10 Erweiterung 3 · bis Level 20.

## Automat und Personal
Öffnungsautomat ab Level 6 (450 €, 24 Booster, alle 10 Spielminuten einer). Personal: Einräumhilfe (ab 4),
Kassenkraft (ab 5), Vitrinenpflege (ab 8, legt Doppelte in die Vitrine).

## Missionen
25 Missionen in 5 Kapiteln (`src/sim/missions.js`) führen vom ersten Karton bis zur „Kramladen-Legende“; jede gibt Geld und XP.

## Duelle, Tausch, Lager, Duft
Duell ab Level 3 gegen sitzende Gäste: 3 gegen 3, Angreifen oder Verteidigen, Elementvorteil ×1,5.
Sammler bieten Tausch an (eigenes Doppel gegen Karte ähnlichen Werts). Lagerhalle: 150 → 400 → 900 Plätze.
Duftautomat (ab 5) erfrischt müffelnde Gäste selbsttätig; 20 Füllungen je Kartusche.

## Langzeitspaß
Täglicher Element-Trend (+60 % Kartenwert). Bis zu 2 Suchaufträge (2,5× Wert + 10 €, 3 Tage). Albumseiten bei 12/24/36
Karten je Edition (Geld + Anziehung). God Pack 1:400 (nur Sonderdrucke). Turnier selbst spielen: 3 Runden, Pokal.
Gestaltung: Name, Wandfarbe, Poster. Nach dem Finale Wochenziele.

## Bewertung (KGA)
Ab Level 3, 8 € je Karte, über Nacht. Note 1 (zerkratzt) bis 10 (makellos), Wertfaktor 0,2 bis 6. Sichtbarer Zustand und Schutzhülle mit Etikett.

## Turniere
4 Booster als Preise aus dem Lager, ab 16:00 Uhr, 8 € Startgeld, Teilnehmerzahl nach Ruf und Tischen, Ruf +6.

## Bewusst vereinfacht
Ein Regal trägt eine Warensorte; Kartons am Eingang statt Lieferwagen; Turnier als Ereignis ohne gespielte Partien;
Möbel rasten auf 1-m-Feldern ein.

## Stil
Warmer, abendlicher Spielwarenladen: Low-Poly, Holz und gedeckte Farben mit kräftigen Kartenakzenten.
Eigene Monster, eigenes Kartenlayout, eigene Musik.

## Abgleich mit der Recherche
Übernommen (Genre-Gefühl): Bestellen mit Lizenzen, Regale, schwankende Marktpreise, Kasse mit Wechselgeld oder
Kartenterminal, Booster/Displays, Album, Vitrine, Kartenbewertung, Personal, Spieltische, Turniere, Erweiterungen,
Rechnungen, Geruchsproblem.
Dazu kamen Kartenduelle, Kartentausch, Lagerhalle, Duft- und Öffnungsautomat, Sonderdrucke und Missionen.
Nicht umgesetzt: mehrstufige Bewertungsdienste (hier eine Stufe über Nacht), Umfang des Originals
(deutlich mehr Artikel, Möbel und Karten).
