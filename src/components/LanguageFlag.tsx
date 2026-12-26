import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polygon, Rect } from "react-native-svg";
import { COLORS } from "../theme";
import { useIsTvMode } from "../tvScale";

type LanguageFlagProps = {
  language?: string;
};

const LANG_TO_COUNTRY: Record<string, string> = {
  tr: "TR",
  tur: "TR",
  "tr-tr": "TR",
  en: "GB",
  eng: "GB",
  "en-us": "US",
  "en-gb": "GB",
  de: "DE",
  ger: "DE",
  deu: "DE",
  fr: "FR",
  fra: "FR",
  fre: "FR",
  it: "IT",
  ita: "IT",
  es: "ES",
  spa: "ES",
  "es-mx": "ES",
  ru: "RU",
  rus: "RU",
  uk: "UA",
  ukr: "UA",
  ua: "UA",
  az: "AZ",
  aze: "AZ",
  ar: "AR",
  ara: "AR",
  ja: "JP",
  jpn: "JP",
  jp: "JP",
  ko: "KR",
  kor: "KR",
  kr: "KR",
  zh: "CN",
  zho: "CN",
  chi: "CN",
  "zh-cn": "CN",
  "zh-tw": "CN",
  cn: "CN",
  hi: "IN",
  hin: "IN",
  in: "IN",
  pt: "BR",
  por: "BR",
  "pt-br": "BR",
  "pt-pt": "BR",
  id: "ID",
  ind: "ID",
  nl: "NL",
  nld: "NL",
  pl: "PL",
  pol: "PL",
  ro: "RO",
  ron: "RO",
  el: "GR",
  gre: "GR",
  gr: "GR",
  fa: "IR",
  per: "IR",
  vi: "VN",
  vie: "VN",
  th: "TH",
  universal: "GLOBAL",
  all: "GLOBAL",
  multi: "GLOBAL",
  mul: "GLOBAL"
};

function isoToEmojiFlag(countryCode: string): string {
  if (countryCode.length !== 2) return "🌐";
  const upper = countryCode.toUpperCase();
  const c1 = upper.charCodeAt(0);
  const c2 = upper.charCodeAt(1);
  if (c1 < 65 || c1 > 90 || c2 < 65 || c2 > 90) return "🌐";
  return String.fromCodePoint(0x1f1e6 + (c1 - 65), 0x1f1e6 + (c2 - 65));
}

function resolveCountry(rawLang?: string): string | null {
  if (!rawLang) return null;
  const clean = rawLang.trim().toLowerCase().replace(/_/g, "-");
  if (!clean || clean === "none") return null;
  if (LANG_TO_COUNTRY[clean]) return LANG_TO_COUNTRY[clean];
  const base = clean.split("-")[0];
  if (LANG_TO_COUNTRY[base]) return LANG_TO_COUNTRY[base];
  if (base.length === 2) return base.toUpperCase();
  return "GLOBAL";
}

