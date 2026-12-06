import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';

import { AdminBadgeComponent } from '../../components/admin-ui/admin-badge.component.js';
import { EngineSandboxDossierBannerComponent } from '../../components/engine-supervision/engine-sandbox-dossier-banner.component.js';

import type { ContributionRowView } from './admin-contributions-view.js';

@Component({
  selector: 'openg7-admin-contributions-detail',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    RouterLink,
    AdminBadgeComponent,
    EngineSandboxDossierBannerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-contributions-detail.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-contributions-detail.component.css'
  ]
})
export class AdminContributionsDetailComponent {
  readonly contribution = input.required<ContributionRowView>();
  readonly followPayment = output<string>();
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  focus(): void {
    const panel = this.panel()?.nativeElement;
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
