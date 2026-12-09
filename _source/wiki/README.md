# D&D Kampagnen-Wiki – Anleitung

Dieses Archiv enthält das digitalisierte Nachschlagewerk zu unserer D&D-Kampagne,
aufgebaut aus handschriftlichen Session-Notizen. Ziel: ein durchsuchbares
Nachschlagewerk für Charaktere, Orte, Gottheiten, Fraktionen etc., das später auch
als Wiki-Webseite für die Mitspieler bereitgestellt wird (nur Lesezugriff für sie).

## Wie geht's weiter? (Anweisung für den neuen Chat)

**An Claude:** Bitte entpacke dieses ZIP nach `/home/claude/wiki/` und lies dieses
README vollständig, bevor du weitermachst. Halte dich an die unten beschriebenen
Konventionen. Der Mensch wird dir als Nächstes eine neue Session-Notiz schicken (als
Text oder Datei) – verarbeite sie nach dem etablierten Muster.

**An mich (den Menschen):** Einfach dieses ZIP hochladen und schreiben z.B.
"Hier ist der Stand aus dem letzten Chat, bitte entpacken – als Nächstes kommt Session
X." Danach kannst du direkt die nächste Session-Notiz schicken.

## Ordnerstruktur

```
wiki/
├── characters/   Spielercharaktere (die Gruppe)
├── npcs/         Nicht-Spieler-Charaktere
├── factions/     Fraktionen, Familien, politische Gruppen
├── places/       Orte (Städte, Regionen, Gebäude)
├── geography/    Geografische Merkmale (Flüsse, Gebirge etc.)
├── deities/      Gottheiten
├── creatures/    Monster/Kreaturen (keine NPCs im eigentlichen Sinn)
├── items/        Gegenstände, Ausrüstung, besondere Objekte
├── lore/         Hintergrundgeschichte, Mythologie, Rätsel, Dokumente
├── calendar/     Kalender, Wochentage, Monate, Feste
├── quests/       Aktive/abgeschlossene Aufträge (auch persönliche Charakter-Quests)
├── sources/      In-World-Autoren/Quellen (für Zitate)
└── timeline/     Eine Datei pro Session (session-01.md, session-02.md, ...)
```

## Format eines Eintrags

Jede Datei hat ein einheitliches Muster:

```markdown
---
name: Kanonischer Name
aliases: [Andere Schreibweisen, Spitznamen]
category: z.B. NPC, Ort (Stadt), Gottheit, Quest (aktiv)
tags: [Stichworte, Session-Nummern, Themen]
quelle: session_X; session_Y; weltwissen (DM-Hintergrund)
---

# Kanonischer Name
Fliesstext, in Abschnitte (##) gegliedert nach Sessions/Themen, wenn der Eintrag über
mehrere Sessions wächst.
```

## Wichtige Konventionen

1. **Verlinkung:** Einträge referenzieren sich gegenseitig mit
   `[[dateiname-ohne-endung|Anzeigename]]`, z.B. `[[gigron|Gigron]]`. Der
   `dateiname-ohne-endung` entspricht immer dem Dateinamen ohne `.md`.

2. **Namensvarianten (wichtig!):** Der Mensch schreibt frei nach Gehör mit, dadurch
   entstehen Schreibvarianten (z.B. Kermon/Karson Flintvale, Ocirin/Ocilin/Ozilin,
   Mitrom/Mitron). Vorgehen: einen **kanonischen Namen** wählen (meist die häufigste
   oder eindeutigste Schreibweise), alle anderen Varianten unter `aliases:` im
   Frontmatter eintragen, und im Fliesstext mit einem ⚠️-Hinweis kurz erklären, dass es
   sich um dieselbe Figur/Gottheit handelt. Bei echter Unsicherheit (könnten zwei
   verschiedene Figuren sein) lieber kurz nachfragen statt zu raten.

3. **Unbenannte NPCs:** Falls ein NPC noch keinen Namen hat, Dateiname und
   `category: NPC (unbenannt)` verwenden, z.B. `unbekannte-frau-ocirin.md`. Sobald ein
   Name bekannt wird, Datei umbenennen/Inhalt entsprechend aktualisieren und alte
   Verlinkungen anpassen.

4. **Timeline-Einträge:** Pro Session eine Datei in `timeline/`, mit Ingame-Datum,
   Kurzzusammenfassung in chronologischer Reihenfolge, und Listen "Neue Einträge aus
   dieser Session" / "Aktualisierte Einträge" (mit Links) am Ende. Das macht
   nachvollziehbar, wann welche Info dazukam.

