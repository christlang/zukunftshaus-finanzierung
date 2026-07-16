const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const {
    parseGermanNumber,
    parseMarkdown,
    buildFormulas,
    getDeps,
    topoSort,
    getTransitiveDeps,
    evaluate,
    fmt,
    splitFormat,
    readableFormula,
    valueHtml,
} = require('./script.js');

describe('parseGermanNumber', () => {
    const cases = [
        { name: 'Tausenderpunkt ohne Dezimalstelle', input: '45.000', expected: 45000 },
        { name: 'Tausenderpunkt mit Komma-Dezimalstelle', input: '1.490,72', expected: 1490.72 },
        { name: 'nur Komma als Dezimaltrennzeichen', input: '15,5', expected: 15.5 },
        { name: 'null und nur Komma als Dezimaltrennzeichen', input: '0,5', expected: 0.5 },
        { name: 'ganze Zahl ohne Trennzeichen', input: '15', expected: 15 },
        { name: 'ignoriert Währungssymbol und Leerzeichen', input: '45.000 €', expected: 45000 },
        { name: 'mehrere Tausenderpunkte', input: '1.516.602', expected: 1516602 },
        { name: 'negative Zahl', input: '-5.000', expected: -5000 },
    ];

    cases.forEach(({ name, input, expected }) => {
        it(name, () => {
            assert.equal(parseGermanNumber(input), expected);
        });
    });
});

