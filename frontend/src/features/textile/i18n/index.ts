import type { LanguageCode, ResolvableText } from "../types";
import { EN_DICT } from "./en";
import { RU_DICT } from "./ru";
import type { UiDictionary } from "./types";
import { UZ_DICT } from "./uz";

export type { UiDictionary };

export const DICTIONARY: Record<LanguageCode, UiDictionary> = {
  uz: UZ_DICT,
  ru: RU_DICT,
  en: EN_DICT,
};

export function resolveText(value: ResolvableText, lang: LanguageCode): string {
  if (typeof value === "string") {
    return value;
  }
  return value[lang];
}

export function formatInteger(value: number): string {
  return value.toLocaleString("en-US").replace(/,/g, " ");
}