5. **Quests:** Sowohl Gruppen-Quests als auch persönliche Charakter-Quests (z.B.
   Zagron/Sakrons Rache, Theos Kloster-Mission) bekommen eigene Dateien in `quests/`
   mit einem `status:`-Feld im Frontmatter (aktiv/abgeschlossen/bevorstehend), das bei
   Fortschritt aktualisiert wird.

6. **Rohnotizen-Format:** Der Mensch tippt seine handschriftlichen Notizen ab und
   nutzt dabei Einrückungen (Tabs oder `-`/`*`-Listen), um Detailtiefe darzustellen.
   Das entsprechend als Hierarchie lesen.

7. **Ungeklärte/offene Fäden:** Wenn etwas unklar bleibt (z.B. Bedeutung eines
   Gegenstands, Identität einer Person), das explizit so im Eintrag vermerken (z.B.
   "Domäne unklar/unbestätigt", "Name noch nicht bekannt") statt zu spekulieren, als
   wäre es gesichert.

8. **Copyright/Stil:** Reine Zusammenfassung und Strukturierung der eigenen
   Kampagnennotizen des Nutzers – keine Drittquellen involviert.

## Bisheriger Stand (zuletzt aktualisiert)

- Sessions verarbeitet: 1–38 (Sessions 5–9 und 12–14 kamen als gemeinsame
  Notiz-Dokumente, siehe [[timeline/session-05-09|Sessions 5–9]] und
  [[timeline/session-12-14|Session 12-14]])
- ca. 300 Einträge über alle Kategorien
- Ausgangsbasis: eine Weltwissen-Datei (DM-Hintergrund) + Session-Notizen 1–4, 10–38
  (einzeln) sowie 5–9 und 12–14 (als Sammel-Dokumente) – alle in `../session-logs/`
- **Korrekturen (8.12.2026):** Endrae ist **nicht** Dal'Orien, sondern eine der drei
  Urgottheiten (gab Gefühle, machte Magie möglich). Zagron und Sakron haben jetzt
  getrennte Einträge (`characters/zagron.md`, `characters/sakron.md`).
- **Session 35:** Tarask Maw – Stadt in den Rippen eines Taraskenskeletts (Zeitalter der
  Titanen). Darkway "Der dunkle Schasskur" (Besitzer Ischkar): Virtuoso ist zu stark,
  nur kleiner Vorsprung möglich. Führer Gin (verwandelt sich in drei Goblins G, I, N)
  bringt die Gruppe per Wüstenschiff in die Wüste.
- **Session 36–37:** Pyramide Nisdreth (eine von fünf schwebenden Pyramiden):
  Hieroglyphen steuern alles, Geister aus dem Zeitalter der Titanen, Geist Aslif, der
  Pharao ("die Sonne"), Urteil des Ushabti-Wächters über alle Gruppenmitglieder.
  ⚠️ Zagron stirbt künftig sofort bei 0 TP. Virtuoso verfolgt die Gruppe; in der
  Zeltstadt wird Jaya zu **Breya Black**, Chefin des erfundenen **Haus Black**.
- **Session 38:** Ishmara (Haus Simestra), Oger Little One begleitet die Gruppe nach
  Narassi (Gesellschaft, Sprache, Kontakte). Virtuosos Schneeglocke und Gegen-Falle.
  Ankunft in Narassi am 28. Ongandur, Gasthaus Quasarim in den Hängenden Gärten.
- **Session 34:** Die Gruppe trifft in der Taverne Zauberkranz Eric und seine Bekannte
  Selene (Sirene, Titel "Asheyliss"), die von Narassi als Matriarchat erzählt. Auf der
  anschliessenden Reise nach Narassi geraten sie in eine Illusion, finden die Leiche
  von Ilmar an ihrem Anker sowie Warn-Zettel vom gelben Auge, und werden vom
  Metallpfeil-Assassinen Virtuoso angegriffen (Sakron getroffen). Die Gruppe steuert
  daraufhin die gesetzlose Stadt Tarask Maw an, wo es laut Mali einen hilfreichen
  Darkway gibt.