describe('parseMarkdown', () => {
    describe('Grundform', () => {
        it('einfacher Wert ohne Label', () => {
            const entries = parseMarkdown('* Gruppe\n  * strom: 45.000 €');
            assert.equal(entries.length, 1);
            assert.equal(entries[0].key, 'strom');
            assert.equal(entries[0].label, '');
            assert.equal(entries[0].format, '');
            assert.equal(entries[0].op, ':');
            assert.equal(entries[0].raw, '45.000 €');
            assert.equal(entries[0].desc, '');
            assert.equal(entries[0].group, 'Gruppe');
        });

        it('Wert mit Label in Klammern', () => {
            const entries = parseMarkdown('* Gruppe\n  * strom(Stromanschluss): 45.000 €');
            assert.equal(entries[0].key, 'strom');
            assert.equal(entries[0].label, 'Stromanschluss');
            assert.equal(entries[0].raw, '45.000 €');
        });

        it('Formel mit "="', () => {
            const entries = parseMarkdown('* Gruppe\n  * gik(Gesamt) = a + b');
            assert.equal(entries[0].op, '=');
            assert.equal(entries[0].raw, 'a + b');
        });
    });

    describe('Formatierungsstring in eckigen Klammern', () => {
        it('wird nach dem Label erkannt', () => {
            const entries = parseMarkdown('* Gruppe\n  * flaeche(Fläche)[$x m²]: 120');
            assert.equal(entries[0].label, 'Fläche');
            assert.equal(entries[0].format, '$x m²');
            assert.equal(entries[0].raw, '120');
        });

        it('funktioniert auch ohne Label', () => {
            const entries = parseMarkdown('* Gruppe\n  * flaeche[$x m²]: 120');
            assert.equal(entries[0].label, '');
            assert.equal(entries[0].format, '$x m²');
        });

        it('ist bei Formeln ebenfalls nutzbar und beeinflusst raw nicht', () => {
            const entries = parseMarkdown('* Gruppe\n  * gik[$x €] = a + b');
            assert.equal(entries[0].format, '$x €');
            assert.equal(entries[0].raw, 'a + b');
        });

        it('fehlt, bleibt format ein leerer String', () => {
            const entries = parseMarkdown('* Gruppe\n  * strom: 45.000');
            assert.equal(entries[0].format, '');
        });
    });

    describe('Kommentar-Trennung (letztes " - " trennt Wert/Ausdruck vom Kommentar)', () => {
        const cases = [
            { name: 'Wert mit Kommentar wird getrennt', line: 'x: 45.000 € - Netzanschluss inkl. Hausanschlusskosten', raw: '45.000 €', desc: 'Netzanschluss inkl. Hausanschlusskosten' },
            { name: 'Ausdruck ohne " - " bleibt unangetastet', line: 'x = (-1 + 753 / 646) * 100', raw: '(-1 + 753 / 646) * 100', desc: '' },
            { name: 'bekannte Grenze: Subtraktion am Zeilenende ohne Kommentar wird als Kommentar fehlinterpretiert', line: 'z = x - y', raw: 'x', desc: 'y' },
        ];

        cases.forEach(({ name, line, raw, desc }) => {
            it(name, () => {
                const entries = parseMarkdown(`* Gruppe\n  * ${line}`);
                assert.equal(entries[0].raw, raw);
                assert.equal(entries[0].desc, desc);
            });
        });
    });

    describe('Gruppenkopf-Erkennung', () => {
        const cases = [
            { name: 'Em-Dash kürzt den Gruppennamen', line: 'Kostengruppe 200 — Herrichten und Erschließen', group: 'Kostengruppe 200' },
            { name: 'normaler Bindestrich bleibt Teil des Gruppennamens', line: 'Kostengruppe 100 - Grundstückskosten', group: 'Kostengruppe 100 - Grundstückskosten' },
        ];

        cases.forEach(({ name, line, group }) => {
            it(name, () => {
                const entries = parseMarkdown(`* ${line}\n  * x: 1`);
                assert.equal(entries[0].group, group);
            });
        });
    });

    describe('Gruppenkopf-Summary ("= key" am Zeilenende)', () => {
        it('wird als groupSummaries-Eintrag erfasst', () => {
            const entries = parseMarkdown('* Außenanlagen -  = flaeche_gesamt\n  * flaeche_gesamt = 1');
            assert.equal(entries.groupSummaries['Außenanlagen -'], 'flaeche_gesamt');
        });

        it('funktioniert zusammen mit Em-Dash-Beschreibung', () => {
            const entries = parseMarkdown('* Kostengruppe 200 — Herrichten und Erschließen = summe_kg200\n  * x: 1');
            assert.equal(entries[0].group, 'Kostengruppe 200');
            assert.equal(entries.groupSummaries['Kostengruppe 200'], 'summe_kg200');
        });

        it('ohne "= key" ist der Eintrag null', () => {
            const entries = parseMarkdown('* Gruppe\n  * x: 1');
            assert.equal(entries.groupSummaries['Gruppe'], null);
        });

        it('beeinflusst normale key:wert-Zeilen nicht', () => {
            const entries = parseMarkdown('* Außenanlagen -  = flaeche_gesamt\n  * flaeche_gesamt = 1');
            assert.equal(entries.length, 1);
            assert.equal(entries[0].key, 'flaeche_gesamt');
        });

        it('ein einzelnes Wort ohne Trennzeichen ("Wort = key") wird als Formel-Eintrag gelesen, nicht als Kopf', () => {
            const entries = parseMarkdown('* Außenanlagen = flaeche_gesamt');
            assert.deepEqual(entries.groupSummaries, {});
            assert.equal(entries.length, 1);
            assert.equal(entries[0].key, 'Außenanlagen');
        });
    });

    describe('Sektionen ("# Überschrift = key")', () => {
        it('ordnet nachfolgende Gruppen der Sektion zu', () => {
            const md = '# Baukosten = gik\n* Kostengruppe 200\n  * x: 1';
            const entries = parseMarkdown(md);
            assert.equal(entries.groupSections['Kostengruppe 200'], 'Baukosten');
        });

        it('erfasst die Sektions-Summary ("= key")', () => {
            const md = '# Baukosten = gik\n* Kostengruppe 200\n  * x: 1';
            const entries = parseMarkdown(md);
            assert.equal(entries.sectionSummaries['Baukosten'], 'gik');
        });

        it('ohne "= key" ist die Sektions-Summary null', () => {
            const entries = parseMarkdown('# Baukosten\n* Kostengruppe 200\n  * x: 1');
            assert.equal(entries.sectionSummaries['Baukosten'], null);
        });

        it('mehrere Gruppen unter derselben Sektion werden alle zugeordnet', () => {
            const md = '# Baukosten = gik\n* A\n  * x: 1\n* B\n  * y: 2';
            const entries = parseMarkdown(md);
            assert.equal(entries.groupSections['A'], 'Baukosten');
            assert.equal(entries.groupSections['B'], 'Baukosten');
        });

        it('eine neue Sektion beendet die Zuordnung zur vorigen', () => {
            const md = '# Baukosten = gik\n* A\n  * x: 1\n# Finanzen\n* B\n  * y: 2';
            const entries = parseMarkdown(md);
            assert.equal(entries.groupSections['A'], 'Baukosten');
            assert.equal(entries.groupSections['B'], 'Finanzen');
        });

        it('Gruppen ohne vorherige Sektion bleiben ohne Zuordnung', () => {
            const md = '* A\n  * x: 1';
            const entries = parseMarkdown(md);
            assert.equal(entries.groupSections['A'], '');
        });

        it('beeinflusst normale key:wert-Zeilen nicht', () => {
            const entries = parseMarkdown('# Baukosten = gik\n* A\n  * x: 1');
            assert.equal(entries.length, 1);
            assert.equal(entries[0].key, 'x');
        });
    });

    describe('Eingabe-Robustheit', () => {
        const cases = [
            { name: 'Zeilen ohne Listenzeichen werden ignoriert', md: 'kein Listeneintrag\nstrom: 1', length: 0 },
            { name: 'leere Listeneinträge werden übersprungen', md: '* Gruppe\n  *   \n  * strom: 1', length: 1 },
        ];

        cases.forEach(({ name, md, length }) => {
            it(name, () => {
                assert.equal(parseMarkdown(md).length, length);
            });
        });
    });

    describe('Umlaute im Schlüssel', () => {
        it('ein unverklammerter Schlüssel mit Umlaut wird trotzdem erkannt', () => {
            const entries = parseMarkdown('* Gruppe\n  * Prüfstatiker[$x.0 €]: 1000');
            assert.equal(entries.length, 1);
            assert.equal(entries[0].key, 'Prüfstatiker');
        });

        it('ein Umlaut-Schlüssel wird auch als Formel-Referenz erkannt', () => {
            const md = '* Gruppe\n  * Prüfstatiker[$x.0 €]: 1000\n  * summe = Prüfstatiker * 2';
            const entries = parseMarkdown(md);
            const formulas = buildFormulas(entries);
            const { sorted } = topoSort(formulas);
            const { scope } = evaluate(formulas, sorted);
            assert.equal(scope.summe, 2000);
        });
    });
});

