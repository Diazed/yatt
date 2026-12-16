# TODO & Feature-Ideen

## Bugs
- [x] **Time Entry Box**: Zeitanzeige neben der Tages-Progress-Bar aktualisiert sich nicht
- [x] **Zeiteintrag bearbeiten**: Sortierung aus den Einstellungen wird beim Bearbeiten eines Zeiteintrags nicht berücksichtigt
- [x] **Überschneidungsprüfung**: Erkennt nicht korrekt, wenn ein kompletter Task genau in eine freie Lücke passt
- [x] **Abwesenheitserkennung**: Verzögerung untersuchen und beheben (hat in der Mittagspause ca. 10 Minuten zu spät ausgelöst)
- [x] **Todo-Ansicht**: Beschreibung wird in der Markdown-Box im „Schreiben“-Modus statt im Ansichtsmodus angezeigt (sollte sich mit der Trennung von View- und Edit-Modus erledigen)
- [x] **Downtime-Dialoge**: Zeitanzeige ist statisch und die Startzeit der Pause „wandert“ (verschiebt sich nachträglich, wenn der Dialog länger offen bleibt)

## Zeiterfassung & Time Entries
- [x] Beim Bearbeiten eines Time Entrys auch den vorherigen und nachfolgenden Eintrag als Kontext anzeigen
- [x] Intuitiven Weg schaffen, um einen neuen Zeitblock gezielt irgendwo einzufügen (z. B. in Lücken zwischen Einträgen)
- [x] Verknüpfte Meetings oder Todos nachträglich zu einem Time Entry hinzufügen und daraus entfernen können
- [x] Mehr Drag-and-Drop-Unterstützung beim Editieren und Splitten von Time Entries (z. B. Zeiten/Blöcke verschieben)

## Abwesenheit & Pausen
- [x] In Dialogen (z. B. Abwesenheits-/Rückkehr-Dialog) anbieten, eine Abwesenheit als „Kaffeepause“ (zählt als Arbeitszeit) zu buchen, sofern sie unter 15 Minuten liegt – die Dauer (< 15 Min.) soll primär bestimmen, welche Optionen angeboten werden
- [x] Verhalten der Abwesenheitserkennung (und zugehöriger Dialoge) klären und sauber umsetzen, wenn der Pausenmodus bereits aktiv ist
- [x] Auch bei Pausen über 15 Minuten die Möglichkeit bieten, sie als valide Arbeitspause (zählt als Arbeitszeit) zu speichern, sodass der Nutzer die volle Kontrolle behält

## Todos & Board
- [x] Todo-Spalten mit Labels und Jira-Status unterstützen, die *nicht* automatisch angewendet werden
- [x] Bilder in TODOs allgemein unterstützen
- [x] Edit- und View-Modus bei TODOs trennen (Leseansicht vs. explizites Bearbeiten)
- [x] Update-Bubble anzeigen, wenn ein neuer ungelesener Kommentar o. Ä. vorhanden ist
- [x] Labels und Status einfach direkt im UI ändern können
- [x] In der ToDo-Listenansicht konfigurierbar machen, welche Status angezeigt und welche ausgeblendet werden

## GitLab & Jira Integration
- [x] Insecure-Verbindungen zu GitLab und Jira erlauben (z. B. selbstsignierte Zertifikate / HTTP)
- [x] Bilder aus GitLab (Issues/Kommentare) anzeigen
- [x] GitLab-Ticket-Kennung im Format `group/repo#111` mit einem Klick schnell kopierbar machen
- [x] Im Ticket auch die zugehörigen Commit-Infos anzeigen (analog zur Online-Ansicht)
- [x] Deutlich anzeigen, wenn ein ganzes GitLab-Issue als „Confidential“ markiert ist, und in diesem Fall den Confidential-Schalter bei Kommentaren ausblenden
- [x] Der Auto-Sync Intervall für GitLab und Jira ist aktuell unter dem "GitLab" Bereich aber ist eigentlich ja übergeordnet.

## Reporting
- [x] Reporting-Paging nach Zeitabschnitten (Tage / Woche / Monat)

## UI & UX
- [x] Wichtige Dialoge immer ganz oben / im Vordergrund anzeigen - Also wenn ich ein ticket vor meiner abwesenheit offen hatte soll der abwesenheits dialog da drüber liegen
