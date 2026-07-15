* Kostengruppe 200 — Herrichten und Erschließen
  * strom(Stromanschluss): 45.000 € - Netzanschluss inkl. Hausanschlusskosten
  * wasser(Wasseranschluss): 45.000 €
  * abwasser(Abwasseranschluss): 45.000 €
  * telefon(Telefonanschluss): 15.000 €
  * erdsonden(Erdsonden): 85.000 €
  * summe_kg200(Summe KG 200) = strom + wasser + abwasser + telefon + erdsonden

* Kostengruppe 300 — Bauwerk
  * wohnflaeche(Wohnfläche): 1.200
  * baukosten_m2(Baukosten pro m²): 2.200 €
  * baunebenkosten_pct(Baunebenkosten in %): 15
  * baukosten_gesamt(Baukosten gesamt) = wohnflaeche * baukosten_m2 * (1 + baunebenkosten_pct/100)

* Summen
  * gik(Gesamtinvestitionskosten) = summe_kg200 + baukosten_gesamt
