import type {ServiceType} from '../types/gtfs';

export const SUITE_URL = 'https://xiviot.com/';
export const APP_CANONICAL_URL = 'https://xiviot.com/buses';
export const KOFI_URL = 'https://ko-fi.com/U1D02BMLEE';
export const BUS_LOCATOR_URL = 'https://www.alsa.es/a-bordo/localiza-tu-bus';
export const NAP_DATASET_URL = 'https://nap.transportes.gob.es/ConjuntoDato/Detail/932';

export const BRAND_LOGO_PATH =
  'assets/aistudio/Gemini_Generated_Image_9g1zvy9g1zvy9g1z_50edfcb3.jpeg';

export const STORAGE_KEYS = {
  THEME: 'xiviot-theme',
  FAVORITES: 'xiviot-buses-favorites',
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
 * Colores de identificación por tipo de servicio integrados con M3 Adriatic Teal:
 * Directo (#1e6b47 / #86d8ad), Supra (#4b607c / #b3c8e8), Nocturno (#ba1a1a / #ffb4ab), Normal (#4a6363 / #b0cccb)
 */
export const SERVICE_COLORS: Record<ServiceType, ServiceColorConfig> = {
  Directo: {
    label: 'Directo',
    hex: '#1e6b47',
    darkHex: '#86d8ad',
    description: 'Servicios directos y exprés',
  },
  Supra: {
    label: 'Supra',
    hex: '#4b607c',
    darkHex: '#b3c8e8',
    description: 'Gama alta Supra / Eurobus',
  },
  Nocturno: {
    label: 'Nocturno',
    hex: '#ba1a1a',
    darkHex: '#ffb4ab',
    description: 'Salidas nocturnas y búho',
  },
  Normal: {
    label: 'Normal',
    hex: '#4a6363',
    darkHex: '#b0cccb',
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
