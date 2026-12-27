import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input
} from '@angular/core';
import { Router, RouterLink, type UrlTree } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { campaignsPath } from '../../models/admin-campaigns-navigation.js';
import {
  queuePath,
  workQueueReturn
} from '../../models/admin-work-queue-navigation.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

/** Only the selected view owns its data and shortcuts. */
@Component({
  selector: 'openg7-admin-decision-console',
  standalone: true,
  imports: [RouterLink, TranslatePipe, AdminIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ 'admin.nav.pilotage' | translate }}</h1>
    <nav
      data-og7="decision-views"
      [attr.aria-label]="'admin.nav.pilotage' | translate"
    >
      @for (view of views; track view.id) {
        @if (mode() === view.id) {
          <span
            aria-current="page"
            data-og7="admin-workspace-mode"
            [attr.data-og7-id]="view.id"
          >
            <openg7-admin-icon [name]="view.icon" />
            {{ view.label | translate }}
          </span>
        } @else {
          <a
            [routerLink]="destinations()[view.id]"
            data-og7="decision-view"
            [attr.data-og7-id]="view.id"
          >
            <openg7-admin-icon [name]="view.icon" />
            {{ view.label | translate }}
          </a>
        }
      }
    </nav>
  `,
  styleUrl: './admin-decision-console.component.css'
})
export class AdminDecisionConsoleComponent {
  private readonly router = inject(Router);
  readonly views = [
    { id: 'decide', label: 'admin.modes.decide', icon: 'check' },
    { id: 'prioritize', label: 'admin.nav.attention', icon: 'audit' },
    { id: 'services', label: 'admin.modes.services', icon: 'publications' }
  ] as const;
  readonly mode = input.required<(typeof this.views)[number]['id']>();
  readonly returnTo = input<UrlTree | null>(null);
  readonly queueUrl = input(queuePath);
  readonly destinations = computed(() => {
    const target = this.returnTo();
    // Only the queue's own filters travel between views, never a dossier or draft.
    const returnTo =
      target && target.toString().split('?')[0] === queuePath
        ? workQueueReturn(this.router, 'attention', target.queryParamMap)
        : this.queueUrl();
    const queryParams = returnTo === queuePath ? {} : { returnTo };
    return {
      decide: this.router.createUrlTree(['/admin/fundraiser/pilotage'], {
        queryParams
      }),
      prioritize: this.router.parseUrl(returnTo),
      services: this.router.createUrlTree([campaignsPath], { queryParams })
    };
  });
}
