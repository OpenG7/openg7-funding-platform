import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { AdminConfirmationService } from '../../services/admin-confirmation.service.js';

import { AdminDrawerComponent } from './admin-drawer.component.js';
import { AdminIconComponent } from './admin-icon.component.js';

@Component({
  selector: 'openg7-admin-confirmation',
  standalone: true,
  imports: [AdminDrawerComponent, AdminIconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let decision = confirmation.pending();
    @let schedule = decision?.schedule;
    <openg7-admin-drawer
      [opened]="!!decision"
      [title]="schedule?.title ?? ('admin.confirmation.title' | translate)"
      [closeLabel]="'admin.confirmation.cancel' | translate"
      [fixedFooter]="true"
      (closed)="confirmation.answer(false)"
    >
      @if (decision) {
        <p>{{ decision.message }}</p>
        @if (schedule) {
          <ol class="schedule" role="list" data-og7="confirmation-schedule">
            @for (entry of schedule.entries; track $index) {
              @let previous = schedule.entries[$index - 1];
              <li>
                @if (
                  $first ||
                  previous.date !== entry.date ||
                  previous.timezone !== entry.timezone
                ) {
                  <div class="day" data-og7="confirmation-day">
                    <openg7-admin-icon name="calendar" />
                    <strong>{{ entry.date }}</strong>
                    <span>{{ entry.timezone }}</span>
                  </div>
                }
                <div class="entry">
                  <openg7-admin-icon
                    class="logo"
                    [attr.data-icon]="entry.icon"
                    [name]="entry.icon"
                    [filled]="entry.icon !== 'globe'"
                  />
                  <strong class="network">{{ entry.name }}</strong>
                  <span class="account">{{ entry.account }}</span>
                  <span class="reference">{{ entry.reference }}</span>
                  <time
                    [attr.datetime]="entry.at"
                    [attr.aria-label]="
                      entry.date + ' · ' + entry.time + ' · ' + entry.timezone
                    "
                    >{{ entry.time }}</time
                  >
                </div>
              </li>
            }
          </ol>
          @if (schedule.notice) {
            <p class="notice">
              <openg7-admin-icon name="info" />
              {{ schedule.notice }}
            </p>
          }
        } @else if (decision.target) {
          <p class="target">{{ decision.target }}</p>
        }
      }
      <footer adminDrawerFooter>
        @if (decision) {
          <button
            type="button"
            class="admin-button"
            (click)="confirmation.answer(false)"
          >
            {{ 'admin.confirmation.cancel' | translate }}
          </button>
          <button
            type="button"
            class="admin-button admin-button--primary"
            (click)="confirmation.answer(true)"
            data-og7="confirm-action"
          >
            {{
              schedule?.acceptLabel ?? ('admin.confirmation.accept' | translate)
            }}
          </button>
        }
      </footer>
    </openg7-admin-drawer>
  `,
  styleUrls: [
    './admin-theme.css',
    './admin-controls.css',
    './admin-confirmation.component.css'
  ]
})
export class AdminConfirmationComponent {
  readonly confirmation = inject(AdminConfirmationService);
  constructor() {
    inject(DestroyRef).onDestroy(() => this.confirmation.answer(false));
  }
}
