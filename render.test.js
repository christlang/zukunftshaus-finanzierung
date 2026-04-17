import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, fmtBetrag, fmtZins, lighten, avgZins, spreadCallouts, render } from './app/render.js';

const NBSP = '\u00a0';
const EUR = '\u20ac';

test('esc entschärft HTML-Sonderzeichen', () => {
  assert.equal(esc('<b>'), '&lt;b&gt;');
  assert.equal(esc('a & b'), 'a &amp; b');
  assert.equal(esc('"x"'), '&quot;x&quot;');
  assert.equal(esc('plain'), 'plain');
});

test('fmtBetrag formatiert Millionenbeträge', () => {
  assert.equal(fmtBetrag(2500000), `2,5${NBSP}Mio.${NBSP}${EUR}`);
  assert.equal(fmtBetrag(1000000), `1,0${NBSP}Mio.${NBSP}${EUR}`);
  assert.equal(fmtBetrag(3230000), `3,23${NBSP}Mio.${NBSP}${EUR}`);
});

test('fmtBetrag formatiert Tausenderbeträge', () => {
  assert.equal(fmtBetrag(65000), `65k${NBSP}${EUR}`);
  assert.equal(fmtBetrag(205000), `205k${NBSP}${EUR}`);
  assert.equal(fmtBetrag(500000), `500k${NBSP}${EUR}`);
});

test('fmtZins: von=0 und bis=0 ergibt "0 %"', () => {
  assert.equal(fmtZins({ von: 0, bis: 0 }), `0${NBSP}%`);
  assert.equal(fmtZins({ von: 0.0, bis: 0.0 }), `0${NBSP}%`);
});

test('fmtZins: von=bis ergibt "X,X % fix"', () => {
  assert.equal(fmtZins({ von: 4.0, bis: 4.0 }), `4,0${NBSP}% fix`);
  assert.equal(fmtZins({ von: 1.5, bis: 1.5 }), `1,5${NBSP}% fix`);
});

test('fmtZins: von≠bis ergibt Bereich mit ~', () => {
  const result = fmtZins({ von: 3.6, bis: 4.2 });
  assert.ok(result.startsWith('~'), `soll mit ~ beginnen: ${result}`);
  assert.ok(result.includes('3,6'), `soll 3,6 enthalten: ${result}`);
  assert.ok(result.includes('4,2'), `soll 4,2 enthalten: ${result}`);
});

test('lighten gibt die Originalfarbe bei t=0 zurück', () => {
  assert.equal(lighten('#4472c4', 0), '#4472c4');
  assert.equal(lighten('#000000', 0), '#000000');
});

test('lighten gibt Weiß bei t=1 zurück', () => {
  assert.equal(lighten('#4472c4', 1), '#ffffff');
  assert.equal(lighten('#000000', 1), '#ffffff');
});

test('lighten hellt eine Farbe auf', () => {
  const result = lighten('#000000', 0.5);
  assert.equal(result, '#808080');
});

test('avgZins gibt null zurück wenn keine Finanzierung', () => {
  assert.equal(avgZins([]), null);
});

test('avgZins berechnet betragsgewichteten Durchschnitt', () => {
  const fin = [
    { betrag: 1000, zins: { von: 2.0, bis: 3.0 } },
    { betrag: 1000, zins: { von: 4.0, bis: 5.0 } },
  ];
  assert.equal(avgZins(fin), 3.0);
});

test('avgZins gewichtet nach Betrag', () => {
  const fin = [
    { betrag: 3000, zins: { von: 1.0, bis: 2.0 } },
    { betrag: 1000, zins: { von: 5.0, bis: 6.0 } },
  ];
  assert.equal(avgZins(fin), 2.0);
});

