// Komponierte Stücke als reine Daten. Ein Takt = 8 Achtel.
// Melodie: Note (z. B. "F#5"), "-" hält, "." Pause. Bass: r/3/5/8 = Akkordton. Schlagzeug: x = Schlag.
const sec = (chords, mel, style) => ({ chords: chords.split(' '), mel, ...style });

// --- Menü: ruhig, verträumt, F-Dur (32 Takte, ca. 91 s) ---
const mA = { bass: 'r---5---', arp: '01231232', kick: 'x.......', snare: '........', hat: '..x...x.' };
const mB = { bass: 'r--r5-8-', arp: '02130213', kick: 'x...x...', snare: '....x...', hat: 'x.x.x.x.' };
const menuA = sec('Fmaj7 Dm7 Bbmaj7 C Fmaj7 Am7 Bbmaj7 C', [
  'A4 - C5 - E5 - - -', 'D5 - C5 - A4 - - -', 'D5 - F5 - A5 - G5 F5', 'E5 - - - G4 - . .',
  'A4 - C5 - E5 - G5 -', 'E5 - C5 - A4 - C5 -', 'D5 - - F5 E5 - D5 -', 'C5 - - - - - . .'], mA);
const menuB = sec('Dm7 Gm7 C7 Fmaj7 Bbmaj7 Gm7 Csus4 C', [
  'F5 - E5 D5 A4 - - -', 'G5 - F5 D5 A#4 - - -', 'E5 - G5 - A#5 - A5 G5', 'A5 - - - E5 - . .',
  'D5 E5 F5 - A5 - F5 -', 'D5 - A#4 - G4 - A#4 -', 'C5 - F5 - G5 - - -', 'E5 - D5 - C5 - . .'], mB);
const menuA2 = sec(menuA.chords.join(' '), [
  'A5 - G5 - E5 - C5 -', 'D5 - - - F5 - A5 -', 'A#5 - A5 - F5 - D5 -', 'E5 - G5 - - - . .',
  'A5 - - G5 E5 - C5 -', 'C5 - E5 - G5 - E5 -', 'F5 - E5 D5 - - A4 -', 'F5 - - - - - . .'], mA);

// --- Tag: fröhlich, leicht geswingt, C-Dur (32 Takte, ca. 71 s) ---
const dA = { bass: 'r.5.r.5.', comp: '..x...x.', kick: 'x...x...', snare: '..x...x.', hat: 'xxxxxxxx' };
const dB = { bass: 'r.r58.53', comp: '.x.x.x.x', kick: 'x..x.x..', snare: '..x...x.', hat: 'x.xxx.xx' };
const dC = { bass: 'r---5---', arp: '01230123', kick: 'x.......', snare: '......x.', hat: '..x...x.' };
const dayA = sec('C Am7 F G C Am7 Dm7 G7', [
  'E5 . G5 . C6 - B5 G5', 'A5 - E5 . C5 . E5 .', 'F5 . A5 . C6 - A5 F5', 'G5 - - - D5 . . .',
  'E5 . G5 . C6 - D6 C6', 'B5 A5 - E5 G5 - . .', 'F5 E5 D5 . A5 . F5 .', 'G5 - F5 - D5 . B4 .'], dA);
const dayB = sec('F G Em7 Am7 F G C C7', [
  'A5 - - G5 F5 . C5 .', 'B5 - - A5 G5 . D5 .', 'G5 . B5 . D6 - B5 .', 'C6 - A5 - E5 - . .',
  'F5 G5 A5 . C6 . A5 .', 'D6 - B5 . G5 . B5 .', 'C6 - - - G5 E5 G5 -', 'A#5 - - - G5 . . .'], dB);
const dayC = sec('Am7 Em7 Fmaj7 C Dm7 Em7 Fmaj7 Gsus4', [
  'C5 - - - E5 - A5 -', 'G5 - - - E5 - D5 -', 'E5 - - - A5 - C6 -', 'G5 - - - - - . .',
  'F5 - - - A5 - D5 -', 'G5 - - - B5 - E5 -', 'A5 - - - E5 - F5 -', 'G5 - - - D5 - . .'], dC);

// --- Abend: entspannt, Lo-Fi, d-Moll (24 Takte + Reprise = 32 Takte, ca. 107 s) ---
const eA = { bass: 'r--.5-r.', comp: 'x..x....', kick: 'x....x..', snare: '....x...', hat: 'x.x.x.x.' };
const eB = { bass: 'r---3-5-', arp: '0.2.1.3.', kick: 'x.......', snare: '....x...', hat: '..x...x.' };
const eveA = sec('Dm7 G7 Cmaj7 Am7 Dm7 G7 Cmaj7 A7', [
  '. . A4 C5 F5 - E5 -', 'D5 - - B4 - - . .', '. . G4 B4 E5 - D5 -', 'C5 - - - - - . .',
  '. . F5 E5 D5 - A4 -', 'B4 - D5 - F5 - E5 D5', 'E5 - - - G4 - - -', 'C#5 - - - E5 - . .'], eA);
const eveB = sec('Bbmaj7 Am7 Gm7 Fmaj7 Bbmaj7 Am7 Gm7 A7', [
  'D5 - - - F5 - A5 -', 'G5 - E5 - C5 - - -', 'A#4 - D5 - F5 - - -', 'E5 - C5 - A4 - . .',
  'F5 - - A5 - - D5 -', 'C5 - E5 - G5 - - -', 'F5 - D5 - A#4 - G4 -', 'A4 - - - C#5 - . .'], eB);
const eveC = sec('Fmaj7 Em7 Dm7 Cmaj7 Bbmaj7 Am7 Gm7 A7', [
  'A5 - - - - - G5 E5', 'G5 - - - - - D5 B4', 'F5 - - - - - E5 C5', 'E5 - - - - - . .',
  'D5 - F5 - A5 - - -', 'C5 - E5 - G5 - - -', 'A#4 - D5 - F5 - - -', 'E5 - - - - - . .'], eB);

export const TRACKS = {
  menu: { bpm: 84, swing: 0, lead: 'bell', form: [menuA, menuB, menuA2, menuB] },
  day: { bpm: 108, swing: 0.16, lead: 'pluck', form: [dayA, dayB, dayC, dayA] },
  evening: { bpm: 72, swing: 0.22, lead: 'keys', form: [eveA, eveB, eveA, eveC] },
};
