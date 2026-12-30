import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const paths = {
  userRoundPen:
    'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M3 21v-2a7 7 0 0 1 10-6m4 2 3-3 3 3-6 6-4 1 1-4 3-3Z',
  wandSparkles:
    'm4 20 12-12 4 4L8 24M14 10l4 4M5 2v6M2 5h6M20 2v4m-2-2h4M20 17v5m-2-2h4',
  shieldCheck: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Zm-5 9 3 3 7-7',
  shuffle:
    'M3 5h3c5 0 7 14 12 14h3m-4-4 4 4-4 4M3 19h3c2 0 3-2 5-6m3-6c1-1 2-2 4-2h3m-4-4 4 4-4 4',
  play: 'm8 4 13 8-13 8V4Z',
  heartHandshake:
    'M12 5c-4-6-13 0-9 6l9 10 9-10c4-6-5-12-9-6Zm0 0-5 5 3 3 4-4m-4 4 5 5m-2-7 5 5',
  plug: 'M9 3v5m6-5v5M7 8h10v4a5 5 0 0 1-10 0V8Zm5 9v4',
  send: 'm22 2-7 20-4-9-9-4L22 2ZM22 2 11 13',
  database:
    'M3 6c0-5 18-5 18 0s-18 5-18 0Zm0 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  cloud: 'M6 19a5 5 0 0 1-1-10 7 7 0 0 1 13-2 6 6 0 0 1 0 12H6Z',
  check: 'm5 12 4 4L19 6',
  filter: 'M3 5h18l-7 8v5l-4 2v-7Z',
  person: 'M20 21v-2a8 8 0 0 0-16 0v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  building: 'M4 21V3h12v18M2 21h20M8 7h4M8 11h4M8 15h4M16 9h4v12M8 21v-2h4v2',
  globe:
    'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18Z',
  facebook:
    'M14 21v-8h3l.5-4H14V7c0-1 .5-1.5 1.5-1.5H18V2h-3c-4 0-6 2-6 6v1H6v4h3v8h5Z',
  linkedin:
    'M4 9h4v12H4V9ZM6 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 9h4v2c1-2 6-3 6 3v7h-4v-7c0-2-2-2-2 0v7h-4V9Z',
  tag: 'M20 3h-9L2 12l10 10 9-9V4a1 1 0 0 0-1-1ZM16 7h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7h.01',
  edit: 'm16 3 5 5-12 12-6 1 1-6L16 3ZM14 5l5 5',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7',
  external: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6',
  dashboard: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  assistant:
    'm12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3ZM20 2v4m-2-2h4',
  contributions: 'M12 2v20m5-15c0-4-10-4-10 0s10 3 10 8-10 4-10 0',
  sponsors:
    'M8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM16 4a3 3 0 0 1 0 6M2 21v-4a6 6 0 0 1 12 0v4H2Zm16-8a5 5 0 0 1 4 5v3h-4',
  publications: 'M5 3h10l4 4v14H5V3Zm9 0v5h5M8 12h8M8 16h6',
  image: 'M3 3h18v18H3V3Zm0 13 5-5 5 5 3-3 5 5M15 8h.01',
  grid: 'M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z',
  invoices: 'M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm3 5h8M8 12h8M8 16h4',
  expenses: 'M3 3v18h18M6 15l4-6 4 3 6-8M16 4h4v4',
  transparency: 'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  email: 'M3 5h18v14H3V5Zm0 1 9 7 9-7',
  audit: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Zm-5 9 3 3 7-7',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  palette:
    'M12 2a10 10 0 1 0 0 20c2.6 0 3.2-2.3 2-4-1.2-1.8.2-3.5 2-3.5h2.5c2.1 0 3.5-1.5 3.5-3.8C22 5.7 17.1 2 12 2ZM6.5 12h.2M9 7.5h.2M14 6.5h.2M18 10h.2',
  logout: 'M9 3H3v18h6m6-15 6 6-6 6M7 12h14',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  bellActive:
    'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4M2 8a10 10 0 0 1 2-5m18 5a10 10 0 0 0-2-5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  minimize: 'M5 12h14',
  dockBottom: 'M4 4h16v16H4V4ZM4 16h16M12 7v6m-3-3 3 3 3-3',
  dockTop: 'M4 4h16v16H4V4ZM4 8h16M12 17v-6m-3 3 3-3 3 3',
  close: 'm6 6 12 12M6 18 18 6',
  refresh:
    'M20 10a8 8 0 0 0-14-5L3 8m0-5v5h5m-4 6a8 8 0 0 0 14 5l3-3m0 5v-5h-5',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4v6l4 2',
  calendar:
    'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM7 2v6m10-6v6M3 11h18M7 15h2m4 0h2m-8 3h2',
  warning: 'M12 3 1 21h22L12 3Zm0 6v5m0 3v1',
  mountain: 'm2 20 6-9 4 4 6-12 4 17M6 14l2 2 2-2m6-7 2 3 2-1'
} as const;

export type AdminIconName = keyof typeof paths;

/** Decorative icon; the enclosing control supplies its accessible name. */
@Component({
  selector: 'openg7-admin-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 24 24"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
      [attr.stroke]="filled() ? 'none' : 'currentColor'"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path [attr.d]="paths[name()]" />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex: 0 0 auto;
        width: 1.3em;
        height: 1.3em;
      }
      svg {
        width: 100%;
        height: 100%;
      }
    `
  ]
})
export class AdminIconComponent {
  readonly filled = input(false);
  readonly name = input.required<AdminIconName>();
  readonly paths = paths;
}
