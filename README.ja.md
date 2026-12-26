<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md) · [Italiano](README.it.md) · [日本語](README.ja.md)

</div>

# Thymer i18n

Thymer ワークスペースのインターフェースをコミュニティで翻訳しています。既定の言語は英語で、翻訳がない箇所には英語が表示されます。選択した言語は現在の端末に保存されます。

**翻訳の範囲**: バージョン 1.4.1 の辞書は、このリポジトリに収録された英語カタログの全 3,948 キー（エディター 3,775 件、デスクトップアプリ 173 件）に対応しています。今後の Thymer の更新で追加される文言は、この件数には含まれません。バージョン 1.4.1 では、簡体字中国語、フランス語、ベンガル語の機械翻訳された文言を翻訳し直し、用語を統一しました。

## URLからインストール

1. Thymer のワークスペースを開き、**Ctrl+P**（macOSでは **Cmd+P**）を押します。
2. **Plugins** を検索し、**Add plugin → Install from URL** を選びます。
3. 次の manifest URL を貼り付けます。

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. **Load Plugin** を押し、続けて **Open Draft → Preview → Save** を選びます。

更新するには **Plugins** パネルで **Check for updates** を選び、**Update → Open Draft → Preview → Save** の順に操作します。

## 言語を選ぶ

左上のプロフィールメニューを開いて **Settings** を選び、設定サイドバー上部の **Interface language** から言語を選択します。

![プロフィールメニューから設定を開く](docs/images/open-settings.png)

![設定で言語を選択](docs/images/select-language.png)

このプラグインはワークスペース内の UI を翻訳します。ログイン画面、OS のメニュー、ノート本文は翻訳しません。

## 翻訳に参加する

新しい言語や翻訳修正の pull request を歓迎します。英語のキー、プレースホルダー、キーボードショートカットは変更しないでください。pull request の対象ブランチは `plugin` です。詳しくは[コントリビューションガイド](CONTRIBUTING.md)をご覧ください。
