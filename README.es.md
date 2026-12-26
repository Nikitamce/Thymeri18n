<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Traducciones comunitarias de la interfaz del espacio de trabajo de Thymer. El inglés es el idioma predeterminado y se usa como alternativa cuando falta una traducción. El idioma elegido se guarda en el dispositivo actual.

**Cobertura**: Los diccionarios de la versión 1.4.1 incluyen las 3.948 claves del catálogo inglés del repositorio: 3.775 del editor y 173 de la aplicación de escritorio. Los textos de futuras actualizaciones de Thymer no se incluyen en este recuento. La versión 1.4.1 vuelve a traducir los textos en chino simplificado, francés y bengalí que procedían de traducción automática y unifica su terminología.

## Instalar desde un enlace

1. Abre tu espacio de trabajo de Thymer y pulsa **Ctrl+P** (**Cmd+P** en macOS).
2. Busca **Plugins** y selecciona **Add plugin → Install from URL**.
3. Pega el enlace del manifiesto:

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. Pulsa **Load Plugin** y después **Open Draft → Preview → Save**.

Para actualizar, selecciona **Check for updates** en **Plugins** y después **Update → Open Draft → Preview → Save**.

## Elegir idioma

Abre el menú de perfil en la esquina superior izquierda, selecciona **Settings** y elige el idioma en **Interface language**, en la parte superior de la barra de ajustes.

![Abrir ajustes desde el perfil](docs/images/open-settings.png)

![Elegir idioma en los ajustes](docs/images/select-language.png)

El plugin traduce el texto de la interfaz dentro del espacio de trabajo. No traduce la pantalla de inicio de sesión, los menús del sistema ni el contenido de las notas.

## Colaborar

Se aceptan pull requests con nuevos idiomas y correcciones. Conserva exactamente las claves inglesas, los marcadores y los atajos. Dirige tu pull request a la rama `plugin`. Consulta la [guía para colaboradores](CONTRIBUTING.md).
