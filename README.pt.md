<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Traduções comunitárias da interface do espaço de trabalho Thymer. O inglês é o idioma padrão e é usado quando falta uma tradução. A escolha do idioma fica salva no dispositivo atual.

**Cobertura**: Os dicionários da versão 1.4.1 incluem todas as 3.948 chaves do catálogo em inglês do repositório: 3.775 do editor e 173 do aplicativo para desktop. Textos de atualizações futuras do Thymer não entram nessa contagem. A versão 1.4.1 retraduz os textos em chinês simplificado, francês e bengali que vinham de tradução automática e padroniza a terminologia.

## Instalar por link

1. Abra seu espaço de trabalho Thymer e pressione **Ctrl+P** (**Cmd+P** no macOS).
2. Procure **Plugins** e escolha **Add plugin → Install from URL**.
3. Cole o link do manifesto:

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. Clique em **Load Plugin** e depois em **Open Draft → Preview → Save**.

Para atualizar, selecione **Check for updates** no painel **Plugins** e siga **Update → Open Draft → Preview → Save**.

## Escolher o idioma

Abra o menu do perfil no canto superior esquerdo, selecione **Settings** e escolha um idioma em **Interface language**, no topo das configurações.

![Abrir configurações pelo perfil](docs/images/open-settings.png)

![Escolher o idioma nas configurações](docs/images/select-language.png)

O plugin traduz a interface dentro do espaço de trabalho. Ele não traduz a tela de login, os menus do sistema operacional nem o conteúdo das notas.

## Contribuir

Pull requests com novos idiomas e correções são bem-vindos. Mantenha as chaves em inglês, os marcadores e os atalhos sem alterações. Envie o pull request para a branch `plugin`. Consulte o [guia de contribuição](CONTRIBUTING.md).
