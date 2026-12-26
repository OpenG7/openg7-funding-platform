import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { SponsorLibraryImage } from '@openg7/funding-core';

import { FundingService } from '../../services/funding.service.js';

@Component({
  selector: 'openg7-sponsor-library',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sponsorship-followup-library.component.html',
  styleUrl: './sponsorship-followup-organization.component.css'
})
export class SponsorLibraryComponent {
  readonly token = input.required<string>();
  readonly source = input.required<string>();
  readonly available = input.required<boolean>();
  readonly select = output<ReadonlyMap<File, string>>();
  readonly key = 'funding.followup.journey.returning.';
  private readonly api = inject(FundingService);
  private readonly destroy = inject(DestroyRef);
  readonly items = signal<readonly SponsorLibraryImage[]>([]);
  readonly previews = signal<{ item: SponsorLibraryImage; url: string }[]>([]);
  readonly checked = signal<readonly SponsorLibraryImage[]>([]);
  readonly offset = signal(0);
  readonly state = signal<'closed' | 'loading' | 'ready' | 'error'>('closed');
  constructor() {
    this.destroy.onDestroy(() => this.clear());
  }
  clear() {
    for (const entry of this.previews()) URL.revokeObjectURL(entry.url);
    this.previews.set([]);
    this.checked.set([]);
  }
  toggle(item: SponsorLibraryImage) {
    this.checked.update((all) =>
      all.includes(item) ? all.filter((i) => i !== item) : [...all, item]
    );
  }
  async show(offset = 0) {
    if (this.state() === 'loading') return;
    this.clear();
    this.state.set('loading');
    this.offset.set(offset);
    try {
      if (!offset)
        this.items.set(
          await this.api.listOrganizationImages(this.token(), this.source())
        );
      const page = this.items().slice(offset, offset + 6);
      const previews = await Promise.all(
        page.map(async (item) => ({
          item,
          blob: await this.api.organizationImage(
            this.token(),
            this.source(),
            item
          )
        }))
      );
      if (this.destroy.destroyed) return;
      this.previews.set(
        previews.map(({ item, blob }) => ({
          item,
          url: URL.createObjectURL(blob)
        }))
      );
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
  async prepare() {
    if (!this.available() || !this.checked().length || this.state() !== 'ready')
      return;
    this.state.set('loading');
    try {
      const files = new Map<File, string>();
      for (const item of this.checked()) {
        const blob = await this.api.organizationImage(
          this.token(),
          this.source(),
          item
        );
        if (this.destroy.destroyed) return;
        files.set(
          new File([blob], item.filename.replace(/\.[^.]*$/, '') + '.webp', {
            type: 'image/webp'
          }),
          item.altText ?? ''
        );
      }
      if (this.available()) {
        this.select.emit(files);
        this.clear();
        this.state.set('closed');
      } else this.state.set('ready');
    } catch {
      this.clear();
      this.state.set('error');
    }
  }
}
