import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import {
  AdminIconComponent,
  type AdminIconName
} from '../components/admin-ui/admin-icon.component.js';
import { FundingI18nService } from '../services/funding-i18n.service.js';

import fr from './builders-demo.fr-CA.json' with { type: 'json' };
import en from './builders-demo.en.json' with { type: 'json' };

const stations = [
  { key: 'payment', icon: 'contributions', x: 14, y: 68 },
  { key: 'file', icon: 'invoices', x: 32, y: 35 },
  { key: 'turbines', icon: 'settings', x: 52, y: 67 },
  { key: 'decision', icon: 'shieldCheck', x: 73, y: 32 },
  { key: 'proof', icon: 'send', x: 90, y: 56 }
] as const satisfies readonly {
  key: string;
  icon: AdminIconName;
  x: number;
  y: number;
}[];

type Station = (typeof stations)[number]['key'];
type Phase = Exclude<Station, 'payment'> | 'delivered';
interface Scenario {
  id: string;
  name: string;
  cents: number;
  channel: 'LinkedIn' | 'Facebook';
  phase: Phase;
}

// Each fictional sponsorship has exactly one promised post. No backend or persisted receipts.
const examples: readonly Scenario[] = [
  {
    id: 'D-4587',
    name: 'Énergie boréale',
    cents: 50000,
    channel: 'LinkedIn',
    phase: 'decision'
  },
  {
    id: 'D-4588',
    name: 'Atelier du Fjord',
    cents: 125000,
    channel: 'Facebook',
    phase: 'file'
  },
  {
    id: 'D-4589',
    name: 'Nord & Rivages',
    cents: 75000,
    channel: 'LinkedIn',
    phase: 'delivered'
  }
];

@Component({
  selector: 'openg7-builders-demo',
  standalone: true,
  imports: [TranslatePipe, AdminIconComponent],
  templateUrl: './builders-demo.component.html',
  styleUrl: './builders-demo.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BuildersDemoComponent {
  readonly i18n = inject(FundingI18nService);
  readonly stations = stations;
  readonly cases = signal(examples);
  readonly selected = signal(0);
  readonly current = computed(() => this.cases()[this.selected()]);
  readonly view = signal<'map' | 'list'>('map');
  readonly zoom = signal(1);
  readonly inspected = signal<Station | null>(null);
  readonly phase = computed(() => this.current().phase);
  readonly allDone = computed(() =>
    this.cases().every((item) => item.phase === 'delivered')
  );
  readonly active = computed<Station>(() => {
    const phase = this.phase();
    return phase === 'delivered' ? 'proof' : phase;
  });
  readonly station = computed(() => this.inspected() ?? this.active());
  readonly step = computed(() =>
    this.stations.findIndex((s) => s.key === this.station())
  );
  readonly detailKey = computed(() =>
    this.station() === this.active()
      ? this.phase()
      : this.station() + '_' + this.status(this.step())
  );
  readonly actionKey = computed(() => {
    if (this.station() !== this.active()) return 'return';
    return this.allDone() ? 'replay' : this.phase();
  });
  readonly params = computed(() => ({
    name: this.current().name,
    channel: this.current().channel,
    amount: this.money(this.current().cents)
  }));
  readonly totals = computed(() => {
    const all = this.cases();
    return [
      {
        key: 'contributions',
        icon: 'contributions',
        value: this.money(all.reduce((sum, item) => sum + item.cents, 0))
      },
      { key: 'commitments', icon: 'invoices', value: all.length },
      {
        key: 'decisions',
        icon: 'clock',
        value: all.filter((item) => item.phase === 'decision').length
      },
      {
        key: 'proofs',
        icon: 'shieldCheck',
        value: all.filter((item) => item.phase === 'delivered').length
      }
    ] as const;
  });
  readonly moneyFormat = computed(
    () =>
      new Intl.NumberFormat(
        this.i18n.currentLanguage() === 'en' ? 'en-CA' : 'fr-CA',
        {
          style: 'currency',
          currency: 'CAD',
          currencyDisplay: 'code',
          minimumFractionDigits: 0
        }
      )
  );

  constructor() {
    this.i18n.mergeTranslations('fr-CA', fr);
    this.i18n.mergeTranslations('en', en);
  }

  money(cents: number): string {
    return this.moneyFormat().format(cents / 100);
  }

  status(index: number): 'done' | 'current' | 'later' {
    const position = this.stations.findIndex((s) => s.key === this.active());
    if (this.phase() === 'delivered' || index < position) return 'done';
    return index === position ? 'current' : 'later';
  }

  choose(index: number): void {
    this.selected.set(index);
    this.inspected.set(null);
    this.zoom.set(1);
  }

  reset(): void {
    this.cases.set(examples);
    this.choose(0);
  }

  scale(change: number, viewport: HTMLElement): void {
    const zoom = this.zoom() + change;
    this.zoom.set(zoom);
    const { x, y } = this.stations[this.step()];
    requestAnimationFrame(() => {
      viewport.scrollTo(
        viewport.clientWidth * ((zoom * x) / 100 - 0.5),
        viewport.clientHeight * ((zoom * y) / 100 - 0.5)
      );
    });
  }

  act(review: HTMLDialogElement): void {
    if (this.station() !== this.active()) {
      this.inspected.set(null);
      return;
    }
    switch (this.phase()) {
      case 'file':
        this.advance('turbines');
        break;
      case 'turbines':
        this.advance('decision');
        break;
      case 'decision':
        review.showModal();
        break;
      case 'proof':
        this.advance('delivered');
        break;
      case 'delivered': {
        const next = this.cases().findIndex(
          (item) => item.phase !== 'delivered'
        );
        if (next === -1) this.reset();
        else this.choose(next);
        break;
      }
    }
  }

  confirm(review: HTMLDialogElement): void {
    if (!review.open || this.phase() !== 'decision') return;
    review.close();
    this.advance('proof');
  }

  private advance(phase: Phase): void {
    this.cases.update((items) =>
      items.map((item, i) =>
        i === this.selected() ? { ...item, phase } : item
      )
    );
    this.inspected.set(null);
  }
}
