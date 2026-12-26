<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Thymer वर्कस्पेस इंटरफ़ेस के समुदाय द्वारा बनाए गए अनुवाद। अंग्रेज़ी डिफ़ॉल्ट भाषा है और अनुपलब्ध अनुवादों के लिए दिखाई जाती है। चुनी हुई भाषा मौजूदा डिवाइस पर सेव रहती है।

**कवरेज**: संस्करण 1.4.1 के शब्दकोश रिपॉज़िटरी में मौजूद अंग्रेज़ी स्नैपशॉट की सभी 3,948 कुंजियाँ शामिल करते हैं: संपादक की 3,775 और डेस्कटॉप ऐप की 173। Thymer के बाद के अपडेट में जोड़ा गया पाठ इस गिनती में शामिल नहीं है। संस्करण 1.4.1 में सरलीकृत चीनी, फ़्रेंच और बांग्ला के मशीन-अनुवादित पाठ का दोबारा अनुवाद किया गया है और शब्दावली एकरूप की गई है।

## लिंक से इंस्टॉल करें

1. Thymer वर्कस्पेस खोलें और **Ctrl+P** दबाएँ (macOS पर **Cmd+P**)।
2. **Plugins** खोजें और **Add plugin → Install from URL** चुनें।
3. यह manifest लिंक पेस्ट करें:

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. **Load Plugin** दबाएँ, फिर **Open Draft → Preview → Save** चुनें।

अपडेट करने के लिए **Plugins** पैनल में **Check for updates** चुनें, फिर **Update → Open Draft → Preview → Save** चुनें।

## भाषा चुनें

ऊपर बाईं ओर प्रोफ़ाइल मेनू खोलें, **Settings** चुनें, फिर सेटिंग्स साइडबार के ऊपर **Interface language** से भाषा चुनें।

![प्रोफ़ाइल मेनू से Settings खोलें](docs/images/open-settings.png)

![Settings में भाषा चुनें](docs/images/select-language.png)

यह plugin वर्कस्पेस के अंदर के इंटरफ़ेस का अनुवाद करता है। यह लॉगिन स्क्रीन, ऑपरेटिंग सिस्टम के मेनू या नोट्स की सामग्री का अनुवाद नहीं करता।

## अनुवाद में योगदान दें

नई भाषाओं और सुधारों के लिए pull request स्वागत योग्य हैं। अंग्रेज़ी source keys, placeholders और keyboard shortcuts को न बदलें। Pull request `plugin` branch पर भेजें। पूरी जानकारी [contributor guide](CONTRIBUTING.md) में है।
