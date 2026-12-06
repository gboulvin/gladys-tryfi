# TryFi

TryFi-GPS-Hundehalsbänder: Standort, Akku, Aktivität, Verloren-Modus

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **TryFi** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres TryFi-Kontos ein (das der Mobil-App). Mit **Verbindung testen** prüfen Sie die Angaben, danach speichern Sie.

- **Aktualisierungsintervall**: wie oft die TryFi-Cloud gelesen wird (standardmäßig 120 s, mindestens eine Minute). Gladys fragt jede Minute ab, die Integration überspringt die Abfragen dazwischen.
- **Schwelle für schwachen Akku**: der Wert (standardmäßig 20 %), unter dem der Auslöser _Akku schwach_ startet.

Die Integration arbeitet über die TryFi-Cloud: TryFi bietet keine lokale API, daher ist eine Internetverbindung nötig. Ihr Passwort wird von Gladys gespeichert und nur an TryFi gesendet.

## Geräte

Starten Sie eine **Erkennung**: Jeder Hund mit Halsband erscheint als Gerät namens _Name (TryFi)_. Funktionen: Akku, Laden, Verloren-Modus (Schalter), Halsbandlicht (Schalter), Breitengrad, Längengrad, beim Spaziergang, Ort, Schritte heute, Strecke heute (m) und Schlaf heute (s). Breiten- und Längengrad sind getrennte Funktionen, nutzbar in einer Szene oder auf einer Karte. Ein Wert, den TryFi nicht meldet (etwa das Laden bei einem V2-Halsband), wird nicht veröffentlicht.

## Szenen und Dashboards

**Auslöser**: _Verloren-Modus geändert_, _Aktivität geändert_ (Spaziergang oder Ruhe, mit Ort) und _Akku schwach_. Sie starten einmal pro Änderung, nie bei jedem Lesen, und liefern den Hundenamen als Variable.

**Aktionen**: _Verloren-Modus einstellen_, _Halsbandlicht einstellen_ und _Halsbänder aktualisieren_. Eine Aktion löst nie einen Auslöser aus, eine Szene kann sich also nicht selbst in einer Schleife starten.

**Dashboard**: Fügen Sie das Widget _Hundehalsband_ hinzu und wählen Sie das Halsband in den Einstellungen. Es zeigt Akku und Schritte live, dazu Aktivität, Ort, Verbindung und Verloren-Modus, mit zwei Schaltflächen: Verloren-Modus (mit Bestätigung) und Halsbandlicht.

## Grenzen

Die Position stammt aus der letzten Meldung des Halsbands: Sie wird alle paar Minuten aktualisiert, im Verloren-Modus viel häufiger. Die Integration steht in keiner Verbindung zu TryFi.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-tryfi/issues).
