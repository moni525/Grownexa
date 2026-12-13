export type WorldRegion =
  | 'Asia'
  | 'Europe'
  | 'Africa'
  | 'North America'
  | 'South America'
  | 'Oceania';

export interface CountryLocaleMeta {
  iso3166: string;
  name: string;
  flag: string;
  dialCode: string;
  currency: string;
  timezone: string;
  region: WorldRegion;
  languages: string[];
}

export interface LanguageCatalogueEntry {
  bcp47: string;
  iso639_1?: string;
  iso639_2?: string;
  iso639_3: string;
  englishName: string;
  nativeName: string;
  family: string;
  region: WorldRegion;
  direction: 'ltr' | 'rtl';
  uiTranslated: boolean;
  aiTextSupport: 'Full' | 'Partial' | 'Experimental' | 'Not Connected';
  speechSupport: 'Integration Required' | 'Not Available';
}

function isoToFlag(iso2: string): string {
  return iso2
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

// Compact ISO 3166-1 tuple: [iso2, name, dialCode, currency, timezone, region, languages]
type CountryTuple = [string, string, string, string, string, WorldRegion, string[]];

const RAW_COUNTRIES: CountryTuple[] = [
  ['AF', 'Afghanistan', '+93', 'AFN', 'Asia/Kabul', 'Asia', ['ps-AF', 'fa-AF']],
  ['AX', 'Åland Islands', '+358', 'EUR', 'Europe/Mariehamn', 'Europe', ['sv-AX']],
  ['AL', 'Albania', '+355', 'ALL', 'Europe/Tirane', 'Europe', ['sq-AL']],
  ['DZ', 'Algeria', '+213', 'DZD', 'Africa/Algiers', 'Africa', ['ar-DZ', 'kab-DZ', 'fr-DZ']],
  ['AS', 'American Samoa', '+1-684', 'USD', 'Pacific/Pago_Pago', 'Oceania', ['sm-AS', 'en-AS']],
  ['AD', 'Andorra', '+376', 'EUR', 'Europe/Andorra', 'Europe', ['ca-AD']],
  ['AO', 'Angola', '+244', 'AOA', 'Africa/Luanda', 'Africa', ['pt-AO', 'kmb-AO']],
  ['AI', 'Anguilla', '+1-264', 'XCD', 'America/Anguilla', 'North America', ['en-AI']],
  ['AQ', 'Antarctica', '+672', 'USD', 'Antarctica/McMurdo', 'Oceania', ['en-US']],
  ['AG', 'Antigua and Barbuda', '+1-268', 'XCD', 'America/Antigua', 'North America', ['en-AG']],
  ['AR', 'Argentina', '+54', 'ARS', 'America/Argentina/Buenos_Aires', 'South America', ['es-AR', 'gn-AR']],
  ['AM', 'Armenia', '+374', 'AMD', 'Asia/Yerevan', 'Asia', ['hy-AM']],
  ['AW', 'Aruba', '+297', 'AWG', 'America/Aruba', 'South America', ['nl-AW', 'pap-AW']],
  ['AU', 'Australia', '+61', 'AUD', 'Australia/Sydney', 'Oceania', ['en-AU']],
  ['AT', 'Austria', '+43', 'EUR', 'Europe/Vienna', 'Europe', ['de-AT']],
  ['AZ', 'Azerbaijan', '+994', 'AZN', 'Asia/Baku', 'Asia', ['az-AZ']],
  ['BS', 'Bahamas', '+1-242', 'BSD', 'America/Nassau', 'North America', ['en-BS']],
  ['BH', 'Bahrain', '+973', 'BHD', 'Asia/Bahrain', 'Asia', ['ar-BH', 'en-BH']],
  ['BD', 'Bangladesh', '+880', 'BDT', 'Asia/Dhaka', 'Asia', ['bn-BD']],
  ['BB', 'Barbados', '+1-246', 'BBD', 'America/Barbados', 'North America', ['en-BB']],
  ['BY', 'Belarus', '+375', 'BYN', 'Europe/Minsk', 'Europe', ['be-BY', 'ru-BY']],
  ['BE', 'Belgium', '+32', 'EUR', 'Europe/Brussels', 'Europe', ['nl-BE', 'fr-BE', 'de-BE']],
  ['BZ', 'Belize', '+501', 'BZD', 'America/Belize', 'North America', ['en-BZ', 'es-BZ']],
  ['BJ', 'Benin', '+229', 'XOF', 'Africa/Porto-Novo', 'Africa', ['fr-BJ', 'fon-BJ', 'yo-BJ']],
  ['BM', 'Bermuda', '+1-441', 'BMD', 'Atlantic/Bermuda', 'North America', ['en-BM']],
  ['BT', 'Bhutan', '+975', 'BTN', 'Asia/Thimphu', 'Asia', ['dz-BT']],
  ['BO', 'Bolivia', '+591', 'BOB', 'America/La_Paz', 'South America', ['es-BO', 'qu-BO', 'ay-BO']],
  ['BQ', 'Bonaire, Sint Eustatius and Saba', '+599', 'USD', 'America/Kralendijk', 'South America', ['nl-BQ', 'pap-BQ']],
  ['BA', 'Bosnia and Herzegovina', '+387', 'BAM', 'Europe/Sarajevo', 'Europe', ['bs-BA', 'hr-BA', 'sr-BA']],
  ['BW', 'Botswana', '+267', 'BWP', 'Africa/Gaborone', 'Africa', ['en-BW', 'tn-BW']],
  ['BV', 'Bouvet Island', '+47', 'NOK', 'Europe/Oslo', 'Europe', ['nb-NO']],
  ['BR', 'Brazil', '+55', 'BRL', 'America/Sao_Paulo', 'South America', ['pt-BR']],
  ['IO', 'British Indian Ocean Territory', '+246', 'USD', 'Indian/Chagos', 'Asia', ['en-IO']],
  ['BN', 'Brunei Darussalam', '+673', 'BND', 'Asia/Brunei', 'Asia', ['ms-BN', 'en-BN']],
  ['BG', 'Bulgaria', '+359', 'BGN', 'Europe/Sofia', 'Europe', ['bg-BG']],
  ['BF', 'Burkina Faso', '+226', 'XOF', 'Africa/Ouagadougou', 'Africa', ['fr-BF', 'mos-BF']],
  ['BI', 'Burundi', '+257', 'BIF', 'Africa/Bujumbura', 'Africa', ['rn-BI', 'fr-BI']],
  ['CV', 'Cabo Verde', '+238', 'CVE', 'Atlantic/Cape_Verde', 'Africa', ['pt-CV', 'kea-CV']],
  ['KH', 'Cambodia', '+855', 'KHR', 'Asia/Phnom_Penh', 'Asia', ['km-KH']],
  ['CM', 'Cameroon', '+237', 'XAF', 'Africa/Douala', 'Africa', ['fr-CM', 'en-CM']],
  ['CA', 'Canada', '+1', 'CAD', 'America/Toronto', 'North America', ['en-CA', 'fr-CA', 'iu-CA']],
  ['KY', 'Cayman Islands', '+1-345', 'KYD', 'America/Cayman', 'North America', ['en-KY']],
  ['CF', 'Central African Republic', '+236', 'XAF', 'Africa/Bangui', 'Africa', ['fr-CF', 'sg-CF']],
  ['TD', 'Chad', '+235', 'XAF', 'Africa/Ndjamena', 'Africa', ['fr-TD', 'ar-TD']],
  ['CL', 'Chile', '+56', 'CLP', 'America/Santiago', 'South America', ['es-CL', 'arn-CL']],
  ['CN', 'China', '+86', 'CNY', 'Asia/Shanghai', 'Asia', ['zh-CN', 'yue-HK', 'bo-CN', 'ug-CN']],
  ['CX', 'Christmas Island', '+61', 'AUD', 'Indian/Christmas', 'Oceania', ['en-CX']],
  ['CC', 'Cocos (Keeling) Islands', '+61', 'AUD', 'Indian/Cocos', 'Oceania', ['en-CC', 'ms-CC']],
  ['CO', 'Colombia', '+57', 'COP', 'America/Bogota', 'South America', ['es-CO']],
  ['KM', 'Comoros', '+269', 'KMF', 'Indian/Comoro', 'Africa', ['ar-KM', 'fr-KM']],
  ['CG', 'Congo', '+242', 'XAF', 'Africa/Brazzaville', 'Africa', ['fr-CG', 'ln-CG']],
  ['CD', 'Congo (Democratic Republic)', '+243', 'CDF', 'Africa/Kinshasa', 'Africa', ['fr-CD', 'ln-CD', 'sw-CD']],
  ['CK', 'Cook Islands', '+682', 'NZD', 'Pacific/Rarotonga', 'Oceania', ['en-CK', 'rar-CK']],
  ['CR', 'Costa Rica', '+506', 'CRC', 'America/Costa_Rica', 'North America', ['es-CR']],
  ['CI', "Côte d'Ivoire", '+225', 'XOF', 'Africa/Abidjan', 'Africa', ['fr-CI']],
  ['HR', 'Croatia', '+385', 'EUR', 'Europe/Zagreb', 'Europe', ['hr-HR']],
  ['CU', 'Cuba', '+53', 'CUP', 'America/Havana', 'North America', ['es-CU']],
  ['CW', 'Curaçao', '+599', 'ANG', 'America/Curacao', 'South America', ['nl-CW', 'pap-CW']],
  ['CY', 'Cyprus', '+357', 'EUR', 'Asia/Nicosia', 'Europe', ['el-CY', 'tr-CY']],
  ['CZ', 'Czechia', '+420', 'CZK', 'Europe/Prague', 'Europe', ['cs-CZ']],
  ['DK', 'Denmark', '+45', 'DKK', 'Europe/Copenhagen', 'Europe', ['da-DK']],
  ['DJ', 'Djibouti', '+253', 'DJF', 'Africa/Djibouti', 'Africa', ['fr-DJ', 'ar-DJ', 'so-DJ']],
  ['DM', 'Dominica', '+1-767', 'XCD', 'America/Dominica', 'North America', ['en-DM']],
  ['DO', 'Dominican Republic', '+1-809', 'DOP', 'America/Santo_Domingo', 'North America', ['es-DO']],
  ['EC', 'Ecuador', '+593', 'USD', 'America/Guayaquil', 'South America', ['es-EC', 'qu-EC']],
  ['EG', 'Egypt', '+20', 'EGP', 'Africa/Cairo', 'Africa', ['ar-EG']],
  ['SV', 'El Salvador', '+503', 'USD', 'America/El_Salvador', 'North America', ['es-SV']],
  ['GQ', 'Equatorial Guinea', '+240', 'XAF', 'Africa/Malabo', 'Africa', ['es-GQ', 'fr-GQ', 'pt-GQ']],
  ['ER', 'Eritrea', '+291', 'ERN', 'Africa/Asmara', 'Africa', ['ti-ER', 'ar-ER']],
  ['EE', 'Estonia', '+372', 'EUR', 'Europe/Tallinn', 'Europe', ['et-EE']],
  ['SZ', 'Eswatini', '+268', 'SZL', 'Africa/Mbabane', 'Africa', ['en-SZ', 'ss-SZ']],
  ['ET', 'Ethiopia', '+251', 'ETB', 'Africa/Addis_Ababa', 'Africa', ['am-ET', 'om-ET', 'ti-ET']],
  ['FK', 'Falkland Islands', '+500', 'FKP', 'Atlantic/Stanley', 'South America', ['en-FK']],
  ['FO', 'Faroe Islands', '+298', 'DKK', 'Atlantic/Faroe', 'Europe', ['fo-FO', 'da-FO']],
  ['FJ', 'Fiji', '+679', 'FJD', 'Pacific/Fiji', 'Oceania', ['en-FJ', 'fj-FJ', 'hif-FJ']],
  ['FI', 'Finland', '+358', 'EUR', 'Europe/Helsinki', 'Europe', ['fi-FI', 'sv-FI', 'se-FI']],
  ['FR', 'France', '+33', 'EUR', 'Europe/Paris', 'Europe', ['fr-FR', 'br-FR', 'oc-FR']],
  ['GF', 'French Guiana', '+594', 'EUR', 'America/Cayenne', 'South America', ['fr-GF']],
  ['PF', 'French Polynesia', '+689', 'XPF', 'Pacific/Tahiti', 'Oceania', ['fr-PF', 'ty-PF']],
  ['TF', 'French Southern Territories', '+262', 'EUR', 'Indian/Kerguelen', 'Africa', ['fr-TF']],
  ['GA', 'Gabon', '+241', 'XAF', 'Africa/Libreville', 'Africa', ['fr-GA']],
  ['GM', 'Gambia', '+220', 'GMD', 'Africa/Banjul', 'Africa', ['en-GM', 'wo-GM']],
  ['GE', 'Georgia', '+995', 'GEL', 'Asia/Tbilisi', 'Asia', ['ka-GE']],
  ['DE', 'Germany', '+49', 'EUR', 'Europe/Berlin', 'Europe', ['de-DE']],
  ['GH', 'Ghana', '+233', 'GHS', 'Africa/Accra', 'Africa', ['en-GH', 'ak-GH', 'ee-GH']],
  ['GI', 'Gibraltar', '+350', 'GIP', 'Europe/Gibraltar', 'Europe', ['en-GI']],
  ['GR', 'Greece', '+30', 'EUR', 'Europe/Athens', 'Europe', ['el-GR']],
  ['GL', 'Greenland', '+299', 'DKK', 'America/Nuuk', 'North America', ['kl-GL', 'da-GL']],
  ['GD', 'Grenada', '+1-473', 'XCD', 'America/Grenada', 'North America', ['en-GD']],
  ['GP', 'Guadeloupe', '+590', 'EUR', 'America/Guadeloupe', 'North America', ['fr-GP']],
  ['GU', 'Guam', '+1-671', 'USD', 'Pacific/Guam', 'Oceania', ['en-GU', 'ch-GU']],
  ['GT', 'Guatemala', '+502', 'GTQ', 'America/Guatemala', 'North America', ['es-GT', 'quc-GT']],
  ['GG', 'Guernsey', '+44-1481', 'GBP', 'Europe/Guernsey', 'Europe', ['en-GG']],
  ['GN', 'Guinea', '+224', 'GNF', 'Africa/Conakry', 'Africa', ['fr-GN', 'ff-GN']],
  ['GW', 'Guinea-Bissau', '+245', 'XOF', 'Africa/Bissau', 'Africa', ['pt-GW']],
  ['GY', 'Guyana', '+592', 'GYD', 'America/Guyana', 'South America', ['en-GY']],
  ['HT', 'Haiti', '+509', 'HTG', 'America/Port-au-Prince', 'North America', ['fr-HT', 'ht-HT']],
  ['HM', 'Heard Island and McDonald Islands', '+672', 'AUD', 'Australia/Perth', 'Oceania', ['en-AU']],
  ['VA', 'Holy See', '+379', 'EUR', 'Europe/Vatican', 'Europe', ['it-VA', 'la-VA']],
  ['HN', 'Honduras', '+504', 'HNL', 'America/Tegucigalpa', 'North America', ['es-HN']],
  ['HK', 'Hong Kong', '+852', 'HKD', 'Asia/Hong_Kong', 'Asia', ['yue-HK', 'zh-HK', 'en-HK']],
  ['HU', 'Hungary', '+36', 'HUF', 'Europe/Budapest', 'Europe', ['hu-HU']],
  ['IS', 'Iceland', '+354', 'ISK', 'Atlantic/Reykjavik', 'Europe', ['is-IS']],
  ['IN', 'India', '+91', 'INR', 'Asia/Kolkata', 'Asia', ['en-IN', 'hi-IN', 'mr-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'pa-IN', 'ur-IN']],
  ['ID', 'Indonesia', '+62', 'IDR', 'Asia/Jakarta', 'Asia', ['id-ID', 'jv-ID', 'su-ID']],
  ['IR', 'Iran', '+98', 'IRR', 'Asia/Tehran', 'Asia', ['fa-IR']],
  ['IQ', 'Iraq', '+964', 'IQD', 'Asia/Baghdad', 'Asia', ['ar-IQ', 'ku-IQ']],
  ['IE', 'Ireland', '+353', 'EUR', 'Europe/Dublin', 'Europe', ['en-IE', 'ga-IE']],
  ['IM', 'Isle of Man', '+44-1624', 'GBP', 'Europe/Isle_of_Man', 'Europe', ['en-IM', 'gv-IM']],
  ['IL', 'Israel', '+972', 'ILS', 'Asia/Jerusalem', 'Asia', ['he-IL', 'ar-IL']],
  ['IT', 'Italy', '+39', 'EUR', 'Europe/Rome', 'Europe', ['it-IT']],
  ['JM', 'Jamaica', '+1-876', 'JMD', 'America/Jamaica', 'North America', ['en-JM']],
  ['JP', 'Japan', '+81', 'JPY', 'Asia/Tokyo', 'Asia', ['ja-JP']],
  ['JE', 'Jersey', '+44-1534', 'GBP', 'Europe/Jersey', 'Europe', ['en-JE']],
  ['JO', 'Jordan', '+962', 'JOD', 'Asia/Amman', 'Asia', ['ar-JO']],
  ['KZ', 'Kazakhstan', '+7', 'KZT', 'Asia/Almaty', 'Asia', ['kk-KZ', 'ru-KZ']],
  ['KE', 'Kenya', '+254', 'KES', 'Africa/Nairobi', 'Africa', ['sw-KE', 'en-KE', 'ki-KE']],
  ['KI', 'Kiribati', '+686', 'AUD', 'Pacific/Tarawa', 'Oceania', ['en-KI', 'gil-KI']],
  ['KP', 'Korea (North)', '+850', 'KPW', 'Asia/Pyongyang', 'Asia', ['ko-KP']],
  ['KR', 'Korea (South)', '+82', 'KRW', 'Asia/Seoul', 'Asia', ['ko-KR']],
  ['KW', 'Kuwait', '+965', 'KWD', 'Asia/Kuwait', 'Asia', ['ar-KW']],
  ['KG', 'Kyrgyzstan', '+996', 'KGS', 'Asia/Bishkek', 'Asia', ['ky-KG', 'ru-KG']],
  ['LA', 'Laos', '+856', 'LAK', 'Asia/Vientiane', 'Asia', ['lo-LA']],
  ['LV', 'Latvia', '+371', 'EUR', 'Europe/Riga', 'Europe', ['lv-LV']],
  ['LB', 'Lebanon', '+961', 'LBP', 'Asia/Beirut', 'Asia', ['ar-LB', 'fr-LB']],
  ['LS', 'Lesotho', '+266', 'LSL', 'Africa/Maseru', 'Africa', ['st-LS', 'en-LS']],
  ['LR', 'Liberia', '+231', 'LRD', 'Africa/Monrovia', 'Africa', ['en-LR']],
  ['LY', 'Libya', '+218', 'LYD', 'Africa/Tripoli', 'Africa', ['ar-LY']],
  ['LI', 'Liechtenstein', '+423', 'CHF', 'Europe/Vaduz', 'Europe', ['de-LI']],
  ['LT', 'Lithuania', '+370', 'EUR', 'Europe/Vilnius', 'Europe', ['lt-LT']],
  ['LU', 'Luxembourg', '+352', 'EUR', 'Europe/Luxembourg', 'Europe', ['lb-LU', 'fr-LU', 'de-LU']],
  ['MO', 'Macao', '+853', 'MOP', 'Asia/Macau', 'Asia', ['zh-MO', 'pt-MO']],
  ['MG', 'Madagascar', '+261', 'MGA', 'Indian/Antananarivo', 'Africa', ['mg-MG', 'fr-MG']],
  ['MW', 'Malawi', '+265', 'MWK', 'Africa/Blantyre', 'Africa', ['ny-MW', 'en-MW']],
  ['MY', 'Malaysia', '+60', 'MYR', 'Asia/Kuala_Lumpur', 'Asia', ['ms-MY', 'en-MY', 'zh-MY', 'ta-MY']],
  ['MV', 'Maldives', '+960', 'MVR', 'Indian/Maldives', 'Asia', ['dv-MV']],
  ['ML', 'Mali', '+223', 'XOF', 'Africa/Bamako', 'Africa', ['fr-ML', 'bm-ML']],
  ['MT', 'Malta', '+356', 'EUR', 'Europe/Malta', 'Europe', ['mt-MT', 'en-MT']],
  ['MH', 'Marshall Islands', '+692', 'USD', 'Pacific/Majuro', 'Oceania', ['mh-MH', 'en-MH']],
  ['MQ', 'Martinique', '+596', 'EUR', 'America/Martinique', 'North America', ['fr-MQ']],
  ['MR', 'Mauritania', '+222', 'MRU', 'Africa/Nouakchott', 'Africa', ['ar-MR', 'fr-MR']],
  ['MU', 'Mauritius', '+230', 'MUR', 'Indian/Mauritius', 'Africa', ['en-MU', 'fr-MU', 'mfe-MU']],
  ['YT', 'Mayotte', '+262', 'EUR', 'Indian/Mayotte', 'Africa', ['fr-YT']],
  ['MX', 'Mexico', '+52', 'MXN', 'America/Mexico_City', 'North America', ['es-MX', 'nah-MX', 'yua-MX']],
  ['FM', 'Micronesia', '+691', 'USD', 'Pacific/Pohnpei', 'Oceania', ['en-FM']],
  ['MD', 'Moldova', '+373', 'MDL', 'Europe/Chisinau', 'Europe', ['ro-MD']],
  ['MC', 'Monaco', '+377', 'EUR', 'Europe/Monaco', 'Europe', ['fr-MC']],
  ['MN', 'Mongolia', '+976', 'MNT', 'Asia/Ulaanbaatar', 'Asia', ['mn-MN']],
  ['ME', 'Montenegro', '+382', 'EUR', 'Europe/Podgorica', 'Europe', ['sr-ME']],
  ['MS', 'Montserrat', '+1-664', 'XCD', 'America/Montserrat', 'North America', ['en-MS']],
  ['MA', 'Morocco', '+212', 'MAD', 'Africa/Casablanca', 'Africa', ['ar-MA', 'tzm-MA', 'fr-MA']],
  ['MZ', 'Mozambique', '+258', 'MZN', 'Africa/Maputo', 'Africa', ['pt-MZ', 'vmw-MZ']],
  ['MM', 'Myanmar', '+95', 'MMK', 'Asia/Yangon', 'Asia', ['my-MM']],
  ['NA', 'Namibia', '+264', 'NAD', 'Africa/Windhoek', 'Africa', ['en-NA', 'af-NA']],
  ['NR', 'Nauru', '+674', 'AUD', 'Pacific/Nauru', 'Oceania', ['na-NR', 'en-NR']],
  ['NP', 'Nepal', '+977', 'NPR', 'Asia/Kathmandu', 'Asia', ['ne-NP', 'mai-NP']],
  ['NL', 'Netherlands', '+31', 'EUR', 'Europe/Amsterdam', 'Europe', ['nl-NL', 'fy-NL']],
  ['NC', 'New Caledonia', '+687', 'XPF', 'Pacific/Noumea', 'Oceania', ['fr-NC']],
  ['NZ', 'New Zealand', '+64', 'NZD', 'Pacific/Auckland', 'Oceania', ['en-NZ', 'mi-NZ']],
  ['NI', 'Nicaragua', '+505', 'NIO', 'America/Managua', 'North America', ['es-NI']],
  ['NE', 'Niger', '+227', 'XOF', 'Africa/Niamey', 'Africa', ['fr-NE', 'ha-NE']],
  ['NG', 'Nigeria', '+234', 'NGN', 'Africa/Lagos', 'Africa', ['en-NG', 'yo-NG', 'ha-NG', 'ig-NG']],
  ['NU', 'Niue', '+683', 'NZD', 'Pacific/Niue', 'Oceania', ['niu-NU', 'en-NU']],
  ['NF', 'Norfolk Island', '+672', 'AUD', 'Pacific/Norfolk', 'Oceania', ['en-NF']],
  ['MK', 'North Macedonia', '+389', 'MKD', 'Europe/Skopje', 'Europe', ['mk-MK', 'sq-MK']],
  ['MP', 'Northern Mariana Islands', '+1-670', 'USD', 'Pacific/Saipan', 'Oceania', ['en-MP', 'ch-MP']],
  ['NO', 'Norway', '+47', 'NOK', 'Europe/Oslo', 'Europe', ['nb-NO', 'nn-NO', 'se-NO']],
  ['OM', 'Oman', '+968', 'OMR', 'Asia/Muscat', 'Asia', ['ar-OM']],
  ['PK', 'Pakistan', '+92', 'PKR', 'Asia/Karachi', 'Asia', ['ur-PK', 'pa-PK', 'sd-PK', 'ps-PK']],
  ['PW', 'Palau', '+680', 'USD', 'Pacific/Palau', 'Oceania', ['pau-PW', 'en-PW']],
  ['PS', 'Palestine', '+970', 'ILS', 'Asia/Gaza', 'Asia', ['ar-PS']],
  ['PA', 'Panama', '+507', 'PAB', 'America/Panama', 'North America', ['es-PA']],
  ['PG', 'Papua New Guinea', '+675', 'PGK', 'Pacific/Port_Moresby', 'Oceania', ['tpi-PG', 'en-PG', 'ho-PG']],
  ['PY', 'Paraguay', '+595', 'PYG', 'America/Asuncion', 'South America', ['es-PY', 'gn-PY']],
  ['PE', 'Peru', '+51', 'PEN', 'America/Lima', 'South America', ['es-PE', 'qu-PE', 'ay-PE']],
  ['PH', 'Philippines', '+63', 'PHP', 'Asia/Manila', 'Asia', ['tl-PH', 'ceb-PH', 'en-PH']],
  ['PN', 'Pitcairn', '+64', 'NZD', 'Pacific/Pitcairn', 'Oceania', ['en-PN']],
  ['PL', 'Poland', '+48', 'PLN', 'Europe/Warsaw', 'Europe', ['pl-PL']],
  ['PT', 'Portugal', '+351', 'EUR', 'Europe/Lisbon', 'Europe', ['pt-PT']],
  ['PR', 'Puerto Rico', '+1-787', 'USD', 'America/Puerto_Rico', 'North America', ['es-PR', 'en-PR']],
  ['QA', 'Qatar', '+974', 'QAR', 'Asia/Qatar', 'Asia', ['ar-QA']],
  ['RE', 'Réunion', '+262', 'EUR', 'Indian/Reunion', 'Africa', ['fr-RE']],
  ['RO', 'Romania', '+40', 'RON', 'Europe/Bucharest', 'Europe', ['ro-RO']],
  ['RU', 'Russia', '+7', 'RUB', 'Europe/Moscow', 'Europe', ['ru-RU', 'tt-RU']],
  ['RW', 'Rwanda', '+250', 'RWF', 'Africa/Kigali', 'Africa', ['rw-RW', 'en-RW', 'fr-RW']],
  ['BL', 'Saint Barthélemy', '+590', 'EUR', 'America/St_Barthelemy', 'North America', ['fr-BL']],
  ['SH', 'Saint Helena, Ascension and Tristan da Cunha', '+290', 'SHP', 'Atlantic/St_Helena', 'Africa', ['en-SH']],
  ['KN', 'Saint Kitts and Nevis', '+1-869', 'XCD', 'America/St_Kitts', 'North America', ['en-KN']],
  ['LC', 'Saint Lucia', '+1-758', 'XCD', 'America/St_Lucia', 'North America', ['en-LC']],
  ['MF', 'Saint Martin (French part)', '+590', 'EUR', 'America/Marigot', 'North America', ['fr-MF']],
  ['PM', 'Saint Pierre and Miquelon', '+508', 'EUR', 'America/Miquelon', 'North America', ['fr-PM']],
  ['VC', 'Saint Vincent and the Grenadines', '+1-784', 'XCD', 'America/St_Vincent', 'North America', ['en-VC']],
  ['WS', 'Samoa', '+685', 'WST', 'Pacific/Apia', 'Oceania', ['sm-WS', 'en-WS']],
  ['SM', 'San Marino', '+378', 'EUR', 'Europe/San_Marino', 'Europe', ['it-SM']],
  ['ST', 'Sao Tome and Principe', '+239', 'STN', 'Africa/Sao_Tome', 'Africa', ['pt-ST']],
  ['SA', 'Saudi Arabia', '+966', 'SAR', 'Asia/Riyadh', 'Asia', ['ar-SA']],
  ['SN', 'Senegal', '+221', 'XOF', 'Africa/Dakar', 'Africa', ['fr-SN', 'wo-SN']],
  ['RS', 'Serbia', '+381', 'RSD', 'Europe/Belgrade', 'Europe', ['sr-RS']],
  ['SC', 'Seychelles', '+248', 'SCR', 'Indian/Mahe', 'Africa', ['crs-SC', 'en-SC', 'fr-SC']],
  ['SL', 'Sierra Leone', '+232', 'SLE', 'Africa/Freetown', 'Africa', ['en-SL', 'kri-SL']],
  ['SG', 'Singapore', '+65', 'SGD', 'Asia/Singapore', 'Asia', ['en-SG', 'zh-SG', 'ms-SG', 'ta-SG']],
  ['SX', 'Sint Maarten (Dutch part)', '+1-721', 'ANG', 'America/Lower_Princes', 'North America', ['nl-SX', 'en-SX']],
  ['SK', 'Slovakia', '+421', 'EUR', 'Europe/Bratislava', 'Europe', ['sk-SK']],
  ['SI', 'Slovenia', '+386', 'EUR', 'Europe/Ljubljana', 'Europe', ['sl-SI']],
  ['SB', 'Solomon Islands', '+677', 'SBD', 'Pacific/Guadalcanal', 'Oceania', ['en-SB', 'pis-SB']],
  ['SO', 'Somalia', '+252', 'SOS', 'Africa/Mogadishu', 'Africa', ['so-SO', 'ar-SO']],
  ['ZA', 'South Africa', '+27', 'ZAR', 'Africa/Johannesburg', 'Africa', ['en-ZA', 'zu-ZA', 'xh-ZA', 'af-ZA']],
  ['GS', 'South Georgia and the South Sandwich Islands', '+500', 'GBP', 'Atlantic/South_Georgia', 'South America', ['en-GS']],
  ['SS', 'South Sudan', '+211', 'SSP', 'Africa/Juba', 'Africa', ['en-SS']],
  ['ES', 'Spain', '+34', 'EUR', 'Europe/Madrid', 'Europe', ['es-ES', 'ca-ES', 'eu-ES', 'gl-ES']],
  ['LK', 'Sri Lanka', '+94', 'LKR', 'Asia/Colombo', 'Asia', ['si-LK', 'ta-LK']],
  ['SD', 'Sudan', '+249', 'SDG', 'Africa/Khartoum', 'Africa', ['ar-SD', 'en-SD']],
  ['SR', 'Suriname', '+597', 'SRD', 'America/Paramaribo', 'South America', ['nl-SR']],
  ['SJ', 'Svalbard and Jan Mayen', '+47', 'NOK', 'Arctic/Longyearbyen', 'Europe', ['nb-NO']],
  ['SE', 'Sweden', '+46', 'SEK', 'Europe/Stockholm', 'Europe', ['sv-SE']],
  ['CH', 'Switzerland', '+41', 'CHF', 'Europe/Zurich', 'Europe', ['de-CH', 'fr-CH', 'it-CH', 'rm-CH']],
  ['SY', 'Syria', '+963', 'SYP', 'Asia/Damascus', 'Asia', ['ar-SY']],
  ['TW', 'Taiwan', '+886', 'TWD', 'Asia/Taipei', 'Asia', ['zh-TW']],
  ['TJ', 'Tajikistan', '+992', 'TJS', 'Asia/Dushanbe', 'Asia', ['tg-TJ']],
  ['TZ', 'Tanzania', '+255', 'TZS', 'Africa/Dar_es_Salaam', 'Africa', ['sw-TZ', 'en-TZ']],
  ['TH', 'Thailand', '+66', 'THB', 'Asia/Bangkok', 'Asia', ['th-TH']],
  ['TL', 'Timor-Leste', '+670', 'USD', 'Asia/Dili', 'Asia', ['tet-TL', 'pt-TL']],
  ['TG', 'Togo', '+228', 'XOF', 'Africa/Lome', 'Africa', ['fr-TG', 'ee-TG']],
  ['TK', 'Tokelau', '+690', 'NZD', 'Pacific/Fakaofo', 'Oceania', ['tkl-TK', 'en-TK']],
  ['TO', 'Tonga', '+676', 'TOP', 'Pacific/Tongatapu', 'Oceania', ['to-TO', 'en-TO']],
  ['TT', 'Trinidad and Tobago', '+1-868', 'TTD', 'America/Port_of_Spain', 'North America', ['en-TT']],
  ['TN', 'Tunisia', '+216', 'TND', 'Africa/Tunis', 'Africa', ['ar-TN', 'fr-TN']],
  ['TR', 'Turkey', '+90', 'TRY', 'Europe/Istanbul', 'Asia', ['tr-TR', 'ku-TR']],
  ['TM', 'Turkmenistan', '+993', 'TMT', 'Asia/Ashgabat', 'Asia', ['tk-TM']],
  ['TC', 'Turks and Caicos Islands', '+1-649', 'USD', 'America/Grand_Turk', 'North America', ['en-TC']],
  ['TV', 'Tuvalu', '+688', 'AUD', 'Pacific/Funafuti', 'Oceania', ['tvl-TV', 'en-TV']],
  ['UG', 'Uganda', '+256', 'UGX', 'Africa/Kampala', 'Africa', ['en-UG', 'sw-UG', 'lg-UG']],
  ['UA', 'Ukraine', '+380', 'UAH', 'Europe/Kyiv', 'Europe', ['uk-UA']],
  ['AE', 'United Arab Emirates', '+971', 'AED', 'Asia/Dubai', 'Asia', ['ar-AE', 'en-AE']],
  ['GB', 'United Kingdom', '+44', 'GBP', 'Europe/London', 'Europe', ['en-GB', 'cy-GB', 'gd-GB']],
  ['US', 'United States', '+1', 'USD', 'America/New_York', 'North America', ['en-US', 'es-US', 'nv-US', 'haw-US']],
  ['UM', 'United States Minor Outlying Islands', '+1', 'USD', 'Pacific/Wake', 'Oceania', ['en-US']],
  ['UY', 'Uruguay', '+598', 'UYU', 'America/Montevideo', 'South America', ['es-UY']],
  ['UZ', 'Uzbekistan', '+998', 'UZS', 'Asia/Tashkent', 'Asia', ['uz-UZ']],
  ['VU', 'Vanuatu', '+678', 'VUV', 'Pacific/Efate', 'Oceania', ['bi-VU', 'en-VU', 'fr-VU']],
  ['VE', 'Venezuela', '+58', 'VES', 'America/Caracas', 'South America', ['es-VE']],
  ['VN', 'Viet Nam', '+84', 'VND', 'Asia/Ho_Chi_Minh', 'Asia', ['vi-VN']],
  ['VG', 'Virgin Islands (British)', '+1-284', 'USD', 'America/Tortola', 'North America', ['en-VG']],
  ['VI', 'Virgin Islands (U.S.)', '+1-340', 'USD', 'America/St_Thomas', 'North America', ['en-VI']],
  ['WF', 'Wallis and Futuna', '+681', 'XPF', 'Pacific/Wallis', 'Oceania', ['fr-WF']],
  ['EH', 'Western Sahara', '+212', 'MAD', 'Africa/El_Aaiun', 'Africa', ['ar-EH']],
  ['YE', 'Yemen', '+967', 'YER', 'Asia/Aden', 'Asia', ['ar-YE']],
  ['ZM', 'Zambia', '+260', 'ZMW', 'Africa/Lusaka', 'Africa', ['en-ZM', 'bem-ZM']],
  ['ZW', 'Zimbabwe', '+263', 'ZWL', 'Africa/Harare', 'Africa', ['en-ZW', 'sn-ZW', 'nd-ZW']],
];

export const GLOBAL_COUNTRIES: CountryLocaleMeta[] = RAW_COUNTRIES.map(
  ([iso3166, name, dialCode, currency, timezone, region, languages]) => ({
    iso3166,
    name,
    flag: isoToFlag(iso3166),
    dialCode,
    currency,
    timezone,
    region,
    languages,
  }),
);

export const GLOBAL_LANGUAGES: LanguageCatalogueEntry[] = [
  // Asia
  { bcp47: 'en-IN', iso639_1: 'en', iso639_2: 'eng', iso639_3: 'eng', englishName: 'English (India)', nativeName: 'English (India)', family: 'Indo-European', region: 'Asia', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'hi-IN', iso639_1: 'hi', iso639_2: 'hin', iso639_3: 'hin', englishName: 'Hindi', nativeName: 'हिन्दी', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'mr-IN', iso639_1: 'mr', iso639_2: 'mar', iso639_3: 'mar', englishName: 'Marathi', nativeName: 'मराठी', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'bn-IN', iso639_1: 'bn', iso639_2: 'ben', iso639_3: 'ben', englishName: 'Bengali', nativeName: 'বাংলা', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ta-IN', iso639_1: 'ta', iso639_2: 'tam', iso639_3: 'tam', englishName: 'Tamil', nativeName: 'தமிழ்', family: 'Dravidian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'te-IN', iso639_1: 'te', iso639_2: 'tel', iso639_3: 'tel', englishName: 'Telugu', nativeName: 'తెలుగు', family: 'Dravidian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'gu-IN', iso639_1: 'gu', iso639_2: 'guj', iso639_3: 'guj', englishName: 'Gujarati', nativeName: 'ગુજરાતી', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'kn-IN', iso639_1: 'kn', iso639_2: 'kan', iso639_3: 'kan', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', family: 'Dravidian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ml-IN', iso639_1: 'ml', iso639_2: 'mal', iso639_3: 'mal', englishName: 'Malayalam', nativeName: 'മലയാളം', family: 'Dravidian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'pa-IN', iso639_1: 'pa', iso639_2: 'pan', iso639_3: 'pan', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ur-PK', iso639_1: 'ur', iso639_2: 'urd', iso639_3: 'urd', englishName: 'Urdu', nativeName: 'اردو', family: 'Indo-Aryan', region: 'Asia', direction: 'rtl', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ne-NP', iso639_1: 'ne', iso639_2: 'nep', iso639_3: 'npi', englishName: 'Nepali', nativeName: 'नेपाली', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'si-LK', iso639_1: 'si', iso639_2: 'sin', iso639_3: 'sin', englishName: 'Sinhala', nativeName: 'සිංහල', family: 'Indo-Aryan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'zh-CN', iso639_1: 'zh', iso639_2: 'zho', iso639_3: 'cmn', englishName: 'Mandarin Chinese', nativeName: '中文 (简体)', family: 'Sino-Tibetan', region: 'Asia', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'yue-HK', iso639_2: 'yue', iso639_3: 'yue', englishName: 'Cantonese', nativeName: '粵語', family: 'Sino-Tibetan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ja-JP', iso639_1: 'ja', iso639_2: 'jpn', iso639_3: 'jpn', englishName: 'Japanese', nativeName: '日本語', family: 'Japonic', region: 'Asia', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'ko-KR', iso639_1: 'ko', iso639_2: 'kor', iso639_3: 'kor', englishName: 'Korean', nativeName: '한국어', family: 'Koreanic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'vi-VN', iso639_1: 'vi', iso639_2: 'vie', iso639_3: 'vie', englishName: 'Vietnamese', nativeName: 'Tiếng Việt', family: 'Austroasiatic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'th-TH', iso639_1: 'th', iso639_2: 'tha', iso639_3: 'tha', englishName: 'Thai', nativeName: 'ไทย', family: 'Kra-Dai', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'id-ID', iso639_1: 'id', iso639_2: 'ind', iso639_3: 'ind', englishName: 'Indonesian', nativeName: 'Bahasa Indonesia', family: 'Austronesian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'ms-MY', iso639_1: 'ms', iso639_2: 'msa', iso639_3: 'zlm', englishName: 'Malay', nativeName: 'Bahasa Melayu', family: 'Austronesian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'tl-PH', iso639_1: 'tl', iso639_2: 'tgl', iso639_3: 'tgl', englishName: 'Tagalog / Filipino', nativeName: 'Tagalog', family: 'Austronesian', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'km-KH', iso639_1: 'km', iso639_2: 'khm', iso639_3: 'khm', englishName: 'Khmer', nativeName: 'ភាសាខ្មែរ', family: 'Austroasiatic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'my-MM', iso639_1: 'my', iso639_2: 'mya', iso639_3: 'mya', englishName: 'Burmese', nativeName: 'မြန်မာစာ', family: 'Sino-Tibetan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'ar-AE', iso639_1: 'ar', iso639_2: 'ara', iso639_3: 'arb', englishName: 'Arabic (Gulf)', nativeName: 'العربية', family: 'Afro-Asiatic', region: 'Asia', direction: 'rtl', uiTranslated: true, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'he-IL', iso639_1: 'he', iso639_2: 'heb', iso639_3: 'heb', englishName: 'Hebrew', nativeName: 'עברית', family: 'Afro-Asiatic', region: 'Asia', direction: 'rtl', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'fa-IR', iso639_1: 'fa', iso639_2: 'fas', iso639_3: 'pes', englishName: 'Persian (Farsi)', nativeName: 'فارسی', family: 'Indo-Iranian', region: 'Asia', direction: 'rtl', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'tr-TR', iso639_1: 'tr', iso639_2: 'tur', iso639_3: 'tur', englishName: 'Turkish', nativeName: 'Türkçe', family: 'Turkic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'kk-KZ', iso639_1: 'kk', iso639_2: 'kaz', iso639_3: 'kaz', englishName: 'Kazakh', nativeName: 'Қазақ тілі', family: 'Turkic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'uz-UZ', iso639_1: 'uz', iso639_2: 'uzb', iso639_3: 'uzn', englishName: 'Uzbek', nativeName: 'Oʻzbekcha', family: 'Turkic', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'bo-CN', iso639_1: 'bo', iso639_2: 'bod', iso639_3: 'bod', englishName: 'Tibetan', nativeName: 'བོད་སྐད་', family: 'Sino-Tibetan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'dz-BT', iso639_1: 'dz', iso639_2: 'dzo', iso639_3: 'dzo', englishName: 'Dzongkha', nativeName: 'རྫོང་ཁ', family: 'Sino-Tibetan', region: 'Asia', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },

  // Europe
  { bcp47: 'en-GB', iso639_1: 'en', iso639_2: 'eng', iso639_3: 'eng', englishName: 'English (UK)', nativeName: 'English (UK)', family: 'Indo-European', region: 'Europe', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'es-ES', iso639_1: 'es', iso639_2: 'spa', iso639_3: 'spa', englishName: 'Spanish', nativeName: 'Español', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'fr-FR', iso639_1: 'fr', iso639_2: 'fra', iso639_3: 'fra', englishName: 'French', nativeName: 'Français', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'de-DE', iso639_1: 'de', iso639_2: 'deu', iso639_3: 'deu', englishName: 'German', nativeName: 'Deutsch', family: 'Germanic', region: 'Europe', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'it-IT', iso639_1: 'it', iso639_2: 'ita', iso639_3: 'ita', englishName: 'Italian', nativeName: 'Italiano', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'pt-PT', iso639_1: 'pt', iso639_2: 'por', iso639_3: 'por', englishName: 'Portuguese (Portugal)', nativeName: 'Português', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'nl-NL', iso639_1: 'nl', iso639_2: 'nld', iso639_3: 'nld', englishName: 'Dutch', nativeName: 'Nederlands', family: 'Germanic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'pl-PL', iso639_1: 'pl', iso639_2: 'pol', iso639_3: 'pol', englishName: 'Polish', nativeName: 'Polski', family: 'Slavic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'uk-UA', iso639_1: 'uk', iso639_2: 'ukr', iso639_3: 'ukr', englishName: 'Ukrainian', nativeName: 'Українська', family: 'Slavic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'ru-RU', iso639_1: 'ru', iso639_2: 'rus', iso639_3: 'rus', englishName: 'Russian', nativeName: 'Русский', family: 'Slavic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'sv-SE', iso639_1: 'sv', iso639_2: 'swe', iso639_3: 'swe', englishName: 'Swedish', nativeName: 'Svenska', family: 'Germanic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'nb-NO', iso639_1: 'nb', iso639_2: 'nob', iso639_3: 'nob', englishName: 'Norwegian Bokmål', nativeName: 'Norsk bokmål', family: 'Germanic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'da-DK', iso639_1: 'da', iso639_2: 'dan', iso639_3: 'dan', englishName: 'Danish', nativeName: 'Dansk', family: 'Germanic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'fi-FI', iso639_1: 'fi', iso639_2: 'fin', iso639_3: 'fin', englishName: 'Finnish', nativeName: 'Suomi', family: 'Uralic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'el-GR', iso639_1: 'el', iso639_2: 'ell', iso639_3: 'ell', englishName: 'Greek', nativeName: 'Ελληνικά', family: 'Hellenic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'ro-RO', iso639_1: 'ro', iso639_2: 'ron', iso639_3: 'ron', englishName: 'Romanian', nativeName: 'Română', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'cs-CZ', iso639_1: 'cs', iso639_2: 'ces', iso639_3: 'ces', englishName: 'Czech', nativeName: 'Čeština', family: 'Slavic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Integration Required' },
  { bcp47: 'hu-HU', iso639_1: 'hu', iso639_2: 'hun', iso639_3: 'hun', englishName: 'Hungarian', nativeName: 'Magyar', family: 'Uralic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'ca-ES', iso639_1: 'ca', iso639_2: 'cat', iso639_3: 'cat', englishName: 'Catalan', nativeName: 'Català', family: 'Romance', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'eu-ES', iso639_1: 'eu', iso639_2: 'eus', iso639_3: 'eus', englishName: 'Basque', nativeName: 'Euskara', family: 'Language isolate', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'cy-GB', iso639_1: 'cy', iso639_2: 'cym', iso639_3: 'cym', englishName: 'Welsh', nativeName: 'Cymraeg', family: 'Celtic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'ga-IE', iso639_1: 'ga', iso639_2: 'gle', iso639_3: 'gle', englishName: 'Irish', nativeName: 'Gaeilge', family: 'Celtic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'se-NO', iso639_1: 'se', iso639_2: 'sme', iso639_3: 'sme', englishName: 'Northern Sámi', nativeName: 'Davvisámegiella', family: 'Uralic', region: 'Europe', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },

  // Africa
  { bcp47: 'sw-KE', iso639_1: 'sw', iso639_2: 'swa', iso639_3: 'swh', englishName: 'Swahili', nativeName: 'Kiswahili', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'yo-NG', iso639_1: 'yo', iso639_2: 'yor', iso639_3: 'yor', englishName: 'Yoruba', nativeName: 'Èdè Yorùbá', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'ha-NG', iso639_1: 'ha', iso639_2: 'hau', iso639_3: 'hau', englishName: 'Hausa', nativeName: 'Hausa', family: 'Afro-Asiatic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'ig-NG', iso639_1: 'ig', iso639_2: 'ibo', iso639_3: 'ibo', englishName: 'Igbo', nativeName: 'Asụsụ Igbo', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'am-ET', iso639_1: 'am', iso639_2: 'amh', iso639_3: 'amh', englishName: 'Amharic', nativeName: 'አማርኛ', family: 'Afro-Asiatic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'om-ET', iso639_1: 'om', iso639_2: 'orm', iso639_3: 'gaz', englishName: 'Oromo', nativeName: 'Afaan Oromoo', family: 'Afro-Asiatic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'zu-ZA', iso639_1: 'zu', iso639_2: 'zul', iso639_3: 'zul', englishName: 'Zulu', nativeName: 'isiZulu', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'xh-ZA', iso639_1: 'xh', iso639_2: 'xho', iso639_3: 'xho', englishName: 'Xhosa', nativeName: 'isiXhosa', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'af-ZA', iso639_1: 'af', iso639_2: 'afr', iso639_3: 'afr', englishName: 'Afrikaans', nativeName: 'Afrikaans', family: 'Germanic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Partial', speechSupport: 'Not Available' },
  { bcp47: 'so-SO', iso639_1: 'so', iso639_2: 'som', iso639_3: 'som', englishName: 'Somali', nativeName: 'Soomaali', family: 'Afro-Asiatic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'rw-RW', iso639_1: 'rw', iso639_2: 'kin', iso639_3: 'kin', englishName: 'Kinyarwanda', nativeName: 'Ikinyarwanda', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'mg-MG', iso639_1: 'mg', iso639_2: 'mlg', iso639_3: 'plt', englishName: 'Malagasy', nativeName: 'Malagasy', family: 'Austronesian', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'wo-SN', iso639_1: 'wo', iso639_2: 'wol', iso639_3: 'wol', englishName: 'Wolof', nativeName: 'Wolof', family: 'Niger-Congo', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'tzm-MA', iso639_2: 'tzm', iso639_3: 'tzm', englishName: 'Central Atlas Tamazight', nativeName: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', family: 'Afro-Asiatic', region: 'Africa', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },

  // North America
  { bcp47: 'en-US', iso639_1: 'en', iso639_2: 'eng', iso639_3: 'eng', englishName: 'English (United States)', nativeName: 'English', family: 'Indo-European', region: 'North America', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'es-MX', iso639_1: 'es', iso639_2: 'spa', iso639_3: 'spa', englishName: 'Spanish (Mexico)', nativeName: 'Español (México)', family: 'Romance', region: 'North America', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'fr-CA', iso639_1: 'fr', iso639_2: 'fra', iso639_3: 'fra', englishName: 'French (Canada)', nativeName: 'Français (Canada)', family: 'Romance', region: 'North America', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'ht-HT', iso639_1: 'ht', iso639_2: 'hat', iso639_3: 'hat', englishName: 'Haitian Creole', nativeName: 'Kreyòl ayisyen', family: 'Creole', region: 'North America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'nah-MX', iso639_2: 'nah', iso639_3: 'nhe', englishName: 'Nahuatl', nativeName: 'Nāhuatl', family: 'Uto-Aztecan', region: 'North America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'iu-CA', iso639_1: 'iu', iso639_2: 'iku', iso639_3: 'iku', englishName: 'Inuktitut', nativeName: 'ᐃᓄᒃᑎᑐᑦ', family: 'Eskaleut', region: 'North America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'nv-US', iso639_1: 'nv', iso639_2: 'nav', iso639_3: 'nav', englishName: 'Navajo', nativeName: 'Diné bizaad', family: 'Na-Dene', region: 'North America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },

  // South America
  { bcp47: 'pt-BR', iso639_1: 'pt', iso639_2: 'por', iso639_3: 'por', englishName: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)', family: 'Romance', region: 'South America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'es-AR', iso639_1: 'es', iso639_2: 'spa', iso639_3: 'spa', englishName: 'Spanish (Latin America)', nativeName: 'Español (LatAm)', family: 'Romance', region: 'South America', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'qu-PE', iso639_1: 'qu', iso639_2: 'que', iso639_3: 'quz', englishName: 'Quechua (Cusco)', nativeName: 'Runasimi', family: 'Quechuan', region: 'South America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'gn-PY', iso639_1: 'gn', iso639_2: 'grn', iso639_3: 'gug', englishName: 'Guaraní', nativeName: "Avañe'ẽ", family: 'Tupian', region: 'South America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'ay-BO', iso639_1: 'ay', iso639_2: 'aym', iso639_3: 'ayr', englishName: 'Aymara', nativeName: 'Aymar aru', family: 'Aymaran', region: 'South America', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },

  // Oceania
  { bcp47: 'en-AU', iso639_1: 'en', iso639_2: 'eng', iso639_3: 'eng', englishName: 'English (Australia)', nativeName: 'English (Australia)', family: 'Indo-European', region: 'Oceania', direction: 'ltr', uiTranslated: true, aiTextSupport: 'Full', speechSupport: 'Integration Required' },
  { bcp47: 'mi-NZ', iso639_1: 'mi', iso639_2: 'mri', iso639_3: 'mri', englishName: 'Māori', nativeName: 'Te Reo Māori', family: 'Austronesian', region: 'Oceania', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'sm-WS', iso639_1: 'sm', iso639_2: 'smo', iso639_3: 'smo', englishName: 'Samoan', nativeName: 'Gagana Samoa', family: 'Austronesian', region: 'Oceania', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Experimental', speechSupport: 'Not Available' },
  { bcp47: 'fj-FJ', iso639_1: 'fj', iso639_2: 'fij', iso639_3: 'fij', englishName: 'Fijian', nativeName: 'Na Vosa Vakaviti', family: 'Austronesian', region: 'Oceania', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
  { bcp47: 'tpi-PG', iso639_2: 'tpi', iso639_3: 'tpi', englishName: 'Tok Pisin', nativeName: 'Tok Pisin', family: 'Creole', region: 'Oceania', direction: 'ltr', uiTranslated: false, aiTextSupport: 'Not Connected', speechSupport: 'Not Available' },
];

export type UiLocaleCode = 'en' | 'es' | 'fr' | 'de' | 'hi' | 'ar' | 'ja' | 'zh';

export const UI_TRANSLATIONS: Record<
  UiLocaleCode,
  {
    dashboard: string;
    departments: string;
    marketplace: string;
    orchestration: string;
    datasets: string;
    workflows: string;
    approvals: string;
    analytics: string;
    webstudio: string;
    brandStudio: string;
    lingua: string;
    notifications: string;
    billing: string;
    admin: string;
    profile: string;
    settings: string;
  }
> = {
  en: {
    dashboard: 'Executive Dashboard',
    departments: 'AI Departments',
    marketplace: 'Agent Marketplace',
    orchestration: 'Multi-Agent Center',
    datasets: 'Dataset Management',
    workflows: 'Workflow Studio',
    approvals: 'Approval Center',
    analytics: 'Analytics & Reports',
    webstudio: 'WebStudio Builder',
    brandStudio: 'Brand Studio',
    lingua: 'Global Languages',
    notifications: 'Notifications',
    billing: 'Subscriptions',
    admin: 'Admin Console',
    profile: 'User Profile',
    settings: 'Settings',
  },
  es: {
    dashboard: 'Panel Ejecutivo',
    departments: 'Departamentos IA',
    marketplace: 'Mercado de Agentes',
    orchestration: 'Centro Multi-Agente',
    datasets: 'Gestión de Datos',
    workflows: 'Estudio de Flujos',
    approvals: 'Centro de Aprobación',
    analytics: 'Analítica e Informes',
    webstudio: 'WebStudio IA',
    brandStudio: 'Estudio de Marca',
    lingua: 'Idiomas Globales',
    notifications: 'Notificaciones',
    billing: 'Suscripciones',
    admin: 'Panel Admin',
    profile: 'Perfil de Usuario',
    settings: 'Configuración',
  },
  fr: {
    dashboard: 'Tableau Exécutif',
    departments: 'Départements IA',
    marketplace: 'Place des Agents',
    orchestration: 'Centre Multi-Agents',
    datasets: 'Jeux de Données',
    workflows: 'Studio Automations',
    approvals: 'Centre d’Approbation',
    analytics: 'Analyses & Rapports',
    webstudio: 'WebStudio IA',
    brandStudio: 'Studio Marque',
    lingua: 'Langues Mondiales',
    notifications: 'Notifications',
    billing: 'Abonnements',
    admin: 'Console Admin',
    profile: 'Profil Utilisateur',
    settings: 'Paramètres',
  },
  de: {
    dashboard: 'Executive-Dashboard',
    departments: 'KI-Abteilungen',
    marketplace: 'Agenten-Marktplatz',
    orchestration: 'Multi-Agenten-Zentrale',
    datasets: 'Datensatzverwaltung',
    workflows: 'Workflow-Studio',
    approvals: 'Freigabecenter',
    analytics: 'Analytik & Berichte',
    webstudio: 'WebStudio Builder',
    brandStudio: 'Markenstudio',
    lingua: 'Globale Sprachen',
    notifications: 'Benachrichtigungen',
    billing: 'Abonnements',
    admin: 'Admin-Konsole',
    profile: 'Benutzerprofil',
    settings: 'Einstellungen',
  },
  hi: {
    dashboard: 'एक्जीक्यूटिव डैशबोर्ड',
    departments: 'AI विभाग',
    marketplace: 'एजेंट मार्केटप्लेस',
    orchestration: 'मल्टी-एजेंट केंद्र',
    datasets: 'डेटासेट प्रबंधन',
    workflows: 'वर्कफ़्लो स्टूडियो',
    approvals: 'अनुमोदन केंद्र',
    analytics: 'विश्लेषण और रिपोर्ट',
    webstudio: 'वेबस्टूडियो बिल्डर',
    brandStudio: 'ब्रांड स्टूडियो',
    lingua: 'वैश्विक भाषाएँ',
    notifications: 'सूचनाएँ',
    billing: 'सदस्यता योजनाएँ',
    admin: 'एडमिन डैशबोर्ड',
    profile: 'उपयोगकर्ता प्रोफ़ाइल',
    settings: 'सेटिंग्स',
  },
  ar: {
    dashboard: 'لوحة القيادة التنفيذية',
    departments: 'أقسام الذكاء الاصطناعي',
    marketplace: 'سوق الوكلاء',
    orchestration: 'مركز التنسيق متعدد الوكلاء',
    datasets: 'إدارة البيانات',
    workflows: 'استوديو الأتمتة',
    approvals: 'مركز الموافقات',
    analytics: 'التحليلات والتقارير',
    webstudio: 'منشئ المواقع WebStudio',
    brandStudio: 'استوديو العلامة التجارية',
    lingua: 'اللغات العالمية',
    notifications: 'الإشعارات',
    billing: 'الاشتراكات',
    admin: 'لوحة الإدارة',
    profile: 'ملف المستخدم',
    settings: 'الإعدادات',
  },
  ja: {
    dashboard: 'エグゼクティブダッシュボード',
    departments: 'AI部門ディレクトリ',
    marketplace: 'エージェント市場',
    orchestration: 'マルチエージェント統合',
    datasets: 'データセット管理',
    workflows: 'ワークフロー自動化',
    approvals: '承認センター',
    analytics: '分析とレポート',
    webstudio: 'WebStudio ビルダー',
    brandStudio: 'ブランドスタジオ',
    lingua: '多言語・地域設定',
    notifications: '通知センター',
    billing: 'サブスクリプション',
    admin: '管理コンソール',
    profile: 'ユーザープロフィール',
    settings: '設定',
  },
  zh: {
    dashboard: '高管仪表盘',
    departments: 'AI 部门目录',
    marketplace: '智能体市场',
    orchestration: '多智能体编排中心',
    datasets: '数据集管理',
    workflows: '工作流工作室',
    approvals: '审批中心',
    analytics: '商业分析与报告',
    webstudio: 'WebStudio 建站',
    brandStudio: '品牌工作室',
    lingua: '全球语言系统',
    notifications: '通知中心',
    billing: '订阅管理',
    admin: '管理控制台',
    profile: '个人资料',
    settings: '系统设置',
  },
};

export function getUiLabels(bcp47: string) {
  const short = (bcp47 || 'en').split('-')[0].toLowerCase() as UiLocaleCode;
  return UI_TRANSLATIONS[short] ?? UI_TRANSLATIONS.en;
}

export function getScriptDirection(bcp47: string): 'ltr' | 'rtl' {
  const match = GLOBAL_LANGUAGES.find(
    (l) => l.bcp47.toLowerCase() === bcp47.toLowerCase(),
  );
  if (match) return match.direction;
  return /^(ar|he|fa|ur)/i.test(bcp47) ? 'rtl' : 'ltr';
}

export function formatLocalizedCurrency(
  amount: number,
  currency: string,
  locale: string,
): string {
  try {
    return new Intl.NumberFormat(locale || 'en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatLocalizedDate(
  isoDate: string,
  locale: string,
  timezone?: string,
): string {
  try {
    return new Intl.DateTimeFormat(locale || 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleString();
  }
}
