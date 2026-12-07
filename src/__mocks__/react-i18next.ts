import enUS from "../locales/en-US.json";

type T = (key: string, options: any) => string;

const t = (key: string, options: any): string => {
  const value = key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      enUS,
    );
  const template = typeof value === "string" ? value : key;

  return template.replace(/{([^}]+)}/g, (match, name) => {
    return options?.[name] !== undefined ? options[name] : match;
  });
};

const moreLanguageInfo = {
  language: "en-US",
};

const useTranslation = (): [T, typeof moreLanguageInfo] => {
  return [t, moreLanguageInfo];
};

const initReactI18next = {};

const init = () => {};

export const mockChangeLanguage = vi.fn();
export const mockHasResourceBundle = vi.fn((..._args: unknown[]) => false);
export const mockAddResourceBundle = vi.fn((..._args: unknown[]) => {});

vi.mock("react-i18next", () => {
  return {
    useTranslation,
    initReactI18next,
  };
});

vi.mock("i18next", () => {
  return {
    default: {
      t,
      use: () => ({ init }),
      changeLanguage: (...args: unknown[]) => mockChangeLanguage(...args),
      hasResourceBundle: (...args: unknown[]) => mockHasResourceBundle(...args),
      addResourceBundle: (...args: unknown[]) => mockAddResourceBundle(...args),
    },
  };
});

export { useTranslation, initReactI18next, t };