const BEISPIELDATEN = {
  titel: 'Testplan',
  kategorien: [
    {
      name: 'LINKS',
      farbe: '#4472C4',
      anteil: 0.6,
      teile: [
        { name: 'Teil A', anteil: 0.4 },
        { name: 'Teil B', anteil: 0.2 },
      ],
      finanzierung: [
        { name: 'Darlehen', betrag: 1000000, zins: { von: 2.0, bis: 3.0 } },
        { name: 'Zuschuss', betrag: 500000, zins: { von: 0.0, bis: 0.0 } },
      ],
    },
    {
      name: 'RECHTS',
      farbe: '#70AD47',
      anteil: 0.4,
      teile: [],
      finanzierung: [
        { name: 'Bank', betrag: 800000, zins: { von: 1.5, bis: 1.5 } },
      ],
    },
  ],
};

test('spreadCallouts: einzelner Eintrag bleibt an seiner natürlichen Position', () => {
  const result = spreadCallouts([{ naturalY: 300, side: 'right' }]);
  assert.equal(result[0].displayY, 300);
});

test('spreadCallouts: überlappende Einträge werden auseinandergeschoben', () => {
  const result = spreadCallouts([
    { naturalY: 300, side: 'right' },
    { naturalY: 302, side: 'right' },
  ], 26);
  assert.equal(result[0].displayY, 300);
  assert.equal(result[1].displayY, 326);
});

test('spreadCallouts: bereits weit genug auseinander bleiben unverändert', () => {
  const result = spreadCallouts([
    { naturalY: 200, side: 'right' },
    { naturalY: 400, side: 'right' },
  ], 26);
  assert.equal(result[0].displayY, 200);
  assert.equal(result[1].displayY, 400);
});

test('render gibt gültiges SVG zurück', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.startsWith('<svg '), 'soll mit <svg beginnen');
  assert.ok(svg.endsWith('</svg>'), 'soll mit </svg> enden');
  assert.ok(svg.includes('viewBox='), 'viewBox fehlt');
});

test('render enthält Kategorie-Namen', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.includes('LINKS'));
  assert.ok(svg.includes('RECHTS'));
});

test('render enthält Finanzierungspositionen', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.includes('Darlehen'));
  assert.ok(svg.includes('Zuschuss'));
  assert.ok(svg.includes('Bank'));
});

test('render enthält Teil-Labels mit Prozent', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.includes('Teil A 40%'), `Teil A 40% fehlt`);
  assert.ok(svg.includes('Teil B 20%'), `Teil B 20% fehlt`);
});

test('render enthält Gesamtsumme in der Fußzeile', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.includes('Testplan'), 'Titel fehlt');
  assert.ok(svg.includes('2,3'), 'Gesamtbetrag 2,3 Mio fehlt');
});

test('render: erste Spalte beginnt bei x=60', () => {
  const svg = render(BEISPIELDATEN);
  assert.ok(svg.includes('x="60.0"') || svg.includes('x="60"'), 'erste Spalte soll bei x=60 beginnen');
});

test('render: sehr kleine Blöcke erzeugen Callout-Linien', () => {
  const data = {
    titel: 'Test',
    kategorien: [{
      name: 'GROSS',
      farbe: '#4472C4',
      anteil: 1.0,
      teile: [],
      finanzierung: [
        { name: 'Grossblock', betrag: 9900000, zins: { von: 1.0, bis: 2.0 } },
        { name: 'Kleinblock', betrag: 100000, zins: { von: 0.5, bis: 0.5 } },
      ],
    }],
  };
  const svg = render(data);
  assert.ok(svg.includes('<path '), 'Callout-Linie fehlt');
  assert.ok(svg.includes('Kleinblock'), 'Callout-Text fehlt');
});

test('render: leere Finanzierung führt nicht zu Fehler', () => {
  const data = {
    titel: 'Leer',
    kategorien: [
      { name: 'LEER', farbe: '#999999', anteil: 1.0, teile: [], finanzierung: [] },
    ],
  };
  const svg = render(data);
  assert.ok(svg.includes('<svg '));
  assert.ok(svg.includes('LEER'));
});
