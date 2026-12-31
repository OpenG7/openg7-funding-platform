import type { Page } from '@playwright/test';

import type {
  PilotAppearance,
  PilotTheme
} from '../../../apps/funding-web/src/app/features/funding/services/pilot-appearance.service.js';

export type { PilotTheme };

export const premiumAppearanceKey = 'openg7.pilotage.appearance.v1';

// Independent expected values for computed styles, including the three legacy IDs.
type Colors = readonly [foreground: string, background: string];
interface Palette {
  background: string;
  sidebar: string;
  panel: string;
  border: string;
  text: string;
  focus: string;
  neutral: Colors;
  success: Colors;
  warning: Colors;
  danger: Colors;
  blue: Colors;
}
export const palettes = {
  mineral: {
    background: '#f5f7fb',
    sidebar: '#f7f9fc',
    panel: '#ffffff',
    border: '#d8e0ec',
    text: '#172b50',
    focus: '#356a9f',
    neutral: ['#52627b', '#f5f7fb'],
    success: ['#236342', '#eaf6ee'],
    warning: ['#805411', '#fff4d6'],
    danger: ['#a52d3e', '#fcecef'],
    blue: ['#365d88', '#edf3fa']
  },
  night: {
    background: '#0b1727',
    sidebar: '#0d1b2c',
    panel: '#142338',
    border: '#40566f',
    text: '#f1f5fc',
    focus: '#9edaff',
    neutral: ['#bdcbe0', '#102033'],
    success: ['#a1e7b1', '#163c2e'],
    warning: ['#ffda85', '#3b3020'],
    danger: ['#ffb5bc', '#402630'],
    blue: ['#9edaff', '#243d53']
  },
  graphite: {
    background: '#191b1f',
    sidebar: '#1e2126',
    panel: '#25292f',
    border: '#56616e',
    text: '#f3f4f6',
    focus: '#c2e3ff',
    neutral: ['#c4cbd5', '#202429'],
    success: ['#a7dfbc', '#263c32'],
    warning: ['#f5d494', '#413725'],
    danger: ['#ffbcc9', '#462c35'],
    blue: ['#b0d2eb', '#38434f']
  },
  builders: {
    background: '#061827',
    sidebar: '#071f34',
    panel: '#082b47',
    border: '#6791ad',
    text: '#f8f5e9',
    focus: '#ffdc73',
    neutral: ['#b9ccdd', '#06213a'],
    success: ['#82edbb', '#103f37'],
    warning: ['#ffda84', '#3d3119'],
    danger: ['#ffb3b6', '#472338'],
    blue: ['#50e1ef', '#12415b']
  },
  samara: {
    background: '#281c35',
    sidebar: '#321f3d',
    panel: '#422b4b',
    border: '#ae8ac4',
    text: '#fff4ef',
    focus: '#ffe1a4',
    neutral: ['#e7d1ef', '#382442'],
    success: ['#a7edca', '#254336'],
    warning: ['#ffda91', '#49341c'],
    danger: ['#ffb8bf', '#542435'],
    blue: ['#efbcff', '#5c3862']
  },
  kingdom: {
    background: '#102e28',
    sidebar: '#0b241f',
    panel: '#173e34',
    border: '#76ab92',
    text: '#fff4da',
    focus: '#ffda87',
    neutral: ['#d0e6ce', '#14362e'],
    success: ['#b2f9bc', '#174834'],
    warning: ['#ffe09b', '#45351f'],
    danger: ['#ffc0b5', '#492732'],
    blue: ['#9becc4', '#265646']
  }
} satisfies Record<PilotTheme, Palette>;

export const adminThemes = Object.keys(palettes) as PilotTheme[];

// The script that runs before Angular must also read older or invalid preferences.
export const startupAppearances = [
  ...adminThemes.map((theme) => ({
    name: theme,
    stored: JSON.stringify({ theme, reduceMotion: true }),
    theme,
    density: 'comfortable',
    reduceMotion: true
  })),
  ...[
    { name: 'fresh browser', stored: null },
    { name: 'invalid storage', stored: '{invalid' },
    { name: 'unknown palette', stored: '{"theme":"unknown"}' }
  ].map((input) => ({
    ...input,
    theme: 'mineral',
    density: 'comfortable',
    reduceMotion: false
  })),
  {
    name: 'saved choice',
    stored: JSON.stringify({ theme: 'graphite', density: 'compact' }),
    theme: 'graphite',
    density: 'compact',
    reduceMotion: false
  }
];

export async function prepareAppearanceBeforeAngular(
  page: Page,
  stored: string | null
) {
  await page.addInitScript(
    ({ key, stored }) => {
      if (stored === null) localStorage.removeItem(key);
      else localStorage.setItem(key, stored);
    },
    { key: premiumAppearanceKey, stored }
  );
  await page.route('**/main-*.js', (route) => route.abort());
}

export function rgb(hex: string): string {
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16)
  );
  return `rgb(${channels.join(', ')})`;
}

export async function seedAdminTheme(
  page: Page,
  theme: PilotTheme,
  language?: string
) {
  await page.addInitScript(
    ({ key, theme, language }) => {
      if (language) localStorage.setItem('openg7.language', language);
      // A reload must exercise the chosen settings, not restore the test input.
      if (sessionStorage.getItem('premium-appearance-seeded')) return;
      localStorage.setItem(
        key,
        JSON.stringify({ theme, system: false, density: 'comfortable' })
      );
      sessionStorage.setItem('premium-appearance-seeded', 'true');
    },
    { key: premiumAppearanceKey, theme, language }
  );
}

/** A real storage event, without loading another app or starting a session. */
export async function setAppearanceInOtherTab(
  page: Page,
  appearance: Partial<PilotAppearance> | null
) {
  const tab = await page.context().newPage();
  try {
    const url = new URL('/appearance-fixture', page.url()).href;
    await tab.route(url, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    );
    await tab.goto(url);
    await tab.evaluate(
      ({ key, appearance }) => {
        if (appearance === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(appearance));
      },
      { key: premiumAppearanceKey, appearance }
    );
  } finally {
    await tab.close();
  }
}
