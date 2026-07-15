# Formel-Eingabe — Oberflächenbeschreibung

Beschreibt die UI-Komponente, in der Formeln definiert, referenziert und automatisch in Abhängigkeitsreihenfolge ausgewertet werden (Ansatz B: Dependency Graph + topologische Sortierung).

## 1. Formelzeile — Aufbau

Jede Formel ist eine Zeile mit folgenden Feldern:

| Feld | Typ | Beschreibung |
|---|---|---|
| `key` | Text, schreibgeschützt nach Anlage | interner Bezeichner, z. B. `gik`. Wird von anderen Formeln zur Referenzierung genutzt. |
| `label` | Text | Anzeigename, z. B. „Gesamtinvestitionskosten“. |
| `expr` | Formel-Eingabefeld (Monospace) | Ausdruck, z. B. `baukosten_gesamt + grundstueckskosten + sonstige_kosten`. |
| `unit` | Dropdown | `€`, `€/m²`, `%`, `Jahre`, `frei`. Steuert nur die Anzeigeformatierung, nicht die Berechnung. |
| `group` | Dropdown | Kosten / Erträge / Finanzierung / Kennzahl. Steuert Sortierung und Farbcodierung in der Liste. |

Zeilen sind in der Liste **frei sortierbar per Drag-Handle** — die Reihenfolge in der UI dient nur der Lesbarkeit, nicht der Berechnungsreihenfolge (siehe Abschnitt 3).

## 2. Referenzierung

- Ein Ausdruck darf jeden `key` einer anderen Formel sowie jede Grunddaten-Variable per Namen referenzieren.
- Erlaubte Operatoren: `+ - * / ( )`, Vergleiche `> < >= <= ==`, Funktionen `min()`, `max()`, `round()`.
- Referenzen werden im Eingabefeld farblich hervorgehoben (bekannter `key` = blau, Grunddaten-Variable = grau, unbekannter Bezeichner = rot, siehe 4).
- Tippt man `@`, öffnet sich eine Autovervollständigung mit allen verfügbaren `key`s und Grunddaten-Variablen samt aktuellem Wert als Vorschau.

## 3. Automatische Reihenfolge

Kein manuelles Anordnen nötig. Beim Speichern einer Formel:

1. Bezeichner aus `expr` extrahieren (Tokenizer, kein Regex-Fallback).
2. Abhängigkeitsgraph aktualisieren (Kante: diese Formel → referenzierte Formel).
3. Topologische Sortierung bestimmt die interne Berechnungsreihenfolge.
4. Ergebnis fließt sofort in die Live-Vorschau (Abschnitt 5) aller betroffenen Formeln ein.

Die UI zeigt diese berechnete Reihenfolge optional als kompakte Kette an, z. B.:

```
wohnflaeche → baukosten_gesamt → gik → nettorendite
```

## 4. Validierung / Fehlerzustände

Jede Formelzeile hat einen Statuspunkt links vom `key`-Feld:

| Zustand | Farbe | Anzeige |
|---|---|---|
| Gültig | grün | Ergebniswert wird angezeigt |
| Unbekannte Referenz | rot | Tooltip: „`xyz` ist keine bekannte Variable oder Formel“ |
| Zyklische Referenz | rot, gesamte Kette markiert | Tooltip: „Zyklus: gik → nettorendite → gik“ |
| Syntaxfehler | orange | Tooltip mit Parser-Fehlermeldung, Position im Ausdruck unterstrichen |

Eine fehlerhafte Formel blockiert nur ihre eigenen Abhängigen, nicht das gesamte Modell — alle unabhängigen Formeln werden weiterhin berechnet und angezeigt.

## 5. Live-Vorschau

Rechts neben jedem `expr`-Feld erscheint der aktuell berechnete Wert inklusive Einheit, z. B.:

```
expr:  wohnflaeche * miete_m2 * 12 * (1 - leerstand_pct/100)     → 155.155 €
```

Der Wert aktualisiert sich bei jeder Änderung eines referenzierten Grundwerts, ohne dass die Formel selbst bearbeitet wird.

## 6. Abhängigkeits-Anzeige (pro Zeile)

Beim Hover oder Fokus auf eine Formelzeile werden zwei Listen eingeblendet:

- **Verwendet:** welche `key`s / Grunddaten in diese Formel einfließen
- **Wird verwendet von:** welche anderen Formeln diese Formel referenzieren

Damit ist vor jeder Änderung sichtbar, was sich stromabwärts mit ändert.

## 7. Zeilen-Aktionen

- **Hinzufügen:** neue leere Zeile am Ende, Fokus springt in `key`.
- **Duplizieren:** Kopie mit `_kopie`-Suffix im `key`, `expr` unverändert (muss danach umbenannt/angepasst werden, da `key` eindeutig sein muss).
- **Löschen:** nur möglich, wenn keine andere Formel diesen `key` referenziert; sonst Warnung mit Liste der betroffenen Formeln.

## 8. Import/Export

- **Export:** aktuelle Formelliste als JSON (`key`, `label`, `expr`, `unit`, `group`) — dient als Sicherung oder Vorlage für ein anderes Projekt.
- **Import:** JSON einlesen, Zyklenprüfung läuft automatisch vor der Übernahme; bei Zyklus wird der Import abgelehnt mit Angabe der betroffenen Kette.

## Offene Punkte

- Tokenizer-Wahl für Schritt 3.1 (Regex vs. echter Parser wie `jsep`) ist hier nicht festgelegt — beeinflusst, wie zuverlässig Funktionsnamen von Variablennamen unterschieden werden.
- Autovervollständigung (Abschnitt 2) und Abhängigkeits-Anzeige (Abschnitt 6) setzen denselben Graphen voraus wie die Berechnungsreihenfolge — sollten aus einer gemeinsamen Datenstruktur gespeist werden, nicht getrennt implementiert werden.