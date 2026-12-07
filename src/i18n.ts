import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { useSettingStore } from "./store";
import type { Language } from "./types";

// English is bundled as the fallback; other languages load on demand
import enUS from "./locales/en-US.json";

type Translation = typeof enUS;

const DEFAULT_LANG: Language = "en-US";

export const SupportLanguageCodes: Language[] = [
  "zh-CN",
  "en-US",
  "ja-JP",
  "de-DE",
  "es-ES",
  "fr-FR",
  "ko-KR",
  "pt-BR",
  "ru-RU",
  "zh-TW",
];

const localeLoaders = import.meta.glob<{ default: Translation }>([
  "./locales/*.json",
  "!./locales/en-US.json",
]);

/** Fetch the translation file for a language (the fallback is bundled) */
export const loadTranslation = async (
  lang: Language,
): Promise<Translation | undefined> => {
  if (lang === DEFAULT_LANG) return enUS;
  const loader = localeLoaders[`./locales/${lang}.json`];
  if (!loader) return undefined;
  const module = await loader();
  return module.default;
};

function I18nConfig() {
  const defaultLang = DEFAULT_LANG;

  let currentLanguage: Language = defaultLang;
  let initialized = false;
  let changeQueue: Promise<void> = Promise.resolve();

  const getSelectedLang = (lang = "") => {
    const selectedLang =
      lang ||
      useSettingStore.getState().language ||
      navigator.language ||
      defaultLang;

    const exactLang = SupportLanguageCodes.find((item) => item === selectedLang);
    if (exactLang) {
      return exactLang;
    }

    const findLang = SupportLanguageCodes.find((item) =>
      item.toLocaleLowerCase().includes(selectedLang.toLocaleLowerCase()),
    );
    if (findLang) return findLang;

    return defaultLang;
  };

  const initialize = async (lang = "") => {
    currentLanguage = getSelectedLang(lang);

    const resources: Partial<Record<Language, { translation: Translation }>> = {
      [defaultLang]: { translation: enUS },
    };
    const selected = await loadTranslation(currentLanguage);
    if (selected) {
      resources[currentLanguage] = { translation: selected };
    }

    await i18n.use(initReactI18next).init({
      lng: currentLanguage,
      fallbackLng: defaultLang,
      resources,
      supportedLngs: SupportLanguageCodes,
      interpolation: {
        escapeValue: false,
        prefix: "{",
        suffix: "}",
      },
      react: {
        useSuspense: false,
      },
    });

    initialized = true;
    return currentLanguage;
  };

  return {
    changeLanguage: (lang?: Language) => {
      const request = changeQueue.then(async () => {
        if (!initialized) {
          await initialize(lang);
        } else if (lang) {
          const nextLanguage = getSelectedLang(lang);
          if (nextLanguage !== currentLanguage) {
            if (!i18n.hasResourceBundle(nextLanguage, "translation")) {
              const translation = await loadTranslation(nextLanguage);
              if (!translation) {
                throw new Error(`Missing translation for ${nextLanguage}`);
              }
              i18n.addResourceBundle(nextLanguage, "translation", translation);
            }
            await i18n.changeLanguage(nextLanguage);
            currentLanguage = nextLanguage;
          }
        }

        useSettingStore.getState().setLanguage(currentLanguage);
        return currentLanguage;
      });
      changeQueue = request.then(
        () => undefined,
        () => undefined,
      );

      return request;
    },
    t: i18n.t,
    get language(): Language {
      return currentLanguage;
    },
  };
}

const i18nConfig = I18nConfig();

export default i18nConfig;
