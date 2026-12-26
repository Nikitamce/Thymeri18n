<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Traductions communautaires de l’interface de l’espace de travail Thymer. L’anglais est la langue par défaut et remplace toute traduction manquante. Le choix de langue est enregistré sur l’appareil utilisé.

**Couverture**: Les dictionnaires de la version 1.4.1 couvrent les 3 948 clés du catalogue anglais de ce dépôt : 3 775 pour l’éditeur et 173 pour l’application de bureau. Les textes ajoutés par de futures mises à jour de Thymer ne sont pas inclus dans ce total. La version 1.4.1 retraduit les textes en chinois simplifié, en français et en bengali issus de la traduction automatique et harmonise leur terminologie.

## Installation depuis un lien

1. Ouvrez votre espace de travail Thymer et appuyez sur **Ctrl+P** (**Cmd+P** sur macOS).
2. Recherchez **Plugins**, puis choisissez **Add plugin → Install from URL**.
3. Collez le lien du manifeste :

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. Cliquez sur **Load Plugin**, puis sur **Open Draft → Preview → Save**.

Pour mettre à jour le plugin, choisissez **Check for updates** dans **Plugins**, puis **Update → Open Draft → Preview → Save**.

## Choisir une langue

Ouvrez le menu du profil en haut à gauche, sélectionnez **Settings**, puis choisissez une langue dans **Interface language**, en haut des paramètres.

![Ouvrir les paramètres depuis le profil](docs/images/open-settings.png)

![Choisir une langue dans les paramètres](docs/images/select-language.png)

Le plugin traduit l’interface de l’espace de travail, mais pas l’écran de connexion, les menus du système ni le contenu des notes.

## Contribuer

Les pull requests pour ajouter une langue ou corriger une traduction sont les bienvenues. Gardez les clés anglaises, les variables et les raccourcis inchangés. Ciblez la branche `plugin`. Consultez le [guide des contributions](CONTRIBUTING.md).
