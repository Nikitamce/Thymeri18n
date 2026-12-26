<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md) · [Italiano](README.it.md) · [日本語](README.ja.md)

</div>

# Thymer i18n

Community-Übersetzungen der Thymer-Arbeitsbereichsoberfläche. Englisch ist die Standardsprache und dient als Ersatz für fehlende Übersetzungen. Die Sprachauswahl wird auf dem aktuellen Gerät gespeichert.

**Abdeckung**: Die Wörterbücher in Version 1.4.1 decken alle 3.948 Schlüssel des englischen Stands im Repository ab: 3.775 für den Editor und 173 für die Desktop-App. Texte aus späteren Thymer-Updates sind darin nicht enthalten. Version 1.4.1 übersetzt maschinell übersetzte Texte in vereinfachtem Chinesisch, Französisch und Bengalisch neu und vereinheitlicht die Terminologie.

## Über einen Link installieren

1. Öffne deinen Thymer-Arbeitsbereich und drücke **Ctrl+P** (unter macOS **Cmd+P**).
2. Suche nach **Plugins** und wähle **Add plugin → Install from URL**.
3. Füge den Manifest-Link ein:

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. Klicke auf **Load Plugin** und anschließend auf **Open Draft → Preview → Save**.

Zum Aktualisieren wähle im Bereich **Plugins** den Punkt **Check for updates**, dann **Update → Open Draft → Preview → Save**.

## Sprache auswählen

Öffne das Profilmenü oben links, wähle **Settings** und anschließend **Interface language** oben in der Seitenleiste der Einstellungen.

![Einstellungen über das Profilmenü öffnen](docs/images/open-settings.png)

![Sprache in den Einstellungen auswählen](docs/images/select-language.png)

Das Plugin übersetzt die Oberfläche im Arbeitsbereich. Anmeldebildschirm, Betriebssystemmenüs und Notizinhalte werden nicht übersetzt.

## Mitübersetzen

Pull Requests für neue Sprachen und Korrekturen sind willkommen. Ändere weder englische Schlüssel noch Platzhalter oder Tastenkürzel. Richte deinen Pull Request an den Branch `plugin`. Weitere Informationen stehen im [Beitragsleitfaden](CONTRIBUTING.md).
