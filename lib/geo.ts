/**
 * Visitor country, used only to show local prices (naira for visitors in Nigeria), pick Paystack or Stripe,
 * and pre-select the country at sign-up. No IP address is stored and no third-party lookup is made.
 *
 * Where it comes from, in order:
 *  1. The `sn_country` cookie, set by middleware.ts from the hosting provider's country header (Vercel in
 *     production). `?country=NG` on any page overrides it, for testing.
 *  2. The browser's time zone, for African zones only (Africa/Lagos -> NG). This covers local development,
 *     where there is no country header, and any request the header misses. Non-African zones return "",
 *     which means Stripe and dollars, the right answer for them anyway.
 */
export const GEO_COOKIE = "sn_country";

/** African IANA time zones (and common aliases) to ISO country codes. */
const AFRICAN_TIMEZONES: Record<string, string> = {
  "Africa/Lagos": "NG",
  "Africa/Accra": "GH",
  "Africa/Nairobi": "KE",
  "Africa/Johannesburg": "ZA",
  "Africa/Kampala": "UG",
  "Africa/Dar_es_Salaam": "TZ",
  "Africa/Kigali": "RW",
  "Africa/Addis_Ababa": "ET",
  "Africa/Cairo": "EG",
  "Africa/Casablanca": "MA",
  "Africa/Algiers": "DZ",
  "Africa/Tunis": "TN",
  "Africa/Tripoli": "LY",
  "Africa/Douala": "CM",
  "Africa/Dakar": "SN",
  "Africa/Abidjan": "CI",
  "Africa/Lusaka": "ZM",
  "Africa/Harare": "ZW",
  "Africa/Maputo": "MZ",
  "Africa/Gaborone": "BW",
  "Africa/Windhoek": "NA",
  "Africa/Blantyre": "MW",
  "Africa/Lubumbashi": "CD",
  "Africa/Kinshasa": "CD",
  "Africa/Brazzaville": "CG",
  "Africa/Luanda": "AO",
  "Africa/Libreville": "GA",
  "Africa/Malabo": "GQ",
  "Africa/Ndjamena": "TD",
  "Africa/Bangui": "CF",
  "Africa/Niamey": "NE",
  "Africa/Porto-Novo": "BJ",
  "Africa/Lome": "TG",
  "Africa/Ouagadougou": "BF",
  "Africa/Bamako": "ML",
  "Africa/Conakry": "GN",
  "Africa/Bissau": "GW",
  "Africa/Freetown": "SL",
  "Africa/Monrovia": "LR",
  "Africa/Banjul": "GM",
  "Africa/Nouakchott": "MR",
  "Africa/Khartoum": "SD",
  "Africa/Juba": "SS",
  "Africa/Asmara": "ER",
  "Africa/Djibouti": "DJ",
  "Africa/Mogadishu": "SO",
  "Africa/Bujumbura": "BI",
  "Africa/Maseru": "LS",
  "Africa/Mbabane": "SZ",
  "Atlantic/Cape_Verde": "CV",
  "Indian/Antananarivo": "MG",
  "Indian/Mauritius": "MU",
  "Indian/Mahe": "SC",
  "Indian/Comoro": "KM",
};

function timeZoneCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return (tz && AFRICAN_TIMEZONES[tz]) || "";
  } catch {
    return "";
  }
}

/** ISO 3166 alpha-2 code ("NG"), or "" when unknown. Browser only. */
export function readGeoCountry(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${GEO_COOKIE}=([A-Za-z]{2})(?:;|$)`));
  if (match) return match[1].toUpperCase();
  return timeZoneCountry();
}
