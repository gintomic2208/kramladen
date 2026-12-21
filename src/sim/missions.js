// Kampagne: eine Mission nach der anderen, vom ersten Karton bis zur Ladenlegende.
// value(s) liefert den Fortschritt, target das Ziel. Belohnung: Geld und XP.
const shelved = (s) => s.furniture.reduce((a, f) => a + (f.count || 0), 0);
const own = (s, type) => s.furniture.filter((f) => f.type === type).length;
const T = (key) => (s) => s.totals[key] || 0;

export const CHAPTERS = ['Die erste Kiste', 'Ein richtiger Laden', 'Treffpunkt der Sammler', 'Stadtgespräch', 'Kramladen-Legende'];

const m = (chapter, title, text, target, value, money, xp) => ({ chapter, title, text, target, value, money, xp });

export const MISSIONS = [
  m(0, 'Ware ins Regal', 'Heb den Karton am Eingang auf und räum 6 Booster ein.', 6, (s) => Math.max(shelved(s), s.totals.served ? 6 : 0), 10, 20),
  m(0, 'Die erste Kundschaft', 'Öffne den Laden am Türschild und bediene 3 Leute an der Kasse.', 3, T('served'), 20, 30),
  m(0, 'Selbst neugierig', 'Öffne einen Booster aus dem Lager (Taste I).', 1, T('packsOpened'), 15, 20),
  m(0, 'Nachschub', 'Bestell neue Ware am Computer (Tab).', 1, T('ordered'), 20, 20),
  m(0, 'Guter Umsatz', 'Nimm insgesamt 150 € ein.', 150, T('revenue'), 30, 40),
  m(1, 'Die Vitrine', 'Kauf eine Kartenvitrine (Computer → Möbel).', 1, (s) => own(s, 'case'), 30, 40),
  m(1, 'Schaustück', 'Leg eine Karte in die Vitrine.', 1, (s) => Math.max(T('cased')(s), s.furniture.reduce((a, f) => a + (f.cards?.length || 0), 0)), 20, 30),
  m(1, 'Tauschfieber', 'Nimm ein Tauschangebot an (Kundschaft mit Tausch-Symbol ansprechen).', 1, T('trades'), 25, 40),
  m(1, 'Platz zum Spielen', 'Kauf einen Spieltisch.', 1, (s) => own(s, 'table'), 40, 40),
  m(1, 'Dein erstes Duell', 'Fordere jemanden am Spieltisch zum Kartenduell heraus und gewinne.', 1, T('duelsWon'), 40, 60),
  m(2, 'Sammlerstolz', 'Entdecke 40 verschiedene Kramlinge.', 40, (s) => s.seen.length, 50, 80),
  m(2, 'Mehr Fläche', 'Erweitere den Laden.', 1, (s) => s.expansion, 80, 80),
  m(2, 'Die Lagerhalle', 'Kauf eine eigene Lagerhalle (Computer → Erweitern).', 1, (s) => s.warehouse, 80, 80),
  m(2, 'Hilfe gesucht', 'Stell jemanden ein.', 1, (s) => s.staff.length, 80, 80),
  m(2, 'Experte fragen', 'Schick eine Karte zur Bewertung.', 1, T('graded'), 30, 60),
  m(3, 'Turnierabend', 'Veranstalte ein Turnier.', 1, T('tournaments'), 100, 120),
  m(3, 'Frische Luft', 'Stell einen Duftautomaten auf.', 1, (s) => own(s, 'freshener'), 60, 80),
  m(3, 'Fließbandöffnen', 'Lass den Öffnungsautomaten 20 Booster öffnen.', 20, T('autoPacks'), 100, 150),
  m(3, 'Beliebt', 'Erreiche 80 Ruf.', 80, (s) => Math.floor(s.reputation), 120, 150),
  m(3, 'Seltenes Funkeln', 'Entdecke 5 Sonderdrucke (Holo, Gold oder RGB).', 5, (s) => s.seenVariants.length, 120, 150),
  m(4, 'Duellmeister', 'Gewinne 10 Duelle.', 10, T('duelsWon'), 200, 250),
  m(4, 'Volles Haus', 'Baue den Laden auf die größte Stufe aus.', 3, (s) => s.expansion, 300, 300),
  m(4, 'Großhändler', 'Nimm insgesamt 15.000 € ein.', 15000, T('revenue'), 400, 300),
  m(4, 'Fast komplett', 'Entdecke 90 Kramlinge.', 90, (s) => s.seen.length, 400, 400),
  m(4, 'Kramladen-Legende', 'Erreiche Level 15.', 15, (s) => s.level, 1000, 0),
];
