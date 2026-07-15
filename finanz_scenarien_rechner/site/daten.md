* Basis-Angaben
  * bgf(Brutto-Geschoss-Fläche): 3.013
  * wohnflaeche(Wohnfläche): 2.023


* Kostengruppe 100 - Grundstückskosten
  * nothing(Erbpacht zählt nicht): 0 €


* Kostengruppe 200 — Herrichten und Erschließen
  * strom(Stromanschluss): 45.000 € - Netzanschluss inkl. Hausanschlusskosten
  * wasser(Wasseranschluss): 45.000 €
  * abwasser(Abwasseranschluss): 45.000 €
  * telefon(Telefonanschluss): 15.000 €
  * erdsonden(Erdsonden): 85.000 €
  * summe_kg200(Summe KG 200) = strom + wasser + abwasser + telefon + erdsonden






* Kostengruppe 300/400 — Technik
  * quadratmeterkosten(Quadratmeterkosten von Frank): 1.490,72 €
  * preissteigerung_seit2023(Preissteigerung in %): 18
  * preissteigerung_seit2023_wert(Preissteigerung) = (1 + preissteigerung_seit2023/100) * quadratmeterkosten
  * preissteigerung_holzbau(Holzbau): 6
  * preissteigerung_holzbau_wert(Holzbau) = (1 + preissteigerung_holzbau/100) * preissteigerung_seit2023_wert
  * preissteigerung_kfw55_zu40(KfW 55 zu 40): 8
  * preissteigerung_kfw55_zu40_wert(KfW 55 zu 40) = (1 + preissteigerung_kfw55_zu40/100) * preissteigerung_holzbau_wert
  * preissteigerung_qng(QNG): 4
  * preissteigerung_qng_wert(QNG) = (1 + preissteigerung_qng/100) * preissteigerung_kfw55_zu40_wert
  * preissteigerung_puffer(Mittelwert zu Max-Wert) = (-1 + 753 / 646) * 100
  * preissteigerung_puffer_wert(Mittelwert zu Max-Wert) = (1 + preissteigerung_puffer/100) * preissteigerung_qng_wert
  * baukosten_gesamt(Baukosten gesamt) = preissteigerung_qng_wert * bgf










* Kostengruppe 500 - Außenanlagen
  * flaeche(Außenfläche): 1000
  * flaeche_euro(Preis pro qm): 300
  * flaeche_gesamt(Kosten für Fläche) = flaeche * flaeche_euro



* Kostengruppe 600 - Einbauten / Ausstattung
  * nothing(nix): 0 €



* Kostengruppe 700 - Baunebenkosten
  * Architekt =      nebenkosten_summe * 1/7
  * Statiker =       nebenkosten_summe * 1/7
  * Prüfstatiker =   nebenkosten_summe * 1/7
  * Fachingenieur =  nebenkosten_summe * 1/7
  * Energieberater = nebenkosten_summe * 1/7
  * Bodengutachter = nebenkosten_summe * 1/7
  * Vermessung =     nebenkosten_summe * 1/7
  * nebenkosten_summe(Summe der Nebenkosten Dienstleistungen): 1.516.602
  * bauantrag(Bauantrag): 50.000







* Optionaler
  * fertigkeller(Fertigkeller): 430.000
* Tiefgarage
  * stellplatz_anzahl(Stellplätze): 17
  * stellplatz_preis(Preis pro Stellplatz): 40000





* stellplatz_kosten(Kosten) = stellplatz_anzahl * stellplatz_preis
* Projektsteuerung
  * projektsteuerung(Projektsteuerung): 4
  * projektsteuerung_kosten(Kosten) = projektsteuerung/100 * baukosten_gesamt



* Summen
  * gik(Gesamtinvestitionskosten) = summe_kg200 + baukosten_gesamt + projektsteuerung_kosten + stellplatz_kosten + bauantrag + flaeche_gesamt + nebenkosten_summe






