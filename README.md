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

## Was es zu kaufen gibt

- 6 Ausbauten im Hammerwerk (21 Stufen)
- Ausbau-Felder im Hof: Brücke, 2 Geländeerweiterungen, 3 Maschinen
  (Schmelzofen → Zahnradpresse → Motorenwerk) mit je Tempo- und Förderband-Stufen, bis zu 4 Helfer
- Laden: Laufschuhe, Tragegestell, Flinke Hände, Verhandlungsgeschick, Trinkgeld, geduldige Fahrer,
  Geldbote, Werbung (endlos), Helfer-Kiepen, Helfer-Tempo, 8 Helmfarben

Der Spielstand wird automatisch im Browser gespeichert (Menü → „Spielstand löschen“ setzt zurück).

## Technik

Reines HTML/CSS/JavaScript ohne Build-Schritt; 3D mit [three.js](https://threejs.org) (r149, MIT,
liegt unter `vendor/`). `index.html` lässt sich auch direkt per Doppelklick öffnen.

| Datei | Inhalt |
| --- | --- |
| `js/config.js` | Balancing, Preise, Karte, Spielstand |
| `js/mill.js`, `js/world.js` | Spiellogik (Hammerwerk, Hof) |
| `js/r3d.js`, `js/mill3d.js`, `js/world3d.js` | 3D-Darstellung |
| `js/overlay.js`, `js/draw.js` | Beschriftungen und Symbole |
| `js/input.js`, `js/ui.js`, `js/audio.js`, `js/main.js` | Steuerung, Oberfläche, Ton, Spielschleife |

Am PC: Pfeiltasten oder WASD.

### Test-Parameter (speichern nicht)

`?fresh=1` neuer Spielstand · `?demo=yard|mid|late` Beispielstände · `?ff=600` 600 Sekunden mit Test-Bot
vorspulen · `?bot=1` Bot spielt · `?money=5000` · `?view=mill|world` · `?open=shop|menu` · `?dbg=1` Zustandsausgabe
