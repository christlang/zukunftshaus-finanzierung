
* Basis-Angaben
  * bgf(Brutto-Geschoss-Fläche)[$x m²]: 3.013
  * wohnflaeche(Wohnfläche)[$x m²]: 2.023

# Baukosten = gik

* Kostengruppe 100 - Grundstückskosten = nothing_100
  * nothing_100(Erbpacht zählt nicht)[$x €]: 0 €


* Kostengruppe 200 — Herrichten und Erschließen = summe_kg200
  * strom(Stromanschluss)[$x €]: 45.000 - Netzanschluss inkl. Hausanschlusskosten
  * wasser(Wasseranschluss)[$x €]: 45.000
  * abwasser(Abwasseranschluss)[$x €]: 45.000
  * telefon(Telefonanschluss)[$x €]: 15.000
  * erdsonden(Erdsonden)[$x €]: 85.000
  * summe_kg200(Summe KG 200)[$x.0 €] = strom + wasser + abwasser + telefon + erdsonden






* Kostengruppe 300/400 — Technik = baukosten_gesamt
  * quadratmeterkosten(Quadratmeterkosten von Frank)[$x.0 €]: 1.490,72
  * preissteigerung_seit2023(Preissteigerung in %)[$x %]: 18
  * preissteigerung_seit2023_wert(Preissteigerung)[$x.0 €] = (1 + preissteigerung_seit2023/100) * quadratmeterkosten
  * preissteigerung_holzbau(Holzbau)[$x %]: 6
  * preissteigerung_holzbau_wert(Holzbau)[$x.0 €] = (1 + preissteigerung_holzbau/100) * preissteigerung_seit2023_wert
  * preissteigerung_kfw55_zu40(KfW 55 zu 40)[$x %]: 8
  * preissteigerung_kfw55_zu40_wert(KfW 55 zu 40)[$x.0 €] = (1 + preissteigerung_kfw55_zu40/100) * preissteigerung_holzbau_wert
  * preissteigerung_qng(QNG)[$x %]: 4
  * preissteigerung_qng_wert(QNG)[$x.0 €] = (1 + preissteigerung_qng/100) * preissteigerung_kfw55_zu40_wert
  * preissteigerung_puffer(Mittelwert zu Max-Wert)[$x.0 %] = (-1 + 753 / 646) * 100
  * preissteigerung_puffer_wert(Mittelwert zu Max-Wert)[$x €] = (1 + preissteigerung_puffer/100) * preissteigerung_qng_wert
  * baukosten_gesamt(Baukosten gesamt)[$x.0 €] = preissteigerung_qng_wert * bgf










* Kostengruppe 500 - Außenanlagen = flaeche_gesamt
  * flaeche(Außenfläche)[$x m²]: 1000
  * flaeche_euro(Preis pro qm)[$x €]: 300
  * flaeche_gesamt(Kosten für Fläche)[$x €] = flaeche * flaeche_euro



* Kostengruppe 600 - Einbauten / Ausstattung = nothing_600
  * nothing_600(nix): 0 €



* Kostengruppe 700 - Baunebenkosten = nebenkosten_summe
  * Architekt[$x.0 €] =      nebenkosten_summe * 1/7
  * Statiker[$x.0 €] =       nebenkosten_summe * 1/7
  * Prüfstatiker[$x.0 €] =   nebenkosten_summe * 1/7
  * Fachingenieur[$x.0 €] =  nebenkosten_summe * 1/7
  * Energieberater[$x.0 €] = nebenkosten_summe * 1/7
  * Bodengutachter[$x.0 €] = nebenkosten_summe * 1/7
  * Vermessung[$x.0 €] =     nebenkosten_summe * 1/7
  * nebenkosten_summe_dienstleistung(Summe der Nebenkosten Dienstleistungen)[$x.0 €]: 1.516.602
  * bauantrag(Bauantrag)[$x.0 €]: 50.000
  * nebenkosten_summe(Baunebenkosten)[$x.0 €]= nebenkosten_summe_dienstleistung + bauantrag






* Optional - opt. = fertigkeller
  * fertigkeller(Fertigkeller)[$x €]: 430.000
* Tiefgarage - TG = stellplatz_kosten
  * stellplatz_anzahl(Stellplätze)[$x Stk.]: 17
  * stellplatz_preis(Preis pro Stellplatz)[$x €]: 40000
  * stellplatz_kosten(Kosten)[$x €] = stellplatz_anzahl * stellplatz_preis





* Projektsteuerung - = projektsteuerung_kosten
  * projektsteuerung(Projektsteuerung)[$x %]: 4
  * projektsteuerung_kosten(Kosten)[$x.0 €] = projektsteuerung/100 * baukosten_gesamt



* Summen -  = gik
  * gik(Gesamtinvestitionskosten)[$x.0 €] = summe_kg200 + baukosten_gesamt + projektsteuerung_kosten + stellplatz_kosten + bauantrag + flaeche_gesamt + nebenkosten_summe






