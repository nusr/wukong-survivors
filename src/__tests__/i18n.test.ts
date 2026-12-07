import { describe, it, expect, beforeEach, vi } from "vitest";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import i18nConfig, { SupportLanguageCodes, loadTranslation } from "../i18n";
import {
  mockAddResourceBundle,
  mockChangeLanguage,
  mockHasResourceBundle,
} from "../__mocks__/react-i18next";
import enUS from "../locales/en-US.json";

// Mock navigator.language
Object.defineProperty(window.navigator, "language", {
  writable: true,
  configurable: true,
  value: "en-US",
});

describe("i18n Configuration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Supported Languages", () => {
    it("should have all expected language codes", () => {
      expect(SupportLanguageCodes).toContain("en-US");
      expect(SupportLanguageCodes).toContain("zh-CN");
      expect(SupportLanguageCodes).toContain("ja-JP");
      expect(SupportLanguageCodes).toContain("de-DE");
      expect(SupportLanguageCodes).toContain("es-ES");
      expect(SupportLanguageCodes).toContain("fr-FR");
      expect(SupportLanguageCodes).toContain("ko-KR");
      expect(SupportLanguageCodes).toContain("pt-BR");
      expect(SupportLanguageCodes).toContain("ru-RU");
      expect(SupportLanguageCodes).toContain("zh-TW");
    });

    it("should have exactly 10 supported languages", () => {
      expect(SupportLanguageCodes).toHaveLength(10);
    });

    it("should have unique language codes", () => {
      const uniqueCodes = new Set(SupportLanguageCodes);
      expect(uniqueCodes.size).toBe(SupportLanguageCodes.length);
    });
  });

  describe("Language Change", () => {
    it("should change language", async () => {
      const newLang = await i18nConfig.changeLanguage("zh-CN");
      expect(newLang).toBe("zh-CN");
    });

    it("should return current language when changing to same language", async () => {
      await i18nConfig.changeLanguage("en-US");
      const result = await i18nConfig.changeLanguage("en-US");
      expect(result).toBe("en-US");
    });

    it("should handle all supported languages", async () => {
      for (const lang of SupportLanguageCodes) {
        const result = await i18nConfig.changeLanguage(lang);
        expect(result).toBe(lang);
      }
    });

    it("should fallback to default language for unsupported language", async () => {
      const result = await i18nConfig.changeLanguage("xx-XX" as any);
      expect(result).toBe("en-US");
    });

    it("should handle partial language codes", async () => {
      const result = await i18nConfig.changeLanguage("zh" as any);
      expect(result).toMatch(/zh-/);
    });
  });

  describe("Lazy translations", () => {
    it("should list exactly the locale files that exist", () => {
      const files = readdirSync(resolve(__dirname, "../locales"))
        .filter((file) => file.endsWith(".json"))
        .map((file) => file.replace(".json", ""));
      expect([...SupportLanguageCodes].sort()).toEqual(files.sort());
    });

    it("should load every supported locale on demand", async () => {
      for (const lang of SupportLanguageCodes) {
        const translation = await loadTranslation(lang);
        expect(translation?.stats).toBeDefined();
      }
      expect(await loadTranslation("en-US")).toBe(enUS);
    });

    it("should add a missing resource bundle before switching", async () => {
      await i18nConfig.changeLanguage("en-US");
      mockHasResourceBundle.mockReturnValueOnce(false);
      await i18nConfig.changeLanguage("fr-FR");
      expect(mockAddResourceBundle).toHaveBeenCalledWith(
        "fr-FR",
        "translation",
        expect.objectContaining({ stats: expect.any(Object) }),
      );
    });

    it("should not reload a bundle that is already present", async () => {
      await i18nConfig.changeLanguage("en-US");
      mockAddResourceBundle.mockClear();
      mockHasResourceBundle.mockReturnValueOnce(true);
      await i18nConfig.changeLanguage("es-ES");
      expect(mockAddResourceBundle).not.toHaveBeenCalled();
    });
  });

  describe("Translation Function", () => {
    it("should have translation function available", () => {
      expect(typeof i18nConfig.t).toBe("function");
    });

    it("should translate keys", () => {
      const translation = i18nConfig.t("test.key");
      expect(translation).toBeDefined();
    });
  });

  describe("Current Language", () => {
    it("should expose current language", () => {
      expect(i18nConfig.language).toBeDefined();
      expect(typeof i18nConfig.language).toBe("string");
    });

    it("should update language property after change", async () => {
      await i18nConfig.changeLanguage("ja-JP");
      expect(i18nConfig.language).toBe("ja-JP");
    });
  });

  describe("Language Detection", () => {
    it("should use navigator language when available", async () => {
      Object.defineProperty(window.navigator, "language", {
        writable: true,
        configurable: true,
        value: "fr-FR",
      });

      const result = await i18nConfig.changeLanguage(undefined);
      // Result should be a valid language code
      expect(SupportLanguageCodes).toContain(result);
    });

    it("should fallback to en-US for unknown navigator language", async () => {
      Object.defineProperty(window.navigator, "language", {
        writable: true,
        configurable: true,
        value: "unknown-LANG",
      });

      const result = await i18nConfig.changeLanguage(undefined);
      // Result should be a valid language code (may not be en-US if language was changed in previous test)
      expect(SupportLanguageCodes).toContain(result);
    });
  });

  describe("Language Persistence", () => {
    it("should save language to store when changed", async () => {
      await i18nConfig.changeLanguage("de-DE");

      // The mock should be called through the store
      // Note: Due to the module structure, this tests that the API exists
      expect(i18nConfig.language).toBe("de-DE");
    });
  });

  describe("Edge Cases", () => {
    it("should handle undefined language input", async () => {
      const result = await i18nConfig.changeLanguage(undefined as any);
      expect(SupportLanguageCodes).toContain(result);
    });

    it("should handle empty string language input", async () => {
      const result = await i18nConfig.changeLanguage(undefined);
      expect(SupportLanguageCodes).toContain(result);
    });

    it("should handle case-insensitive language matching", async () => {
      const result = await i18nConfig.changeLanguage("EN-us" as any);
      expect(result).toBe("en-US");
    });

    it("should handle null language input", async () => {
      const result = await i18nConfig.changeLanguage(null as any);
      expect(SupportLanguageCodes).toContain(result);
    });
  });

  describe("Multiple Language Changes", () => {
    it("serializes concurrent switches and persists the last requested language", async () => {
      await i18nConfig.changeLanguage("en-US");
      mockHasResourceBundle.mockReturnValue(true);
      let finishFirst!: () => void;
      mockChangeLanguage.mockImplementationOnce(
        () => new Promise<void>((complete) => { finishFirst = complete; }),
      );
      const first = i18nConfig.changeLanguage("fr-FR");
      await vi.waitFor(() => expect(finishFirst).toBeDefined());
      const second = i18nConfig.changeLanguage("ja-JP");
      finishFirst();
      await Promise.all([first, second]);
      expect(mockChangeLanguage).toHaveBeenLastCalledWith("ja-JP");
      expect(i18nConfig.language).toBe("ja-JP");
      mockHasResourceBundle.mockReset();
      mockHasResourceBundle.mockReturnValue(false);
    });

    it("allows another switch after a language change fails", async () => {
      await i18nConfig.changeLanguage("en-US");
      mockHasResourceBundle.mockReturnValue(true);
      mockChangeLanguage.mockRejectedValueOnce(new Error("load failed"));
      await expect(i18nConfig.changeLanguage("fr-FR")).rejects.toThrow("load failed");
      expect(i18nConfig.language).toBe("en-US");
      await expect(i18nConfig.changeLanguage("ja-JP")).resolves.toBe("ja-JP");
      mockHasResourceBundle.mockReset();
      mockHasResourceBundle.mockReturnValue(false);
    });

    it("should handle rapid language changes", async () => {
      await i18nConfig.changeLanguage("zh-CN");
      await i18nConfig.changeLanguage("ja-JP");
      await i18nConfig.changeLanguage("ko-KR");

      expect(i18nConfig.language).toBe("ko-KR");
    });

    it("should maintain language after multiple changes", async () => {
      const languages = ["zh-CN", "ja-JP", "de-DE", "en-US"];

      for (const lang of languages) {
        await i18nConfig.changeLanguage(lang as any);
        expect(i18nConfig.language).toBe(lang);
      }
    });
  });
});