describe('buildFormulas', () => {
    const cases = [
        { name: 'Wert-Einträge werden zu geparsten Zahlen', entries: [{ key: 'a', op: ':', raw: '1.200' }], key: 'a', expected: '1200' },
        { name: 'Formel-Einträge bleiben als Ausdruck erhalten', entries: [{ key: 'b', op: '=', raw: 'a * 2' }], key: 'b', expected: 'a * 2' },
    ];

    cases.forEach(({ name, entries, key, expected }) => {
        it(name, () => {
            assert.equal(buildFormulas(entries)[key], expected);
        });
    });
});

describe('getDeps', () => {
    const cases = [
        { name: 'findet nur bekannte Bezeichner', expr: 'a + b + unbekannt', known: ['a', 'b'], expected: ['a', 'b'] },
        { name: 'dedupliziert Mehrfachreferenzen', expr: 'a + a + a', known: ['a'], expected: ['a'] },
        { name: 'leerer Ausdruck liefert leere Liste', expr: '42', known: ['a'], expected: [] },
    ];

    cases.forEach(({ name, expr, known, expected }) => {
        it(name, () => {
            assert.deepEqual(getDeps(expr, known), expected);
        });
    });
});

describe('topoSort', () => {
    it('sortiert Abhängigkeiten vor ihren Verwendern', () => {
        const { sorted } = topoSort({ a: '1', b: 'a + 1', c: 'a + b' });
        assert.ok(sorted.indexOf('a') < sorted.indexOf('b'));
        assert.ok(sorted.indexOf('b') < sorted.indexOf('c'));
    });

    it('meldet unbekannte Referenzen', () => {
        const { unknown } = topoSort({ a: 'nichtVorhanden' });
        assert.deepEqual(unknown.a, ['nichtVorhanden']);
    });

    it('erkennt einen Zyklus', () => {
        const { cycles } = topoSort({ a: 'b', b: 'a' });
        assert.equal(cycles.length, 1);
        assert.match(cycles[0], /a.*→.*b.*→.*a|b.*→.*a.*→.*b/);
    });

    it('keine Abhängigkeiten -> keine Zyklen, keine unbekannten Referenzen', () => {
        const { sorted, unknown, cycles } = topoSort({ a: '1', b: '2' });
        assert.equal(sorted.length, 2);
        assert.deepEqual(unknown, {});
        assert.deepEqual(cycles, []);
    });
});

