<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Thymer ওয়ার্কস্পেস ইন্টারফেসের কমিউনিটি অনুবাদ। ইংরেজি ডিফল্ট ভাষা; কোনো অনুবাদ না থাকলে ইংরেজি দেখানো হয়। নির্বাচিত ভাষা বর্তমান ডিভাইসে সংরক্ষিত থাকে।

**কভারেজ**: সংস্করণ 1.4.1-এর অভিধানগুলো রিপোজিটরিতে থাকা ইংরেজি স্ন্যাপশটের 3,948টি কী-ই কভার করে: এডিটরের 3,775টি ও ডেস্কটপ অ্যাপের 173টি। Thymer-এর পরবর্তী আপডেটে যোগ হওয়া লেখা এই হিসাবে ধরা হয়নি। সংস্করণ 1.4.1-এ সরলীকৃত চীনা, ফরাসি ও বাংলার যন্ত্র-অনূদিত লেখাগুলো নতুন করে অনুবাদ করা হয়েছে এবং পরিভাষা একরূপ করা হয়েছে।

## লিংক থেকে ইনস্টল

1. Thymer ওয়ার্কস্পেস খুলে **Ctrl+P** চাপুন (macOS-এ **Cmd+P**)।
2. **Plugins** খুঁজে **Add plugin → Install from URL** নির্বাচন করুন।
3. manifest-এর লিংকটি পেস্ট করুন:

   `https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json`

4. **Load Plugin** চাপুন, তারপর **Open Draft → Preview → Save** নির্বাচন করুন।

আপডেট করতে **Plugins** প্যানেলে **Check for updates** বেছে নিন, তারপর **Update → Open Draft → Preview → Save** নির্বাচন করুন।

## ভাষা নির্বাচন

উপরের বাঁদিকের প্রোফাইল মেনু খুলে **Settings** নির্বাচন করুন। এরপর সেটিংস সাইডবারের ওপরে **Interface language** থেকে ভাষা বেছে নিন।

![প্রোফাইল মেনু থেকে Settings খুলুন](docs/images/open-settings.png)

![Settings-এ ভাষা নির্বাচন করুন](docs/images/select-language.png)

প্লাগইনটি ওয়ার্কস্পেসের ভেতরের ইন্টারফেস অনুবাদ করে। লগইন স্ক্রিন, অপারেটিং সিস্টেমের মেনু বা নোটের বিষয়বস্তু অনুবাদ করে না।

## অনুবাদে অবদান

নতুন ভাষা ও সংশোধনের pull request স্বাগত। ইংরেজি source key, placeholder এবং keyboard shortcut অপরিবর্তিত রাখুন। pull request `plugin` branch-এ পাঠান। বিস্তারিত [অবদান নির্দেশিকায়](CONTRIBUTING.md)।
