import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  output,
  viewChild,
  viewChildren
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { AdminSponsorshipInvoiceRecord } from '@openg7/funding-core';

import { AdminDocumentEmailStatusComponent } from './admin-document-email-status.component.js';
import type { AdminInvoiceListRow } from './admin-invoice.models.js';
import type { InvoiceFilter } from './admin-invoice-register.js';

/** Admin organism: invoice navigation, with selection owned by the page. */
@Component({
  selector: 'openg7-admin-invoice-list',
  standalone: true,
  imports: [CommonModule, TranslatePipe, AdminDocumentEmailStatusComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-invoice-list.component.html',
  styleUrls: [
    '../../components/admin-ui/admin-theme.css',
    '../../components/admin-ui/admin-controls.css',
    '../../components/admin-ui/admin-forms.css',
    './admin-invoice-list.component.css'
  ]
})
export class AdminInvoiceListComponent {
  readonly rows = input.required<readonly AdminInvoiceListRow[]>();
  readonly total = input.required<number>();
  readonly search = model.required<string>();
  readonly filter = model.required<InvoiceFilter>();
  readonly selectedId = input.required<string>();
  readonly selected = output<AdminSponsorshipInvoiceRecord>();
  private readonly searchBox =
    viewChild<ElementRef<HTMLInputElement>>('searchBox');
  private readonly buttons =
    viewChildren<ElementRef<HTMLButtonElement>>('rowButton');

  setFilter(value: string): void {
    if (value === 'all' || value === 'credit' || value === 'failed')
      this.filter.set(value);
  }

  reset(): void {
    this.search.set('');
    this.filter.set('all');
    this.searchBox()?.nativeElement.focus();
  }

  focusSelection(): void {
    const index = this.rows().findIndex(
      (row) => row.invoice.id === this.selectedId()
    );
    (this.buttons()[index] ?? this.searchBox())?.nativeElement.focus();
  }

  trackByRow(_index: number, row: AdminInvoiceListRow): string {
    return row.invoice.id;
  }
}