- ⚠️ **Grosse Lore-Session 33:** Kessbano (Erzmagierin der Nekromantie) enthüllt den
  vollen **Götterkrieg**: Mitrom/Muvena gegen Ocirin/Sinarin, den Ursprung der
  Schatteninsel und dass **Karit (das gelbe Auge) ein Seelenschlund ist**, der dort
  seit dem Krieg haust. Ausserdem grosse Enthüllungen zu **Vasilis** Herkunft
  (Student der Universität Grandis, aktuell auf einem Spezialsemester – seine
  "Revolution" ist im Kern eine Semesterarbeit) und zu **Haldir** (stabilisierte einst
  das Feyrealm-Portal der Eladrin – deutlich älter/bedeutender als bisher gedacht).
  Neuer Verdacht: Farmenor könnte Mitschuld am Fleros-Desaster tragen. Die
  Geheimorganisation, der Zagron angehört, betreibt ein Tavernen-Netzwerk namens
  "Darkways". Grosse Eladrin-Geschichte: vier Jahreszeiten-Königreiche, Jaya sollte
  einen Sohn der Sommer-Königsfamilie Soren heiraten – deshalb ihre Flucht.
- **Session 29:** Die Gruppe begegnet in einer Kuppel am dritten (violetten)
  Monolithen allen acht Göttern des mandurischen Glaubens. ⚠️ Rätselhafte
  Herkunfts-Antwort für Vasili: "Molovon von Echira, dem violetten Stern".
- **Session 30:** Bryvelil wird mit ihren Wölfen (Spektralwölfe) versöhnt und
  verwandelt sich zurück in ihre wahre Gestalt: die Wächterin des Frühlings – nicht
  mehr untot. Die Gruppe besiegt Lord Notulg; grosses offenes Rätsel: Abyss-Kreaturen
  zersetzen sich nicht mehr.
- **Session 31:** Befragte Leichen aus Notulgs Magen bestätigen eine laufende
  Abyss-Invasion. Erklärungsansatz für die Nicht-Verwesung: Der Abyss rückt näher an
  diese Welt heran.
- **Session 32:** Brofrir ist gestorben, neuer Anführer Jassgor der Träumende. Ein
  totes Kind identifiziert sich per *Speak with the Dead* selbst als "Notulg"
  (ungelöst). Die Gruppe findet eine Blume aus wahrem Eis und kehrt zu Farmenor
  zurück – der beiläufig enthüllt, dass auch Vasili von einer magischen Blutlinie
  abstammt. Neuer Rechercheauftrag: Jayas Stammbaum finden.
- **Session 33:** Siehe oben (Kessbano/Götterkrieg/Karit, Vasilis und Haldirs
  Herkunft, Darkways, Eladrin-Geschichte).
- Gruppenname geändert (Session 19): "Ehrlich und Gefährlich" → **"Bad Habbits"**
- Wichtig: **"Der Orden" (Krachs Erwähnung, Session 18) und die
  "Geheimorganisation (Zagron)" (Session 20, jetzt bekannt als Betreiberin des
  "Darkways"-Tavernen-Netzwerks) sind zwei separate, nicht bestätigt zusammenhängende
  Fraktionen** – nicht verwechseln (siehe jeweilige Einträge)
- Wichtig: **In Session 29 wurde eine Frage/Antwort am Monolithen zunächst
  fälschlicherweise nicht eindeutig zugeordnet** – korrigiert in Session 30: Die
  Ich-Perspektive in den Rohnotizen bezieht sich auf **Vasilis Spieler** (siehe
  [[characters/vasili|Vasili]], als "dein Charakter" markiert)
- Wichtig: **Grandis (Hauptstadt) und Galandor (Vorstadt von Franorien mit der
  Pelandril-Akademie) sind zwei unterschiedliche Orte** – nicht verwechseln (siehe
  jeweilige Einträge)

## Website bauen
Die Website (HTML-Seiten, Startseite, Suchindex) wird aus diesen Markdown-Dateien
erzeugt: im Projektordner `node _source/build.mjs` ausführen. Nie die HTML-Dateien
direkt bearbeiten – Änderungen immer hier im Markdown machen. Bilder liegen im Ordner
`images/` der Website und werden mit `![Beschreibung](../images/datei.jpeg)` eingebunden.
In Tabellen muss der `|` in Links als `\|` geschrieben werden, z.B. `[[zagron\|Zagron]]`.

## Nächster Schritt / Ausblick

Sobald genug Sessions gesammelt sind, soll daraus eine durchsuchbare Wiki-Webseite
gebaut werden (nur Lesezugriff für die Mitspieler, der Ersteller pflegt weiterhin
alleine). Bis dahin: einfach immer weitere Session-Notizen einspeisen, ZIP am Ende
jeder Chat-Sitzung neu exportieren.
