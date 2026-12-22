// Die beiden Minispiele: Booster öffnen und Kasse.
import { h, eur, parseAmount } from './dom.js';
import { SETS, RARITIES, cardById } from '../data/cards.js';
import { VARIANTS } from '../sim/constants.js';
import { productById, productName, parseKey } from '../sim/game.js';
import { cardURL, cardBackURL, packURL } from '../art/cardArt.js';

const rank = (card) => RARITIES.findIndex((r) => r.id === card.rarity);
const NOTES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];
const cents = (n) => Math.round(n * 100);

// Funken aus der Mitte eines Elements
function burst(host, at, color, count) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = at.getBoundingClientRect(), o = host.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 180;
    const p = h('i.spark', { style: `left:${r.left - o.left + r.width / 2}px;top:${r.top - o.top + r.height / 2}px;background:${color};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;animation-delay:${Math.random() * 0.12}s` });
    p.addEventListener('animationend', () => p.remove());
    host.append(p);
  }
}

export function createPlay(ui) {
  const { push, sfx } = ui;
  const g = () => ui.game;

  // ---------- Booster ----------
  function pack(productId) {
    const set = SETS[productById.get(productId).set];
    const stock = () => (g().state.storage[productId] || 0) + (g().state.holding?.product === productId ? g().state.holding.qty : 0);
    let phase = 'sealed'; // sealed | ripping | cards
    let flips = []; // Aufdeck-Funktionen
    let alive = true;
    const later = (fn, ms) => setTimeout(() => { if (alive) fn(); }, ms);
    let root, footer, stage;

    function sealed() {
      phase = 'sealed';
      flips = [];
      const url = packURL(set.id);
      const packEl = h('button.pack', { onclick: rip, 'aria-label': 'Booster aufreißen', 'data-k': 'pack' },
        h('img.pack-top', { src: url, alt: '' }), h('img.pack-body', { src: url, alt: '' }));
      stage.replaceChildren(packEl);
      footer.replaceChildren(h('p', 'Klick auf die Packung, um sie aufzureißen (Leertaste).'), h('button', { onclick: () => ui.top().close() }, 'Zurück'));
      packEl.focus();
    }
    function rip() {
      if (phase !== 'sealed') return;
      const result = g().openPack(productId);
      if (!ui.act(result)) return;
      phase = 'ripping';
      sfx('pack_rip');
      const packEl = stage.querySelector('.pack');
      packEl.classList.add('rip');
      burst(root, packEl, set.color2, 30);
      footer.replaceChildren();
      later(() => deal(result.cards), 750);
    }
    function deal(cards) {
      phase = 'cards';
      let open = 0;
      if (cards.some((c) => c.god)) { ui.toast('God Pack! Jede Karte ist ein Sonderdruck.', 'good'); sfx('levelup'); }
      const all = h('button.primary', { onclick: () => flips.forEach((f, i) => later(f, i * 220)) }, 'Alle aufdecken');
      const sum = h('p', 'Klick die Karten an, um sie umzudrehen.');
      stage.replaceChildren(h('div.reveal', cards.map((c, i) => {
        const r = RARITIES[rank(c.card)];
        const el = h('button.flip', { class: `r-${c.card.rarity}${c.foil ? ' foil' : ''}${c.variant ? ` v-${c.variant}` : ''}`, style: `--rar:${r.color};animation-delay:${i * 0.09}s`, 'aria-label': `Karte ${i + 1} aufdecken` },
          h('div.inner',
            h('img.back', { src: cardBackURL(), alt: '' }),
            h('div.front', h('img', { src: cardURL(c.card, { variant: c.variant, width: 250 }), alt: c.card.name }), c.foil && h('div.shimmer'))),
          h('div.label', c.isNew && h('b.new', 'NEU'), h('span', `${r.name}${c.variant ? ` · ${VARIANTS[c.variant].name}` : ''}`), h('span', eur(c.value))));
        const flip = () => {
          if (el.classList.contains('open')) return;
          el.classList.add('open');
          el.setAttribute('aria-label', `${c.card.name}, ${r.name}`);
          sfx('card_flip');
          const k = rank(c.card);
          if (k >= 2 || c.foil) later(() => {
            sfx(k >= 4 ? 'legendary' : 'rare');
            burst(root, el, c.foil && k < 2 ? '#bff' : r.color, k >= 4 ? 70 : k === 3 ? 36 : 18);
            if (k >= 4) {
              root.classList.remove('quake');
              void root.offsetWidth;
              root.style.setProperty('--flash', r.color);
              root.classList.add('quake');
            }
          }, 180);
          if (++open === cards.length) finish(cards, sum);
        };
        el.addEventListener('click', flip);
        // Foil-Schimmer folgt der Maus
        el.addEventListener('pointermove', (e) => {
          const b = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${((e.clientX - b.left) / b.width) * 100}%`);
          el.style.setProperty('--my', `${((e.clientY - b.top) / b.height) * 100}%`);
        });
        flips[i] = flip;
        return el;
      })));
      footer.replaceChildren(sum, h('div.row', all));
      all.focus();
    }
    function finish(cards, sum) {
      const fresh = cards.filter((c) => c.isNew).length;
      sum.textContent = `Wert: ${eur(cards.reduce((a, c) => a + c.value, 0))} · ${fresh} neue Karte${fresh === 1 ? '' : 'n'}`;
      const n = stock();
      const again = n > 0 && h('button.primary', { onclick: sealed }, `Noch einen öffnen (${n})`);
      const done = h('button', { onclick: () => ui.top().close() }, 'Fertig');
      footer.replaceChildren(sum, h('div.row', again, done));
      (again || done).focus();
    }

    push({
      id: 'pack', bare: true,
      content: (sc) => {
        if (root) return root; // nach Überlagerung denselben Stand behalten
        stage = h('div.stage');
        footer = h('div.pack-footer');
        root = h('div.packview', h('h2', productName(productId)), stage, footer);
        sc.body.replaceChildren(root);
        sealed();
        return root;
      },
      onKey: (e) => {
        if (e.key !== ' ') return false;
        if (phase === 'sealed') rip();
        else flips.find((_, i) => !root.querySelectorAll('.flip')[i].classList.contains('open'))?.();
        return true;
      },
      onClose: () => { alive = false; },
    });
  }

  // ---------- Kasse ----------
  function checkout() {
    const co = g().state.checkout;
    const customer = g().state.customers.find((c) => c.id === co.customerId);
    let change = []; // ausgezahlte Münzen/Scheine
    let typed = '';

    function finish(amount) {
      const r = g().finishCheckout(amount);
      if (!ui.act(r)) return;
      if (r.over) ui.toast(`Zu viel herausgegeben: ${eur(r.over)}`, 'bad');
      screen.close();
    }
    function scan() {
      if (ui.act(g().scanItem(), null, 'scan')) screen.refresh();
    }
    const given = () => change.reduce((a, n) => a + cents(n), 0) / 100;
    function key(k) {
      if (k === '⌫') typed = typed.slice(0, -1);
      else if (k === ',') { if (!typed.includes(',')) typed = (typed || '0') + ','; }
      else if (!/,\d\d$/.test(typed) && typed.length < 7) typed += k;
      screen.refresh();
    }
    const confirmCard = () => { const n = parseAmount(typed.replace(/,$/, '')); if (Number.isNaN(n)) ui.error('Tipp den Betrag ein.'); else finish(n); };

    function itemView(item, i) {
      const card = item.card && parseKey(item.card).card;
      const name = card ? card.name : productName(item.product);
      const done = i < co.scanned, next = i === co.scanned;
      return h('button.belt-item', { class: done ? 'done' : next ? 'next' : '', disabled: !next, onclick: scan, 'data-k': `item${i}` },
        card ? h('img', { src: cardURL(card, { width: 90 }), alt: '' }) : productById.get(item.product).kind === 'goods' ? h('span.ware', '📦') : h('img', { src: packURL(SETS[productById.get(item.product).set].id), alt: '' }),
        h('span', name), h('b', done ? eur(item.price) : next ? 'Scannen' : '…'));
    }

    const screen = push({
      id: 'checkout', title: `Kasse – ${customer?.name ?? 'Kundschaft'}`, cls: 'wide', pauses: false,
      content: () => {
        const scanned = co.items.slice(0, co.scanned).reduce((a, i) => a + cents(i.price), 0) / 100;
        const complete = co.scanned === co.items.length;
        let pay = h('p', 'Klick die Artikel der Reihe nach an (Leertaste), um sie zu scannen.');
        if (complete && co.method === 'cash') {
          pay = h('div.pay',
            h('div.register', h('span', 'Gegeben'), h('b', eur(co.given)), h('span', 'Rückgeld fällig'), h('b', eur((cents(co.given) - cents(co.total)) / 100)), h('span', 'In deiner Hand'), h('b.hand', eur(given()))),
            h('div.money-grid', NOTES.map((n) => h('button.coin', { class: n >= 5 ? `note n${n}` : n >= 1 ? 'euro' : n >= 0.1 ? 'gold' : 'copper', 'data-k': `n${n}`, onclick: () => { change.push(n); sfx('coins'); screen.refresh(); } }, n >= 1 ? `${n} €` : `${cents(n)} ct`))),
            h('div.row.end',
              h('button', { onclick: () => { change.pop(); screen.refresh(); }, disabled: !change.length }, 'Letzte zurück'),
              h('button', { onclick: () => { change = []; screen.refresh(); }, disabled: !change.length }, 'Alles zurück'),
              h('button.primary', { onclick: () => finish(given()), 'data-k': 'give' }, 'Rückgeld übergeben')));
        } else if (complete) {
          pay = h('div.pay.terminal',
            h('p', 'Kartenzahlung: Tipp den Betrag ins Terminal.'),
            h('div.display', `${typed || '0'} €`),
            h('div.keypad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((k) => h('button', { onclick: () => key(k), 'data-k': `key${k}` }, k))),
            h('button.primary', { onclick: confirmCard, 'data-k': 'confirm' }, 'Bestätigen ✓'));
        }
        return [
          h('div.belt', co.items.map(itemView)),
          h('div.total', h('span', `${co.method === 'cash' ? '💶 Bar' : '💳 Karte'} · ${co.scanned}/${co.items.length} gescannt`), h('b', eur(scanned))),
          pay,
        ];
      },
      onKey: (e) => {
        if (co.scanned < co.items.length) {
          if (e.key !== ' ') return false;
          scan();
          return true;
        }
        if (co.method !== 'card') return false;
        if (/^\d$/.test(e.key)) key(e.key);
        else if (e.key === ',' || e.key === '.') key(',');
        else if (e.key === 'Backspace') key('⌫');
        else if (e.key === 'Enter') confirmCard();
        else return false;
        return true;
      },
      // Kasse wurde anderweitig erledigt (z. B. Tagesende)
      tick: (sc) => { if (g().state.checkout !== co) sc.close(); },
    });
  }

  return { pack, checkout };
}
