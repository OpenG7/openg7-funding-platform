import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminDestinationSettingsComponent } from '../../components/admin-destination-settings/admin-destination-settings.component.js';

/** Routed entry point; the same destination editor is hosted by the engine room. */
@Component({
  selector: 'openg7-admin-destination-settings-page',
  standalone: true,
  imports: [AdminLayoutComponent, AdminDestinationSettingsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <openg7-admin-layout>
      <openg7-admin-destination-settings
        [id]="id()"
        [context]="context()"
        [tab]="tab()"
        (tabSelected)="selectTab($event)"
      />
    </openg7-admin-layout>
  `
})
export class AdminDestinationSettingsPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly editor = viewChild(AdminDestinationSettingsComponent);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap
  });
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap
  });
  readonly id = computed(() => this.params().get('feedId'));
  readonly context = computed(() => ({
    sponsorshipId: this.query().get('sponsorshipId'),
    deliveryId: this.query().get('deliveryId'),
    decisionId: this.query().get('decisionId'),
    feedId: this.id()
  }));
  readonly tab = computed(() => {
    const tab = this.query().get('tab') ?? '';
    return [
      'configuration',
      'access',
      'rules',
      'executions',
      'diagnostics'
    ].includes(tab)
      ? tab
      : 'configuration';
  });
  selectTab(tab: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }
  canLeave(): Promise<boolean> {
    return this.editor()?.canLeave() ?? Promise.resolve(true);
  }
}
