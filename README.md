# Reader

Eine schlanke Bibliothek für Geschichten aus dem Netz, für eine Person.

- **Hinzufügen per Link**: Link zu einer Geschichte oder einem Kapitel einfügen (oder am Handy über „Teilen → Reader“).
- **Lesestand**: Kapitel und Seite, „Weiterlesen“ öffnet genau dort. Ein Kapitel-Link beim Hinzufügen setzt den Lesestand gleich mit.
- **Tags**: die Tags der Seite und eigene Tags, nach beiden filtern.
- **Bewertung und Favoriten**, Status (Lese ich, Geplant, Pausiert, Fertig, Abgebrochen), Notizen.
- **Neue Kapitel** werden markiert, sobald der Update-Check sie gefunden hat.
- **PC und Handy**: als App installierbar, Synchronisation über ein eigenes privates GitHub-Repository. Repository und Zugangsschlüssel bleiben im Browser des jeweiligen Geräts.

Die App selbst kennt keine Seiten und liest keine fremden Seiten. Titel, Tags und Kapitel kommen aus der Datei `reader/infos.json` im privaten Daten-Repository, die dort ein eigener Update-Check schreibt.

## Entwicklung

```
npm install
npm run dev      # lokal starten
npm test         # Tests
npm run build    # Produktionsstand in dist/
```
