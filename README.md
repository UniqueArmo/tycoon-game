# Erzhammer – Minen-Tycoon

Ein Handyspiel für den Browser (Hochformat, 3D-Isometrie). Läuft direkt über GitHub Pages:

**https://uniquearmo.github.io/tycoon-game/**

Auf dem Handy öffnen und über „Zum Home-Bildschirm“ (iOS: Teilen-Menü, Android: Browser-Menü)
als App installieren – danach startet es im Vollbild und läuft auch offline.

## So spielt es sich

1. **Hammerwerk** – Erzbrocken laufen übers Band, die Hämmer schlagen Erz heraus. Mit dem Geld
   kaufst du weitere Hämmer, mehr Tempo, Schlagkraft, Erzgehalt, dichtere Brocken und ein größeres Lager.
2. **Abbauhof** – unten auf „Zum Hof“. Mit dem Daumen (Joystick erscheint dort, wo du tippst)
   läufst du zum Erzhaufen und lädst auf.
3. **Brücke** – die Hängebrücke trägt nur **10 kg**. Wer mehr trägt, verliert die ganze Ladung im Fluss.
   Beim Aufladen stoppt der Arbeiter kurz genau am Limit – wer stehen bleibt, lädt weiter.
4. **Schmelzofen** – Erz in den Trichter, Barren kommen auf der Platte heraus.
5. **LKW** – Barren zum LKW tragen, bevor dem Fahrer die Geduld ausgeht (pünktlich = Trinkgeld).
6. **Geld einsammeln** und auf die runden **Ausbau-Felder** stellen: stabile Brücke (30 kg),
   Förderbänder, schnellere Maschinen, neues Gelände, Helfer.

## Ziele, Pausen und weitere Minen

- **Ziele** (oben links): eine Kette von Aufgaben mit Geldbelohnung – antippen, sobald eines geschafft ist.
  Jede Mine hat ihre eigene Zielkette.
- **Abwesenheit:** Mit Förderbändern und Helfern arbeitet die Mine mit 10 % Leistung weiter, auch wenn das Spiel zu ist
  (bis 2 Stunden, mit der „Nachtschicht“ aus dem Laden bis 8 Stunden).
- **Nächste Mine:** Ist im Hof alles gebaut und ausgebaut, geht es über das Menü in die nächste Mine.
  Jede Mine hat vier Verarbeitungsstufen, eigene Waren und eine eigene Landschaft:
  - **Erzmine:** Erz → Barren → Zahnräder → Motoren → Traktoren
  - **Kristallmine:** Kristalle → Edelsteine → Ringe → Kronen → Schatztruhen
  - **Dschungelmine:** Kupfererz → Drahtrollen → Platinen → Radios → Roboter

  Jede weitere Mine beginnt von vorn, kostet das Sechsfache und bringt das Vierfache; danach wiederholen sich
  die Minen in tieferen Lagen (II, III, …).

## Was es zu kaufen gibt

- 6 Ausbauten im Hammerwerk (21 Stufen)
- Ausbau-Felder im Hof (47 Stufen): Brücke, 3 Geländeerweiterungen, 4 Maschinen
  (in der Erzmine: Schmelzofen → Zahnradpresse → Motorenwerk → Traktorenwerk) mit je Tempo- und
  Förderband-Stufen, bis zu 4 Helfer
- Laden: Laufschuhe, Tragegestell, Flinke Hände, Verhandlungsgeschick, Trinkgeld, geduldige Fahrer,
  Geldbote, Nachtschicht, Werbung (endlos), Helfer-Kiepen, Helfer-Tempo, 8 Helmfarben

Der Spielstand wird automatisch im Browser gespeichert (Menü → „Spielstand löschen“ setzt zurück).

## Technik

Reines HTML/CSS/JavaScript ohne Build-Schritt; 3D mit [three.js](https://threejs.org) (r149, MIT,
liegt unter `vendor/`). `index.html` lässt sich auch direkt per Doppelklick öffnen.

| Datei | Inhalt |
| --- | --- |
| `js/config.js` | Balancing, Preise, Karte, Spielstand |
| `js/mill.js`, `js/world.js` | Spiellogik (Hammerwerk, Hof) |
| `js/r3d.js`, `js/mill3d.js`, `js/world3d.js` | 3D-Darstellung |
| `assets/models.js`, `js/models.js` | 3D-Modelle aus Blender und ihr Lader |
| `js/overlay.js`, `js/draw.js` | Beschriftungen und Symbole |
| `js/input.js`, `js/ui.js`, `js/audio.js`, `js/main.js` | Steuerung, Oberfläche, Ton, Spielschleife |

Am PC: Pfeiltasten oder WASD.

### 3D-Modelle (Blender)

Figuren, LKW, Maschinen, Hämmer, Waren, Felsen, Kakteen und Brücken werden per Skript in Blender gebaut
(`tools/blender/models.py`). Das Skript rechnet Kanten-Schattierung in die Farben ein und schreibt alles nach
`assets/models.js`; die fertige Szene liegt als `tools/blender/erzhammer-modelle.blend` daneben.

```
blender --background --factory-startup --python tools/blender/build.py          # Modelle neu bauen
blender tools/blender/erzhammer-modelle.blend --python tools/blender/open_view.py   # in Blender ansehen
```

`tools/viewer.html` zeigt einzelne Modelle im Browser so, wie das Spiel sie beleuchtet (`?m=kiln,press`).
Nach Änderungen an Modellen in `sw.js` die Cache-Nummer erhöhen.

### Test-Parameter (speichern nicht)

`?fresh=1` neuer Spielstand · `?stars=1` Kristallmine, `?stars=2` Dschungelmine · `?away=7200` Rückkehr nach 2 Stunden · `?demo=yard|mid|late|end` Beispielstände · `?ff=600` 600 Sekunden mit Test-Bot
vorspulen · `?bot=1` Bot spielt · `?money=5000` · `?view=mill|world` · `?open=shop|menu` · `?dbg=1` Zustandsausgabe
