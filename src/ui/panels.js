// Laden-Computer, Lager, Regal, Vitrine, Sammelalbum.
import { h, eur, decimal, parseAmount } from './dom.js';
import { createMenus } from './menus.js';
import { CARDS, SETS, RARITIES, ELEMENTS, cardById } from '../data/cards.js';
import { productById, productName, parseKey } from '../sim/game.js';
import * as C from '../sim/constants.js';
import { MISSIONS, CHAPTERS } from '../sim/missions.js';
import { cardURL } from '../art/cardArt.js';
import { cardImg, silhouette } from './cardimg.js';

const rarity = (id) => RARITIES.find((r) => r.id === id);
const element = (id) => ELEMENTS.find((e) => e.id === id);
const bestVariant = (keys) => ['rgb', 'gold', 'holo'].find((v) => keys.some((k) => parseKey(k).variant === v)) ?? null;
const variantName = (p) => [p.variant ? C.VARIANTS[p.variant].name : 'Normal', p.grade ? `KGA ${p.grade}` : ''].filter(Boolean).join(' · ');

export function createPanels(ui) {
  const { push, act, toast } = ui;
  const g = () => ui.game;
  const s = () => ui.game.state;
  const { confirm } = createMenus(ui);
  const b = (label, onclick, { cls = '', disabled, title, k } = {}) => h('button', { class: cls, onclick, disabled, title, 'data-k': k }, label);
  const locked = (level) => s().level < level && h('span.chip.lock', `🔒 ab Level ${level}`);
  const img = (card, variant, width = 160, grade = 0) => cardImg(card, { variant, grade, width });

  // Preisfeld: liest "3,50" oder "3.50", lehnt Unsinn mit Meldung ab
  function priceForm(value, submit, key) {
    const input = h('input.price', { type: 'text', inputmode: 'decimal', value: decimal(value), 'data-k': key, 'aria-label': 'Preis in Euro' });
    const go = (e) => {
      e.preventDefault();
      const n = parseAmount(input.value);
      if (Number.isNaN(n)) {
        input.classList.add('invalid');
        return ui.error('Bitte eine Zahl eingeben, z. B. 4,50.');
      }
      submit(n);
    };
    return h('form.row.tight', { onsubmit: go }, input, '€', h('button', { type: 'submit' }, 'Setzen'));
  }
  function demand(price, market) {
    const c = g().buyChance(price, market);
    const [label, cls] = c >= 0.9 ? ['beliebt', 'good'] : c >= 0.55 ? ['ok', 'warn'] : c > 0 ? ['teuer', 'bad'] : ['kauft niemand', 'bad'];
    return h('span.chip', { class: cls, title: `Kaufchance ${Math.round(c * 100)} %` }, label);
  }
  function setPrice(id, n, screen) {
    if (act(g().setPrice(id, n), `${productName(id)}: ${eur(n)}`, 'coins')) {
      ui.flags.add('price');
      screen.refresh();
    }
  }
  const markup = (base, submit, key) => [10, 20].map((p) => b(`+${p} %`, () => submit(Math.round(base * (100 + p)) / 100),
    { title: `Richtpreis + ${p} % = ${eur(Math.round(base * (100 + p)) / 100)}`, k: `up${p}-${key}` }));
  function priceRow(id, screen) {
    const price = s().prices[id], market = g().marketPrice(id);
    return h('div.item', h('div.grow', h('b', productName(id)), h('div.small', `Einkauf ${eur(productById.get(id).cost)} · Richtpreis ${eur(market)}`)),
      demand(price, market), priceForm(price, (n) => setPrice(id, n, screen), `price-${id}`),
      b('Richtpreis', () => setPrice(id, market, screen), { k: `mk-${id}` }),
      markup(market, (n) => setPrice(id, n, screen), id));
  }

  // ---------- Computer ----------
  let tab = 'order';
  const cartons = {};
  const TABS = {
    grading: ['Bewertung', (sc) => {
      const G = C.GRADING, st = s();
      const byValue = (a, b) => g().cardValue(b) - g().cardValue(a);
      const raw = Object.keys(st.collection).filter((k) => !parseKey(k).grade).sort(byValue);
      const done = Object.keys(st.collection).filter((k) => parseKey(k).grade).sort(byValue);
      return [
        h('p', `KGA, die Kramling-Gradinganstalt: Schick Karten ein (${eur(G.fee)} je Karte), am nächsten Tag kommen sie mit Note zurück. 1 ist zerkratzt und bringt ein Fünftel des Werts, 10 ist makellos und bringt das Sechsfache.`),
        locked(G.level) || [
          st.grading.length ? h('p.chip.warn', `Unterwegs: ${st.grading.length} (zurück an Tag ${st.grading[0].readyDay})`) : null,
          done.length ? [h('h3', 'Bewertete Karten'), h('div.grid', done.map((k) => {
            const p = parseKey(k);
            return h('button.cardbtn', { 'data-k': `g-${k}`, onclick: () => detail(p.card.id) }, img(p.card, p.variant, 160, p.grade), h('span', `${variantName(p)} · ${st.collection[k]}×`), h('small', eur(g().cardValue(k))));
          }))] : null,
          h('h3', 'Einschicken'),
          h('div.grid', raw.map((k) => {
            const p = parseKey(k);
            return h('div.cardbtn', img(p.card, p.variant), h('small', `${p.card.name} · ${st.collection[k]}× · Wert ${eur(g().cardValue(k))}`),
              b(`Einschicken ${eur(G.fee)}`, () => { if (act(g().gradeCard(k), 'Unterwegs zur KGA.', 'order')) sc.refresh(); }, { disabled: st.money < G.fee, k: `send-${k}` }));
          })),
          !raw.length && h('p', 'Keine unbewerteten Karten.'),
        ],
      ];
    }],
    orders: ['Aufträge', (sc) => {
      const st = s(), w = st.weekly && C.WEEKLY[st.weekly.type];
      return [
        h('h3', 'Suchaufträge der Stammkundschaft'),
        st.orders.map((o) => {
          const card = cardById.get(o.card), have = g().orderStock(o.card);
          return h('div.item', img(card, null, 60),
            h('div.grow', h('b', `${o.name} sucht ${card.name}`), h('div.small', `Zahlt ${eur(o.reward)} · bis Tag ${o.due}`)),
            b('Übergeben', () => { const r = g().fulfillOrder(o.id); if (act(r, `${o.name} freut sich: +${eur(r.reward ?? 0)}`, 'coins')) sc.refresh(); }, { cls: 'primary', disabled: !have, title: have ? '' : 'Du hast die Karte noch nicht', k: `order-${o.id}` }));
        }),
        !st.orders.length && h('p', st.level < C.ORDERS.level ? `Ab Level ${C.ORDERS.level} fragt die Stammkundschaft nach Karten.` : 'Gerade kein Auftrag. Morgen kommt vielleicht jemand.'),
        h('h3', 'Wochenziel'),
        w ? h('div.item', h('div.grow', h('b', w.name), h('div.small', `Belohnung ${eur(w.money)} · bis Tag ${st.weekly.until}`)), h('span.chip.warn', `${Math.min(w.target, g().weeklyProgress())}/${w.target}`))
          : h('p', 'Wochenziele beginnen, wenn alle Missionen erfüllt sind.'),
      ];
    }],
    style: ['Gestalten', (sc) => {
      const st = s().style;
      const set = (patch, msg) => { if (act(g().setStyle(patch), msg, 'place')) sc.refresh(); };
      const name = h('input', { type: 'text', value: st.name, maxlength: '18', 'aria-label': 'Ladenname', 'data-k': 'shopname' });
      return [
        h('h3', 'Ladenschild'),
        h('form.row', { onsubmit: (e) => { e.preventDefault(); set({ name: name.value }, 'Neues Schild hängt.'); } }, name, h('button', { type: 'submit' }, 'Übernehmen')),
        h('h3', 'Wandfarbe'),
        h('div.row', Object.entries(C.WALLS).map(([id, [label, color]]) => h('button', { class: st.wall === id ? 'on' : '', 'aria-pressed': String(st.wall === id), 'data-k': `wall-${id}`, onclick: () => set({ wall: id }) },
          h('span.swatch', { style: `background:${color}` }), label))),
        h('h3', 'Poster an der Wand'),
        h('div.grid', s().seen.map((id) => h('button.cardbtn', { class: st.poster === id ? 'on' : '', 'data-k': `poster-${id}`, onclick: () => set({ poster: st.poster === id ? null : id }) },
          img(cardById.get(id), null, 90), h('small', cardById.get(id).name)))),
        !s().seen.length && h('p', 'Entdecke erst ein paar Karten.'),
      ];
    }],
    order: ['Bestellen', (sc) => {
      const st = s();
      return [
        h('p.small', `Konto ${eur(st.money)} · Liefergebühr ${eur(C.DELIVERY_FEE)} je Bestellung · Kartons am Eingang ${st.boxes.length}, unterwegs ${st.pending.length} (max. ${C.MAX_FLOOR_BOXES})`),
        C.PRODUCTS.map((p) => {
          const n = cartons[p.id] ?? 1;
          const owned = st.licenses.includes(p.id);
          const lock = locked(p.level) || (!owned && h('span.chip.lock', 'Lizenz fehlt'));
          const set = (v) => { cartons[p.id] = Math.min(10, Math.max(1, v)); sc.refresh(); };
          return h('div.item', { class: lock ? 'dim' : '' },
            h('div.grow', h('b', productName(p.id)), h('div.small', `${p.carton} Stück je Karton · ${eur(p.cost)}/Stück · im Lager ${st.storage[p.id] || 0}`)),
            lock || [
              h('div.stepper', b('−', () => set(n - 1), { k: `m-${p.id}`, disabled: n <= 1 }), h('span', `${n}`), b('+', () => set(n + 1), { k: `p-${p.id}`, disabled: n >= 10 })),
              b(`Bestellen ${eur(g().orderCost(p.id, n))}`, () => {
                if (act(g().order(p.id, n), `Bestellt: ${n}× Karton ${productName(p.id)}.`, 'order')) { ui.flags.add('order'); sc.refresh(); }
              }, { cls: 'primary', k: `o-${p.id}` }),
            ]);
        }),
      ];
    }],
    license: ['Lizenzen', (sc) => C.PRODUCTS.filter((p) => p.license).map((p) => h('div.item',
      h('div.grow', h('b', productName(p.id)), h('div.small', `Richtpreis ${eur(p.market)} · Einkauf ${eur(p.cost)}`)),
      s().licenses.includes(p.id) ? h('span.chip.good', '✓ lizenziert')
        : locked(p.level) || b(`Kaufen ${eur(p.license)}`, () => {
          if (act(g().buyLicense(p.id), `Lizenz für ${productName(p.id)} erworben.`, 'cash')) sc.refresh();
        }, { cls: 'primary', disabled: s().money < p.license })))],
    prices: ['Preise', (sc) => C.PRODUCTS.filter((p) => s().licenses.includes(p.id)).map((p) => priceRow(p.id, sc))],
    furniture: ['Möbel', (sc) => [
      h('h3', 'Kaufen'),
      Object.entries(C.FURNITURE).map(([type, f]) => h('div.item',
        h('div.grow', h('b', f.name), h('div.small', `${f.w}×${f.d} Felder${f.appeal ? ` · Anziehung +${f.appeal}` : ''}${f.capacity ? ` · fasst ${f.capacity}` : ''}${f.slots ? ` · ${f.slots} Kartenfächer` : ''}`)),
        locked(f.level) || b(`Kaufen ${eur(f.cost)}`, () => ui.startBuild(type), { cls: 'primary', disabled: s().money < f.cost, title: s().money < f.cost ? 'Nicht genug Geld' : 'Kaufen und platzieren' }))),
      h('h3', 'Im Laden'),
      s().furniture.map((f) => {
        const def = C.FURNITURE[f.type];
        const extra = f.type === 'shelf' ? (f.count ? `${f.count}× ${productName(f.product)}` : 'leer') : f.type === 'case' ? `${f.cards.length} Karten` : `Feld ${f.x}/${f.z}`;
        return h('div.item', h('div.grow', h('b', def.name), h('div.small', extra)),
          b('Verschieben', () => ui.startBuild(null, f.id)),
          b(`Verkaufen +${eur(def.cost / 2)}`, () => confirm(`${def.name} für ${eur(def.cost / 2)} verkaufen? Inhalt wandert zurück ins Lager bzw. Album.`, 'Verkaufen', () => {
            if (act(g().sellFurniture(f.id), `${def.name} verkauft.`, 'cash')) sc.refresh();
          }), { cls: 'danger' }));
      }),
    ]],
    expand: ['Erweitern', (sc) => {
      const cur = C.EXPANSIONS[s().expansion], next = C.EXPANSIONS[s().expansion + 1];
      return [
        h('p', `Aktuelle Fläche: ${cur.w}×${cur.d} Felder · Miete ${eur(cur.rent)} pro Tag`),
        next ? h('div.item', h('div.grow', h('b', `Erweiterung ${s().expansion + 1}: ${next.w}×${next.d} Felder`), h('div.small', `Miete danach ${eur(next.rent)} pro Tag`)),
          locked(next.level) || b(`Erweitern ${eur(next.cost)}`, () => confirm(`Laden für ${eur(next.cost)} erweitern? Die Miete steigt auf ${eur(next.rent)}.`, 'Erweitern', () => {
            if (act(g().expand(), 'Der Laden ist gewachsen!', 'levelup')) sc.refresh();
          }), { cls: 'primary', disabled: s().money < next.cost }))
          : h('p', 'Dein Laden hat die maximale Größe.'),
        h('h3', 'Lagerhalle'),
        warehouseRow(sc),
      ];
    }],
    staff: ['Personal', (sc) => Object.entries(C.STAFF).map(([role, def]) => h('div.item',
      h('div.grow', h('b', def.name), h('div.small', `${{ cashier: 'Kassiert selbstständig.', stocker: 'Füllt Regale aus Lager und Kartons nach.', curator: 'Legt doppelte Karten in die Vitrine.' }[role]} Lohn ${eur(def.wage)} pro Tag`)),
      s().staff.includes(role)
        ? b('Entlassen', () => confirm(`${def.name} entlassen?`, 'Entlassen', () => { if (act(g().fire(role), `${def.name} entlassen.`)) sc.refresh(); }), { cls: 'danger' })
        : locked(def.level) || b(`Einstellen ${eur(def.hire)}`, () => { if (act(g().hire(role), `${def.name} eingestellt.`, 'cash')) sc.refresh(); }, { cls: 'primary', disabled: s().money < def.hire })))],
    tournament: ['Turnier', (sc) => {
      const T = C.TOURNAMENT, t = s().tournament;
      const prize = SETS.map((_, i) => `pack${i + 1}`).some((id) => (s().storage[id] || 0) >= T.prizePacks);
      const check = (ok, label) => h('li', { class: ok ? 'good' : 'bad' }, `${ok ? '✓' : '✗'} ${label}`);
      return [
        h('p', `Start ${T.startMinute / 60}:00 Uhr · Startgeld ${eur(T.fee)} pro Person · bringt Ruf, XP und Publikum.`),
        h('ul.checks', check(s().level >= T.level, `Level ${T.level}`), check(s().furniture.some((f) => f.type === 'table'), 'Mindestens ein Spieltisch'),
          check(t || prize, `${T.prizePacks} Booster einer Sorte im Lager als Preise`)),
        t ? h('p.chip.good', t.state === 'done' ? `Heute gespielt: ${t.players} Teilnehmende` : 'Für heute geplant')
          : b('Turnier für heute planen', () => { if (act(g().planTournament(), 'Turnier geplant!', 'order')) sc.refresh(); }, { cls: 'primary', disabled: s().level < T.level }),
        t && !t.joined && b('Selbst mitspielen (3 Runden)', () => { sc.close(); ui.playTournament(); }, { cls: 'primary', k: 'join' }),
        s().trophies ? h('p', `🏆 Pokale gewonnen: ${s().trophies}`) : null,
      ];
    }],
    stats: ['Statistik', (sc) => {
      const st = s(), t = st.today, hist = st.history.slice(-14);
      const max = Math.max(1, ...hist.map((d) => Math.abs(d.profit)));
      const row = (a, v) => h('tr', h('td', a), h('td.num', v));
      return [
        h('h3', `Heute (Tag ${st.day})`),
        h('table', row('Einnahmen', eur(t.revenue)), row('Wareneinkauf', eur(t.goods)), row('Bediente Kundschaft', t.served), row('Verloren', t.lost), row('„Zu teuer!“', t.tooExpensive), row('Leere Regale', t.emptyShelf)),
        st.phase === 'open' && b('Laden jetzt schließen', () => confirm('Für heute schließen? Es kommt niemand mehr herein.', 'Schließen', () => { if (act(g().closeShop(), 'Laden geschlossen.', 'door')) sc.refresh(); })),
        h('h3', 'Tagesergebnisse'),
        hist.length ? h('div.chart', hist.map((d) => h('div.col-bar', { title: `Tag ${d.day}: ${eur(d.profit)}` },
          h('small', `${Math.round(d.profit)} €`), h('i', { class: d.profit < 0 ? 'neg' : '', style: `height:${(Math.abs(d.profit) / max) * 100}px` }), h('small', `T${d.day}`))))
          : h('p.small', 'Noch kein abgeschlossener Tag.'),
        h('h3', 'Insgesamt'),
        h('table', row('Umsatz', eur(st.totals.revenue)), row('Bedient', st.totals.served), row('Geöffnete Booster', st.totals.packsOpened)),
      ];
    }],
  };

  function warehouseRow(sc) {
    const next = C.WAREHOUSE[s().warehouse + 1];
    const now = `${s().warehouse ? `Stufe ${s().warehouse}` : 'Nur das Lagerregal'} · ${g().storageUsed()}/${g().capacity()} Plätze`;
    return h('div.item', h('div.grow', h('b', now), next && h('div.small', `Ausbau auf ${next.capacity} Plätze${s().warehouse ? '' : ', Anbau links neben dem Laden'}`)),
      next ? locked(next.level) || b(`${s().warehouse ? 'Ausbauen' : 'Kaufen'} ${eur(next.cost)}`, () => {
        if (act(g().expandWarehouse(), 'Die Lagerhalle steht!', 'levelup')) sc.refresh();
      }, { cls: 'primary', disabled: s().money < next.cost, k: 'warehouse' }) : h('span.chip.good', '✓ maximal'));
  }

  function computer() {
    push({
      id: 'computer', title: 'Laden-Computer', cls: 'wide',
      content: (sc) => [
        h('nav', { role: 'tablist' }, Object.entries(TABS).map(([id, [label]]) => h('button', {
          class: id === tab ? 'on' : '', role: 'tab', 'aria-selected': String(id === tab), 'data-k': `tab-${id}`,
          onclick: () => { tab = id; sc.refresh(); sc.body.scrollTop = 0; },
        }, label))),
        TABS[tab][1](sc),
      ],
    });
  }

  // ---------- Lager ----------
  function storage() {
    push({
      id: 'storage', title: 'Lager',
      content: (sc) => {
        const st = s(), held = st.holding;
        const canOpen = (id) => productById.get(id).kind !== 'goods';
        const open = (id) => {
          if (productById.get(id).kind === 'pack') return ui.openPack(id);
          const r = g().openPack(id);
          if (act(r, `${r.packsAdded} Booster aus dem Display ins Lager gelegt.`, 'pack_rip')) sc.refresh();
        };
        const entries = C.PRODUCTS.filter((p) => st.storage[p.id]);
        return [
          h('p.small', `Belegt: ${g().storageUsed()}/${g().capacity()} Plätze`),
          held && h('div.item.held', h('div.grow', h('b', `In der Hand: ${held.qty}× ${productName(held.product)}`)),
            canOpen(held.product) && b('Eins öffnen', () => open(held.product), { k: 'openheld' }),
            b('Einlagern', () => { if (act(g().storeHeld(), 'Eingelagert.', 'place')) sc.refresh(); }, { k: 'store' })),
          entries.map((p) => h('div.item',
            h('div.grow', h('b', productName(p.id)), h('div.small', `${st.storage[p.id]} Stück`)),
            canOpen(p.id) && b(p.kind === 'box' ? 'Display öffnen' : 'Booster öffnen', () => open(p.id), { cls: 'primary', k: `open-${p.id}` }),
            b('In die Hand', () => { if (act(g().takeFromStorage(p.id), `${productName(p.id)} in der Hand.`, 'place')) sc.close(); }, { disabled: !!held, title: held ? 'Du trägst schon etwas' : '', k: `take-${p.id}` }))),
          !entries.length && h('p', 'Das Lager ist leer. Trag Lieferkartons zum Lagerregal oder bestell am Computer.'),
        ];
      },
    });
  }

  // ---------- Regal ----------
  function shelf(id) {
    push({
      id: 'shelf', title: 'Warenregal', cls: 'small',
      content: (sc) => {
        const f = s().furniture.find((x) => x.id === id);
        return [
          f.count ? [
            h('p', h('b', productName(f.product)), ` · ${f.count}/${g().shelfSpace(f.product)} Stück`),
            priceRow(f.product, sc),
            b('Ausräumen (ins Lager)', () => { if (act(g().unstockShelf(id), 'Regal ausgeräumt.', 'place')) sc.refresh(); }),
          ] : h('p', 'Leer. Nimm Ware aus einem Karton oder dem Lager in die Hand und räum sie mit E ein.'),
          h('div.row.end', b('Lager ansehen', () => { sc.close(); storage(); }), b('Regal verschieben', () => ui.startBuild(null, id))),
        ];
      },
    });
  }

  // ---------- Vitrine ----------
  function showcase(id) {
    let picking = false;
    push({
      id: 'case', title: 'Kartenvitrine', cls: 'wide',
      content: (sc) => {
        const f = s().furniture.find((x) => x.id === id);
        const slots = C.FURNITURE.case.slots;
        if (picking) {
          const owned = Object.entries(s().collection).sort((a, z) => g().cardValue(z[0]) - g().cardValue(a[0]));
          return [
            h('div.row', b('← Zurück', () => { picking = false; sc.refresh(); }), h('span', 'Welche Karte kommt in die Vitrine? Der Preis startet beim Marktwert.')),
            owned.length ? h('div.grid', owned.map(([key, n]) => {
              const p = parseKey(key);
              return h('button.cardbtn', { 'data-k': key, onclick: () => { if (act(g().addToCase(id, key), `${p.card.name} ausgestellt.`, 'place')) { picking = false; sc.refresh(); } } },
                img(p.card, p.variant, 160, p.grade), h('span', `${eur(g().cardValue(key))} · ${n}×`), h('small', variantName(p)));
            })) : h('p', 'Du hast keine Karten. Öffne zuerst Booster.'),
          ];
        }
        return [
          h('div.grid', Array.from({ length: slots }, (_, i) => {
            const item = f.cards[i];
            if (!item) return i === f.cards.length
              ? h('button.cardbtn.empty', { onclick: () => { picking = true; sc.refresh(); }, 'data-k': 'add' }, '+ Karte einlegen')
              : h('div.cardbtn.empty', 'frei');
            const p = parseKey(item.key), value = g().cardValue(item.key);
            return h('div.cardbtn', img(p.card, p.variant, 160, p.grade), h('small', `${variantName(p)} · Wert ${eur(value)}`), demand(item.price, value),
              priceForm(item.price, (n) => { if (act(g().setCasePrice(id, i, n), 'Preis gesetzt.', 'coins')) sc.refresh(); }, `case-${i}`),
              h('div.row.tight', markup(value, (n) => { if (act(g().setCasePrice(id, i, n), `Preis: ${eur(n)}`, 'coins')) sc.refresh(); }, `case-${i}`)),
              b('Entnehmen', () => { if (act(g().removeFromCase(id, i), 'Zurück ins Album.', 'card_flip')) sc.refresh(); }));
          })),
          h('div.row.end', b('Vitrine verschieben', () => ui.startBuild(null, id))),
        ];
      },
    });
  }

  // ---------- Album ----------
  let page = 0;
  const variantsOf = (cardId) => Object.keys(s().collection).filter((k) => parseKey(k).card.id === cardId)
    .sort((a, z) => g().cardValue(z) - g().cardValue(a));

  function album() {
    push({
      id: 'album', title: 'Sammelalbum', cls: 'wide',
      content: (sc) => {
        const set = SETS[page];
        const cards = CARDS.filter((c) => c.set === set.id);
        const total = Object.entries(s().collection).reduce((a, [k, n]) => a + g().cardValue(k) * n, 0);
        const dupes = Object.entries(s().collection).reduce((a, [k, n]) => { const p = parseKey(k); return a + (!p.foil && !p.grade ? n - 1 : 0); }, 0);
        return [
          h('nav', SETS.map((x, i) => h('button', { class: i === page ? 'on' : '', 'data-k': `set-${x.id}`, onclick: () => { page = i; sc.refresh(); sc.body.scrollTop = 0; } }, x.name))),
          h('div.row.spread', h('span', `${cards.filter((c) => s().seen.includes(c.id)).length}/${cards.length} entdeckt · Sammlungswert ${eur(total)}`),
            b(`Duplikate verkaufen (${dupes})`, () => confirm(`${dupes} doppelte Karten (ohne Foils und bewertete) an den Händler verkaufen?`, 'Verkaufen', () => {
              const r = g().sellDuplicates();
              if (act(r, `${r.count} Karten für ${eur(r.sum ?? 0)} verkauft.`, 'coins')) sc.refresh();
            }), { disabled: !dupes })),
          h('p.small', set.description),
          h('p.small', 'Seitenbelohnungen: ' + C.PAGES.map((p) => `${s().claimed.includes(`${set.id}:${p.cards}`) ? '✓ ' : ''}${p.cards} Karten ${eur(p.money)}`).join(' · ') + ' (dazu jedes Mal mehr Kundschaft)'),
          h('p.small', 'Sonderdrucke entdeckt: ' + Object.entries(C.VARIANTS).map(([, v]) =>
            `${v.name} ${s().seenVariants.filter((k) => k.endsWith(v.mark) && cards.some((c) => k === c.id + v.mark)).length}/${cards.length}`).join(' · ')),
          h('div.grid', cards.map((card) => {
            const own = variantsOf(card.id);
            const count = own.reduce((a, k) => a + s().collection[k], 0);
            if (!s().seen.includes(card.id)) return h('div.cardbtn.unknown', silhouette(card), h('span', `Nr. ${card.num} · ???`));
            return h('button.cardbtn', { class: count ? '' : 'gone', 'data-k': card.id, onclick: () => detail(card.id) },
              img(card, bestVariant(own)),
              h('span', `Nr. ${card.num} ${card.name}`),
              h('small', { style: `color:${rarity(card.rarity).color}` }, `${rarity(card.rarity).name} · ${count ? `${count}×` : 'nicht im Besitz'}`));
          })),
        ];
      },
    });
  }

  function detail(cardId) {
    const card = cardById.get(cardId);
    push({
      id: 'detail', title: card.name,
      content: (sc) => {
        const own = variantsOf(cardId);
        const sending = s().grading.filter((x) => parseKey(x.key).card.id === cardId).length;
        const sell = (key, n) => {
          const run = () => { const r = g().sellToDealer(key, n); if (act(r, `Für ${eur(r.sum ?? 0)} verkauft.`, 'coins')) sc.refresh(); };
          const value = g().cardValue(key);
          // wertvolle oder letzte Exemplare nur nach Rückfrage
          if (value >= 5 || n > 1 || s().collection[key] === n) confirm(`${n}× ${card.name} für ${eur(value * C.DEALER_SHARE * n)} an den Händler verkaufen?`, 'Verkaufen', run);
          else run();
        };
        const G = C.GRADING;
        return h('div.detail',
          h('img.big', { src: cardURL(card, { variant: bestVariant(own), grade: own.length === 1 ? parseKey(own[0]).grade : 0, width: 300 }), alt: card.name }),
          h('div.grow',
            h('p', h('span.chip', { style: `border-color:${rarity(card.rarity).color}` }, rarity(card.rarity).name), ' ', h('span.chip', { style: `border-color:${element(card.element).color}` }, element(card.element).name), ` · Nr. ${card.num}`),
            h('p', `${card.hp} KP · ${card.attack.name} (${card.attack.damage})`),
            h('p', h('i', card.flavor)),
            own.map((key) => {
              const p = parseKey(key), n = s().collection[key];
              return h('div.item', h('div.grow', h('b', `${variantName(p)} · ${n}×`), h('div.small', `Wert ${eur(g().cardValue(key))} · Händler zahlt ${eur(g().cardValue(key) * C.DEALER_SHARE)}`)),
                b('1 verkaufen', () => sell(key, 1), { k: `s1-${key}` }),
                n > 1 && b('Alle', () => sell(key, n), { k: `sa-${key}` }),
                !p.grade && (locked(G.level) || b(`Bewerten ${eur(G.fee)}`, () => {
                  if (act(g().gradeCard(key), 'Eingeschickt. Morgen ist die Note da.', 'order')) sc.refresh();
                }, { disabled: s().money < G.fee, k: `gr-${key}` })));
            }),
            !own.length && h('p', 'Du besitzt gerade kein Exemplar.'),
            sending ? h('p.chip.warn', `${sending}× bei der Bewertung`) : null));
      },
    });
  }

  // ---------- Öffnungsautomat ----------
  function opener(id) {
    push({
      id: 'opener', title: 'Öffnungsautomat', cls: 'small',
      content: (sc) => {
        const f = s().furniture.find((x) => x.id === id);
        const packs = C.PRODUCTS.filter((p) => p.kind === 'pack' && (s().storage[p.id] || 0) > 0);
        return [
          h('p', h('b', `${f.packs.length}/${C.OPENER.capacity} Booster im Magazin`), h('br'),
            h('small', `Öffnet alle ${C.OPENER.minutes} Spielminuten einen Booster, solange der Tag läuft. Die Karten landen im Album. Strom: ${C.OPENER.power + 1} € je Tag.`)),
          packs.length ? packs.map((p) => h('div.item', h('div.grow', productName(p.id), h('div.small', `${s().storage[p.id]} im Lager`)),
            b('Einfüllen', () => { const r = g().loadOpener(id, p.id); if (act(r, `${r.n} Booster eingefüllt.`, 'place')) sc.refresh(); }, { k: `load-${p.id}` })))
            : h('p', 'Keine Booster im Lager.'),
          h('div.row.end',
            b('Magazin leeren', () => { if (act(g().unloadOpener(id), 'Zurück ins Lager.', 'place')) sc.refresh(); }, { disabled: !f.packs.length }),
            b('Automat verschieben', () => ui.startBuild(null, id))),
        ];
      },
    });
  }

  // ---------- Duftautomat ----------
  function freshener(id) {
    push({
      id: 'freshener', title: 'Duftautomat', cls: 'small',
      content: (sc) => {
        const f = s().furniture.find((x) => x.id === id);
        return [
          h('p', h('b', `Kartusche: ${f.charges}/${C.FRESHENER.charges}`), h('br'), h('small', 'Erfrischt müffelnde Kundschaft in der Nähe von selbst.')),
          h('div.row.end',
            b(`Nachfüllen ${eur(C.FRESHENER.refill)}`, () => { if (act(g().refillFreshener(id), 'Frisch befüllt.', 'coins')) sc.refresh(); }, { cls: 'primary', disabled: f.charges >= C.FRESHENER.charges || s().money < C.FRESHENER.refill, k: 'refill' }),
            b('Verschieben', () => ui.startBuild(null, id))),
        ];
      },
    });
  }

  // ---------- Missionen ----------
  function missions() {
    push({
      id: 'missions', title: 'Missionen',
      content: () => {
        const done = s().mission;
        return [
          h('p', h('b', `${done}/${MISSIONS.length} erfüllt`)),
          CHAPTERS.map((chapter, c) => {
            const list = MISSIONS.map((m, i) => [m, i]).filter(([m]) => m.chapter === c);
            const open = list[0][1] <= done;
            return [h('h3', `Kapitel ${c + 1}: ${open ? chapter : '???'}`),
              open && list.filter(([, i]) => i <= done).map(([m, i]) => h('div.item', { class: i < done ? 'dim' : '' },
                h('div.grow', h('b', `${i < done ? '✓ ' : ''}${m.title}`), h('div.small', m.text)),
                i === done ? h('span.chip.warn', `${Math.min(m.target, Math.floor(m.value(s())))}/${m.target}`) : null,
                h('span.small', `${eur(m.money)} · ${m.xp} XP`)))];
          }),
        ];
      },
    });
  }

  return { computer, storage, shelf, showcase, opener, freshener, missions, album };
}