describe('getTransitiveDeps', () => {
    it('liefert nur direkte Abhängigkeiten, wenn keine Kette besteht', () => {
        const { deps } = topoSort({ a: '1', b: '2', c: 'a + b' });
        assert.deepEqual([...getTransitiveDeps('c', deps)].sort(), ['a', 'b']);
    });

    it('läuft transitiv durch mehrstufige Ketten', () => {
        const { deps } = topoSort({ a: '1', b: 'a + 1', c: 'b + 1' });
        assert.deepEqual([...getTransitiveDeps('c', deps)].sort(), ['a', 'b']);
    });

    it('Wert ohne Abhängigkeiten liefert leere Menge', () => {
        const { deps } = topoSort({ a: '1' });
        assert.deepEqual([...getTransitiveDeps('a', deps)], []);
    });
});

describe('readableFormula', () => {
    it('ersetzt bekannte Bezeichner durch klickbare Labels', () => {
        const result = readableFormula('strom + wasser', { strom: 'Stromanschluss', wasser: 'Wasseranschluss' });
        assert.equal(
            result,
            '<span class="formula-ref" data-key="strom">Stromanschluss</span> + <span class="formula-ref" data-key="wasser">Wasseranschluss</span>'
        );
    });

    it('lässt unbekannte Bezeichner unverändert (kein Link)', () => {
        const result = readableFormula('a + b', { a: 'A' });
        assert.equal(result, '<span class="formula-ref" data-key="a">A</span> + b');
    });
});

describe('evaluate', () => {
    it('berechnet Werte in Abhängigkeitsreihenfolge', () => {
        const formulas = { a: '2', b: 'a * 3' };
        const { scope, errors } = evaluate(formulas, ['a', 'b']);
        assert.equal(scope.a, 2);
        assert.equal(scope.b, 6);
        assert.deepEqual(errors, {});
    });

    it('fängt Syntaxfehler ab und setzt NaN', () => {
        const formulas = { a: '1 + + +' };
        const { scope, errors } = evaluate(formulas, ['a']);
        assert.ok(Number.isNaN(scope.a));
        assert.ok(errors.a);
    });

    it('ein Fehler blockiert nicht die Auswertung unabhängiger Werte', () => {
        const formulas = { a: 'kaputt(', b: '5' };
        const { scope, errors } = evaluate(formulas, ['a', 'b']);
        assert.ok(Number.isNaN(scope.a));
        assert.ok(errors.a);
        assert.equal(scope.b, 5);
    });
});

describe('fmt', () => {
    const cases = [
        { name: 'formatiert Zahl im deutschen Format', input: 3271000, expected: '3.271.000' },
        { name: 'rundet standardmäßig auf maximal 2 Nachkommastellen', input: 3270999.9999999995, expected: '3.271.000' },
        { name: 'NaN wird zu Gedankenstrich', input: NaN, expected: '—' },
        { name: 'Infinity wird zu Gedankenstrich', input: Infinity, expected: '—' },
    ];

    cases.forEach(({ name, input, expected }) => {
        it(name, () => {
            assert.equal(fmt(input), expected);
        });
    });

    describe('mit angegebener Nachkommastellen-Zahl', () => {
        const precisionCases = [
            { name: '0 Nachkommastellen rundet auf ganze Zahl', input: 16.5635, decimals: 0, expected: '17' },
            { name: '4 Nachkommastellen', input: 16.563498, decimals: 4, expected: '16,5635' },
            { name: 'überflüssige Nachkommastellen werden weiterhin abgeschnitten, nicht aufgefüllt', input: 3, decimals: 4, expected: '3' },
        ];

        precisionCases.forEach(({ name, input, decimals, expected }) => {
            it(name, () => {
                assert.equal(fmt(input, decimals), expected);
            });
        });
    });
});

