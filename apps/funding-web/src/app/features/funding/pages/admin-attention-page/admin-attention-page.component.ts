import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AdminAttentionPanelComponent } from '../../components/admin-attention/admin-attention-panel.component.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminDecisionConsoleComponent } from '../../components/admin-pilotage/admin-decision-console.component.js';

@Component({
  selector: 'openg7-admin-attention-page',
  standalone: true,
  imports: [
    AdminDecisionConsoleComponent,
    AdminLayoutComponent,
    AdminAttentionPanelComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<openg7-admin-layout [collapsibleTools]="true"
    ><div class="queue-page">
      <openg7-admin-decision-console
        mode="prioritize"
        [queueUrl]="queue.returnTo()"
      />
      <openg7-admin-attention-panel #queue /></div
  ></openg7-admin-layout>`,
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-attention-page.component.css'
  ]
})
export class AdminAttentionPageComponent {}
