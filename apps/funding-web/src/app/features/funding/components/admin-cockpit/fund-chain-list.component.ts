import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  input,
  output
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AdminIconComponent } from '../admin-ui/admin-icon.component.js';

import {
  productionTurbines,
  type FundPlace,
  type FundUnit
} from './fund-chain.js';

@Component({
  selector: 'openg7-fund-chain-list',
  imports: [TranslatePipe, RouterLink, NgTemplateOutlet, AdminIconComponent],
  templateUrl: './fund-chain-list.component.html',
  styleUrl: './fund-chain-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FundChainListComponent {
  readonly places = input.required<readonly FundPlace[]>();
  readonly selected = input.required<FundUnit | null>();
  readonly links = input.required<TemplateRef<unknown>>();
  readonly toggled = output<FundUnit>();
  readonly turbines = productionTurbines;
}
