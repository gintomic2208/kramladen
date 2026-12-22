# Kramladen

Ein Kartenladen-Simulator in 3D mit dem eigenen Sammelkartenspiel **Kramlinge**: Ware bestellen, Regale einräumen,
kassieren, Booster öffnen, Album füllen und den Laden ausbauen.

![Kramladen: der Laden am ersten Tag](docs/screenshot.jpg)

## Herunterladen und spielen (Windows)

**[⬇ Kramladen.exe herunterladen](https://github.com/gintomic2208/kramladen/releases/latest/download/Kramladen.exe)** (ca. 120 MB), doppelklicken, spielen. Nichts zu installieren.

Die Datei ist nicht signiert. Warnt Windows, auf „Weitere Informationen“ → „Trotzdem ausführen“ klicken. F11 schaltet auf Vollbild.

## Aus dem Quellcode starten
Voraussetzung: [Node.js](https://nodejs.org) ab Version 22 und ein aktueller Browser mit WebGL.

```powershell
npm install
```
```powershell
npm run dev
```
Dann die angezeigte Adresse öffnen (meist http://localhost:5173).

Fertige Version bauen und ansehen:
```powershell
npm run build
```
```powershell
npm run preview
```
Tests:
```powershell
npm test
```

## Spielziel
25 Missionen in 5 Kapiteln führen vom ersten Karton bis zur „Kramladen-Legende“ (Taste M). Danach läuft der Laden weiter.

Dazu: Tagestrends, Suchaufträge der Stammkundschaft, Albumseiten-Belohnungen, God Packs, eigene Turnierteilnahme,
Ladengestaltung und Wochenziele nach dem Finale.

## Steuerung
| Taste | Aktion |
|---|---|
| W A S D / Pfeile | Laufen |
| Rechte Maustaste halten + Maus | Umsehen |
| E / Linksklick | Interagieren, 1 Stück einräumen |
| R / Rechtsklick | Alles einräumen, Möbel verschieben, beim Bauen drehen |
| Shift + E | Alles einräumen |
| Tab oder C | Laden-Computer |
| I | Lager |
| B | Sammelalbum |
| M | Missionen |
| F3 | Bildrate und Grafikkarte anzeigen |
| 1 / 2 / 3 | Spieltempo |
| Esc | Pause, Schließen, Abbrechen |

## Erster Tag
1. Karton am Eingang aufheben und ins Regal räumen.
2. Preis prüfen (der Richtpreis steht daneben).
3. Das Schild an der Tür umdrehen und öffnen.
4. An der Kasse Artikel scannen und kassieren.
5. Am Computer nachbestellen.

## Speichern
Der Spielstand liegt im Browser (localStorage) und wird automatisch gesichert. Ist er beschädigt, lädt das Spiel die
vorherige Fassung. Browserdaten löschen entfernt auch den Spielstand. Entwicklungsserver und `preview` nutzen
verschiedene Adressen und damit getrennte Spielstände.

## Unterlagen
- [Recherche zum Genre](docs/research.md)
- [Spieldesign und Balancing](docs/design.md)
- [Monsterwelt und Karten](docs/monsterwelt.md)
- [Credits und Lizenzen](CREDITS.md)
- [Lizenz (MIT)](LICENSE)

## Windows-Programm (.exe)

`npm run exe` baut `release/Kramladen.exe` (portabel, unsigniert, F11 = Vollbild). Scheitert NSIS an einem zu langen Ordnerpfad, das Projekt in einen kürzeren Ordner kopieren.