function renderSvgFlag(country: string): React.ReactNode | null {
  switch (country) {
    case "TR":
      // Authentic Turkish Flag (Al Bayrak)
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" rx="2.5" fill="#E30A17" />
          <Circle cx="11" cy="10" r="5" fill="#FFFFFF" />
          <Circle cx="12.3" cy="10" r="4" fill="#E30A17" />
          <Polygon
            points="18.8,10 15.9,10.9 17.7,8.5 17.7,11.5 15.9,9.1"
            fill="#FFFFFF"
          />
        </Svg>
      );

    case "AZ":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="6.7" fill="#00B5E2" />
          <Rect x="0" y="6.7" width="30" height="6.6" fill="#EF3340" />
          <Rect x="0" y="13.3" width="30" height="6.7" fill="#509E2F" />
          <Circle cx="14.2" cy="10" r="2.7" fill="#FFFFFF" />
          <Circle cx="15" cy="10" r="2.2" fill="#EF3340" />
          <Circle cx="17.8" cy="10" r="1" fill="#FFFFFF" />
        </Svg>
      );

    case "GB":
    case "US":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" rx="2.5" fill="#012169" />
          <Line x1="0" y1="0" x2="30" y2="20" stroke="#FFFFFF" strokeWidth="3.6" />
          <Line x1="30" y1="0" x2="0" y2="20" stroke="#FFFFFF" strokeWidth="3.6" />
          <Line x1="0" y1="0" x2="30" y2="20" stroke="#C8102E" strokeWidth="1.8" />
          <Line x1="30" y1="0" x2="0" y2="20" stroke="#C8102E" strokeWidth="1.8" />
          <Rect x="12" y="0" width="6" height="20" fill="#FFFFFF" />
          <Rect x="0" y="7" width="30" height="6" fill="#FFFFFF" />
          <Rect x="13.2" y="0" width="3.6" height="20" fill="#C8102E" />
          <Rect x="0" y="8.2" width="30" height="3.6" fill="#C8102E" />
        </Svg>
      );

    case "DE":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="6.7" fill="#111111" />
          <Rect x="0" y="6.7" width="30" height="6.6" fill="#DD0000" />
          <Rect x="0" y="13.3" width="30" height="6.7" fill="#FFCE00" />
        </Svg>
      );

    case "FR":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="10" height="20" fill="#002395" />
          <Rect x="10" y="0" width="10" height="20" fill="#FFFFFF" />
          <Rect x="20" y="0" width="10" height="20" fill="#ED2939" />
        </Svg>
      );

    case "IT":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="10" height="20" fill="#009246" />
          <Rect x="10" y="0" width="10" height="20" fill="#FFFFFF" />
          <Rect x="20" y="0" width="10" height="20" fill="#CE2B37" />
        </Svg>
      );

    case "ES":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="5" fill="#AA151B" />
          <Rect x="0" y="5" width="30" height="10" fill="#F1BF00" />
          <Rect x="0" y="15" width="30" height="5" fill="#AA151B" />
        </Svg>
      );

    case "RU":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="6.7" fill="#FFFFFF" />
          <Rect x="0" y="6.7" width="30" height="6.6" fill="#0039A6" />
          <Rect x="0" y="13.3" width="30" height="6.7" fill="#D52B1E" />
        </Svg>
      );

    case "UA":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="10" fill="#0057B7" />
          <Rect x="0" y="10" width="30" height="10" fill="#FFD700" />
        </Svg>
      );

    case "JP":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" fill="#FFFFFF" />
          <Circle cx="15" cy="10" r="5.5" fill="#BC002D" />
        </Svg>
      );

    case "KR":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" fill="#FFFFFF" />
          <Path d="M10,10 A5,5 0 0,1 20,10 Z" fill="#CD2E3A" />
          <Path d="M10,10 A5,5 0 0,0 20,10 Z" fill="#0047A0" />
        </Svg>
      );

    case "CN":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" fill="#DE2910" />
          <Circle cx="6.5" cy="6.5" r="2.4" fill="#FFDE00" />
          <Circle cx="11.5" cy="3.5" r="0.9" fill="#FFDE00" />
          <Circle cx="13" cy="6" r="0.9" fill="#FFDE00" />
          <Circle cx="12.5" cy="9" r="0.9" fill="#FFDE00" />
        </Svg>
      );

    case "IN":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="6.7" fill="#FF9933" />
          <Rect x="0" y="6.7" width="30" height="6.6" fill="#FFFFFF" />
          <Rect x="0" y="13.3" width="30" height="6.7" fill="#138808" />
          <Circle cx="15" cy="10" r="2.3" stroke="#000080" strokeWidth="1" fill="none" />
        </Svg>
      );

    case "BR":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" fill="#009C3B" />
          <Polygon points="15,2.5 26.5,10 15,17.5 3.5,10" fill="#FFDF00" />
          <Circle cx="15" cy="10" r="3.6" fill="#002776" />
        </Svg>
      );

    case "AR":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="20" fill="#006C35" />
          <Rect x="7" y="13" width="16" height="1.8" rx="0.9" fill="#FFFFFF" />
          <Circle cx="15" cy="8.2" r="2.8" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />
        </Svg>
      );

    case "ID":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="10" fill="#CE1126" />
          <Rect x="0" y="10" width="30" height="10" fill="#FFFFFF" />
        </Svg>
      );

    case "NL":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="6.7" fill="#AE1C28" />
          <Rect x="0" y="6.7" width="30" height="6.6" fill="#FFFFFF" />
          <Rect x="0" y="13.3" width="30" height="6.7" fill="#21468B" />
        </Svg>
      );

    case "PL":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="30" height="10" fill="#FFFFFF" />
          <Rect x="0" y="10" width="30" height="10" fill="#DC143C" />
        </Svg>
      );

    case "RO":
      return (
        <Svg width={20} height={14} viewBox="0 0 30 20">
          <Rect x="0" y="0" width="10" height="20" fill="#002B7F" />
          <Rect x="10" y="0" width="10" height="20" fill="#FCD116" />
          <Rect x="20" y="0" width="10" height="20" fill="#CE1126" />
        </Svg>
      );

    case "GLOBAL":
      return (
        <Svg width={16} height={14} viewBox="0 0 20 20">
          <Circle cx="10" cy="10" r="7.5" stroke="#7dd3fc" strokeWidth="1.5" fill="#0c2536" />
          <Line x1="2.5" y1="10" x2="17.5" y2="10" stroke="#7dd3fc" strokeWidth="1.2" />
          <Path d="M10,2.5 C13,6 13,14 10,17.5 C7,14 7,6 10,2.5 Z" stroke="#7dd3fc" strokeWidth="1.2" fill="none" />
        </Svg>
      );

    default:
      return null;
  }
}

export const LanguageFlag = React.memo(function LanguageFlag({
  language
}: LanguageFlagProps) {
  const isTv = useIsTvMode();
  const country = resolveCountry(language);
  if (!country) return null;

  if (!isTv) {
    const svg = renderSvgFlag(country);
    if (svg) {
      return <View style={styles.flagWrap}>{svg}</View>;
    }
  }

  return (
    <View style={styles.emojiWrap}>
      <Text style={styles.emojiText}>
        {country === "GLOBAL" ? "🌐" : isoToEmojiFlag(country)}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  flagWrap: {
    width: 20,
    height: 14,
    borderRadius: 3,
    overflow: "hidden",
    borderWidth: 0.75,
    borderColor: "rgba(255, 255, 255, 0.22)"
  },
  emojiWrap: {
    paddingHorizontal: 3,
    height: 15,
    alignItems: "center",
    justifyContent: "center"
  },
  emojiText: {
    fontSize: 12,
    color: COLORS.text
  }
});
