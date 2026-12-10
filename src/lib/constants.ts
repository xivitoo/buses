import type {ServiceType} from '../types/gtfs';

export const SUITE_URL = 'https://xiviot.com/';
export const APP_CANONICAL_URL = 'https://xiviot.com/buses';
export const KOFI_URL = 'https://ko-fi.com/U1D02BMLEE';
export const BUS_LOCATOR_URL = 'https://nap.transportes.gob.es/ConjuntoDato/Detail/932';
export const NAP_DATASET_URL = 'https://nap.transportes.gob.es/ConjuntoDato/Detail/932';

export const BRAND_LOGO_PATH =
  'assets/aistudio/Gemini_Generated_Image_9g1zvy9g1zvy9g1z_50edfcb3.jpeg';

export const STORAGE_KEYS = {
  THEME: 'xiviot-buses-theme',
  FAVORITES: 'xiviot-buses-favorites',
  LOCATOR_CODE: 'xiviot-buses-locator-code',
  KOFI_NEXT_SHOW_AT: 'xiviot-buses-kofi-next-at',
} as const;

export const KOFI_INITIAL_DELAY_MS = 120_000; // 2 minutos
export const KOFI_REPEAT_DELAY_MS = 600_000; // 10 minutos

export interface ServiceColorConfig {
  label: ServiceType;
  hex: string;
  darkHex: string;
  description: string;
}

/**
 * Única excepción cromática permitida en la aplicación:
 * Directo (#62C74E), Supra (#4E8DC7), Nocturno (#C74E4E), Normal (#525252 / #a3a3a3 en oscuro)
 */
export const SERVICE_COLORS: Record<ServiceType, ServiceColorConfig> = {
  Directo: {
    label: 'Directo',
    hex: '#62C74E',
    darkHex: '#62C74E',
    description: 'Servicios directos y exprés',
  },
  Supra: {
    label: 'Supra',
    hex: '#4E8DC7',
    darkHex: '#4E8DC7',
    description: 'Gama alta Supra / Eurobus',
  },
  Nocturno: {
    label: 'Nocturno',
    hex: '#C74E4E',
    darkHex: '#C74E4E',
    description: 'Salidas nocturnas y búho',
  },
  Normal: {
    label: 'Normal',
    hex: '#525252',
    darkHex: '#a3a3a3',
    description: 'Líneas regulares y comarcales',
  },
};

export const SERVICE_FILTERS: readonly ('Todos' | ServiceType)[] = [
  'Todos',
  'Directo',
  'Supra',
  'Normal',
  'Nocturno',
];

export const QUICK_FAVORITE_TAGS = ['Casa', 'Trabajo', 'Uni'] as const;