describe('splitFormat', () => {
    it('leerer Formatierungsstring liefert leeres Prefix und Suffix', () => {
        assert.deepEqual(splitFormat(''), { prefix: '', suffix: '', decimals: null });
    });

    it('$x am Anfang liefert nur ein Suffix (typischer Einheiten-Fall)', () => {
        assert.deepEqual(splitFormat('$x m'), { prefix: '', suffix: ' m', decimals: null });
    });

    it('$x am Ende liefert nur ein Prefix', () => {
        assert.deepEqual(splitFormat('≈ $x'), { prefix: '≈ ', suffix: '', decimals: null });
    });

    it('Text ohne $x wird komplett als Suffix behandelt', () => {
        assert.deepEqual(splitFormat('kein Platzhalter'), { prefix: '', suffix: 'kein Platzhalter', decimals: null });
    });

    it('nutzt bei mehrfachem $x nur das erste Vorkommen als Trennstelle', () => {
        assert.deepEqual(splitFormat('$x x $x'), { prefix: '', suffix: ' x $x', decimals: null });
    });

    describe('Rundungs-Suffix $x.N', () => {
        it('erkennt die Nachkommastellen-Zahl hinter $x.', () => {
            assert.deepEqual(splitFormat('$x.4 %'), { prefix: '', suffix: ' %', decimals: 4 });
        });

        it('funktioniert mit 0 Nachkommastellen', () => {
            assert.deepEqual(splitFormat('$x.0 Stk.'), { prefix: '', suffix: ' Stk.', decimals: 0 });
        });

        it('ohne .N bleibt decimals null (Standardpräzision greift später)', () => {
            assert.deepEqual(splitFormat('$x %'), { prefix: '', suffix: ' %', decimals: null });
        });
    });
});

describe('valueHtml', () => {
    it('rendert den formatierten Wert in val-num/val-unit', () => {
        const html = valueHtml({ a: 45000 }, {}, {}, 'a', '$x €');
        assert.equal(html, '<span class="val "><span class="val-num">45.000</span><span class="val-unit"> €</span></span>');
    });

    it('zeigt "Fehler" bei bekannter Fehler-Referenz statt eines Werts', () => {
        const html = valueHtml({ a: NaN }, { a: 'Syntax Error' }, {}, 'a', '$x €');
        assert.equal(html, '<span class="val err"><span class="val-num">Fehler</span><span class="val-unit"></span></span>');
    });

    it('zeigt "Fehler" bei unbekannter Referenz', () => {
        const html = valueHtml({ a: NaN }, {}, { a: ['b'] }, 'a', '');
        assert.match(html, /class="val err"/);
        assert.match(html, /val-num">Fehler</);
    });

    it('ohne Formatierungsstring bleibt val-unit leer', () => {
        const html = valueHtml({ a: 5 }, {}, {}, 'a', '');
        assert.equal(html, '<span class="val "><span class="val-num">5</span><span class="val-unit"></span></span>');
    });
});

describe('Zusammenspiel', () => {
    it('parseMarkdown -> buildFormulas -> topoSort -> evaluate', () => {
        const md = [
            '* Kostengruppe 200',
            '  * strom: 45.000 €',
            '  * wasser: 45.000 €',
            '  * summe = strom + wasser',
            '* Summen',
            '  * gik = summe',
            '* Problem',
            '   * problem_test = 4 * 0,75',

        ].join('\n');

        const entries = parseMarkdown(md);
        const formulas = buildFormulas(entries);
        const { sorted, unknown, cycles } = topoSort(formulas);
        const { scope, errors } = evaluate(formulas, sorted);

        assert.deepEqual(sorted, ['strom', 'wasser', 'summe', 'gik', 'problem_test']);
        assert.deepEqual(unknown, {});
        assert.deepEqual(cycles, []);
        assert.deepEqual(errors, {});
        assert.equal(scope.summe, 90000);
        assert.equal(scope.gik, 90000);
        assert.equal(scope.problem_test, 3);
    });

    it('reale daten.md lässt sich ohne Absturz parsen', () => {
        const mdPath = path.join(__dirname, 'daten.md');
        const text = fs.readFileSync(mdPath, 'utf8');
        const entries = parseMarkdown(text);
        const formulas = buildFormulas(entries);
        const { sorted, unknown, cycles } = topoSort(formulas);
        const { scope, errors } = evaluate(formulas, sorted);

        assert.ok(entries.length > 0);
        assert.equal(sorted.length, Object.keys(formulas).length);
        assert.deepEqual(cycles, []);
        assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
        assert.equal(Object.keys(unknown).length, 0, JSON.stringify(unknown));
        assert.ok(Number.isFinite(scope.gik), `gik sollte eine Zahl sein, war: ${scope.gik}`);
    });
});
