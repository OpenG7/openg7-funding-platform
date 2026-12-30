import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink
} from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AdminDrawerComponent } from '../admin-ui/admin-drawer.component.js';
import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import type { GovernanceDestination } from './admin-navigation.js';

/** Navigation only. The destination owns observations, freshness and permission checks. */
@Component({
  selector: 'openg7-admin-citadel',
  imports: [
    AdminDrawerComponent,
    AdminIconComponent,
    RouterLink,
    TranslatePipe
  ],
  templateUrl: './admin-citadel.component.html',
  styleUrls: ['../admin-ui/admin-theme.css', './admin-citadel.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminCitadelComponent {
  readonly destinations = input.required<readonly GovernanceDestination[]>();
  readonly closed = output<void>();
  readonly navigated = output<void>();
  readonly cards = signal(true);

  constructor() {
    // Keep the menu in place if leaving a draft is cancelled.
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (
          event instanceof NavigationEnd ||
          event instanceof NavigationSkipped
        )
          this.navigated.emit();
      });
  }
}
