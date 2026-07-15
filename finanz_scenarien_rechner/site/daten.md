* Basis-Angaben
  * bgf(Brutto-Geschoss-Fläche)[$x m²]: 3.013
  * wohnflaeche(Wohnfläche)[$x m²]: 2.023


* Kostengruppe 100 - Grundstückskosten
  * nothing(Erbpacht zählt nicht): 0 €


* Kostengruppe 200 — Herrichten und Erschließen
  * strom(Stromanschluss)[$x €]: 45.000 - Netzanschluss inkl. Hausanschlusskosten
  * wasser(Wasseranschluss)[$x €]: 45.000
  * abwasser(Abwasseranschluss)[$x €]: 45.000
  * telefon(Telefonanschluss)[$x €]: 15.000
  * erdsonden(Erdsonden)[$x €]: 85.000
  * summe_kg200(Summe KG 200)[$x €] = strom + wasser + abwasser + telefon + erdsonden






* Kostengruppe 300/400 — Technik
  * quadratmeterkosten(Quadratmeterkosten von Frank)[$x €]: 1.490,72
  * preissteigerung_seit2023(Preissteigerung in %)[$x %]: 18
  * preissteigerung_seit2023_wert(Preissteigerung)[$x €] = (1 + preissteigerung_seit2023/100) * quadratmeterkosten
  * preissteigerung_holzbau(Holzbau)[$x %]: 6
  * preissteigerung_holzbau_wert(Holzbau)[$x €] = (1 + preissteigerung_holzbau/100) * preissteigerung_seit2023_wert
  * preissteigerung_kfw55_zu40(KfW 55 zu 40)[$x %]: 8
  * preissteigerung_kfw55_zu40_wert(KfW 55 zu 40)[$x €] = (1 + preissteigerung_kfw55_zu40/100) * preissteigerung_holzbau_wert
  * preissteigerung_qng(QNG)[$x %]: 4
  * preissteigerung_qng_wert(QNG)[$x €] = (1 + preissteigerung_qng/100) * preissteigerung_kfw55_zu40_wert
  * preissteigerung_puffer(Mittelwert zu Max-Wert)[$x %] = (-1 + 753 / 646) * 100
  * preissteigerung_puffer_wert(Mittelwert zu Max-Wert)[$x €] = (1 + preissteigerung_puffer/100) * preissteigerung_qng_wert
  * baukosten_gesamt(Baukosten gesamt)[$x €] = preissteigerung_qng_wert * bgf










* Kostengruppe 500 - Außenanlagen
  * flaeche(Außenfläche)[$x m²]: 1000
  * flaeche_euro(Preis pro qm)[$x €]: 300
  * flaeche_gesamt(Kosten für Fläche)[$x €] = flaeche * flaeche_euro



* Kostengruppe 600 - Einbauten / Ausstattung
  * nothing(nix): 0 €



* Kostengruppe 700 - Baunebenkosten
  * Architekt[$x €] =      nebenkosten_summe * 1/7
  * Statiker[$x €] =       nebenkosten_summe * 1/7
  * Prüfstatiker[$x €] =   nebenkosten_summe * 1/7
  * Fachingenieur[$x €] =  nebenkosten_summe * 1/7
  * Energieberater[$x €] = nebenkosten_summe * 1/7
  * Bodengutachter[$x €] = nebenkosten_summe * 1/7
  * Vermessung[$x €] =     nebenkosten_summe * 1/7
  * nebenkosten_summe(Summe der Nebenkosten Dienstleistungen)[$x €]: 1.516.602
  * bauantrag(Bauantrag)[$x €]: 50.000







* Optionaler
  * fertigkeller(Fertigkeller)[$x €]: 430.000
* Tiefgarage
  * stellplatz_anzahl(Stellplätze)[$x Stk.]: 17
  * stellplatz_preis(Preis pro Stellplatz)[$x €]: 40000
* stellplatz_kosten(Kosten)[$x €] = stellplatz_anzahl * stellplatz_preis





* Projektsteuerung
  * projektsteuerung(Projektsteuerung)[$x %]: 4
  * projektsteuerung_kosten(Kosten)[$x €] = projektsteuerung/100 * baukosten_gesamt



* Summen
  * gik(Gesamtinvestitionskosten)[$x €] = summe_kg200 + baukosten_gesamt + projektsteuerung_kosten + stellplatz_kosten + bauantrag + flaeche_gesamt + nebenkosten_summe






