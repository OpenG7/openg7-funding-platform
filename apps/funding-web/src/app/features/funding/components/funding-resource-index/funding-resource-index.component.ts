import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingI18nService } from '../../services/funding-i18n.service.js';

const policy = '/politique-utilisation-remboursement';
export type SupportSection =
  'contribution-help' | 'sponsorship-help' | 'contact-help';
type Resource = { id: string } & (
  | { path: '/support'; fragment: SupportSection }
  | {
      path:
        | typeof policy
        | '/fonds-des-batisseurs/a-propos'
        | '/fonds-des-batisseurs/transparence';
      fragment?: string;
    }
);
const resources: readonly Resource[] = [
  { id: 'contribution', path: '/support', fragment: 'contribution-help' },
  { id: 'followup', path: '/support', fragment: 'sponsorship-help' },
  { id: 'mission', path: '/fonds-des-batisseurs/a-propos' },
  { id: 'transparency', path: '/fonds-des-batisseurs/transparence' },
  { id: 'terms', path: policy },
  { id: 'privacy', path: policy, fragment: 'privacy' },
  { id: 'sponsorships', path: policy, fragment: 'sponsorships' },
  { id: 'contact', path: '/support', fragment: 'contact-help' }
];

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Public destinations only. No search request, account state or return URL. */
@Component({
  selector: 'openg7-funding-resource-index',
  imports: [NgTemplateOutlet, RouterLink, TranslatePipe],
  templateUrl: './funding-resource-index.component.html',
  styleUrl: './funding-resource-index.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FundingResourceIndexComponent {
  readonly newTab = input(false);
  readonly supportRequested = output<SupportSection>();
  readonly i18n = inject(FundingI18nService);
  readonly search = signal('');
  requestSupport(event: MouseEvent, entry: Resource): void {
    if (
      entry.path === '/support' &&
      !this.newTab() &&
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
      this.supportRequested.emit(entry.fragment);
    }
  }

  readonly matches = computed(() => {
    const query = normalize(this.search());
    return resources.filter(({ id }) => {
      const key = 'funding.resources.' + id;
      return (
        !query ||
        normalize(
          this.i18n.t(key + '.title') + ' ' + this.i18n.t(key + '.detail')
        ).includes(query)
      );
    });
  });
}
