import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { SponsorshipFulfilmentEvidence } from '@openg7/funding-core';

import { publicationExternalUrl } from './publication-monitor-navigation.js';

/** The host supplies qualified evidence. Never infer its delivery from the current schedule. */
@Component({
  selector: 'openg7-admin-fulfilment-references',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    @let proof = evidence();
    <p>{{ 'admin.fulfilmentProof.evidenceScope' | translate }}</p>
    <dl>
      <div>
        <dt>{{ 'admin.fulfilmentProof.proofSource' | translate }}</dt>
        <dd data-og7="campaign-proof-source">
          {{
            'admin.fulfilmentProof.provenance.' + proof.provenance | translate
          }}
        </dd>
      </div>
      <div>
        <dt>{{ 'admin.commitments.channel' | translate }}</dt>
        <dd data-og7="campaign-proof-channel">
          {{ 'admin.commitments.channels.' + proof.channel | translate }}
        </dd>
      </div>
      <div>
        <dt>{{ 'admin.commitments.target' | translate }}</dt>
        <dd data-og7="campaign-proof-target">
          {{ proof.target === 'openg20' ? 'OpenG20' : 'OpenG7' }}
        </dd>
      </div>
      <div>
        <dt>{{ 'admin.fulfilmentProof.proofReference' | translate }}</dt>
        <dd data-og7="campaign-proof-reference">
          <code>{{ proof.id }}</code>
        </dd>
      </div>
      <div>
        <dt>{{ 'admin.fulfilmentProof.obligationReference' | translate }}</dt>
        <dd data-og7="campaign-proof-obligation">
          <code>{{ proof.obligationId }}</code>
        </dd>
      </div>
      <div>
        <dt>{{ 'admin.fulfilmentProof.deliveryReference' | translate }}</dt>
        <dd data-og7="campaign-proof-delivery">
          @if (proof.deliveryId) {
            <code>{{ proof.deliveryId }}</code>
          } @else {
            {{ 'admin.fulfilmentProof.noLinkedDelivery' | translate }}
          }
        </dd>
      </div>
    </dl>
    <p data-og7="campaign-proof-agreement-scope">
      {{ 'admin.fulfilmentProof.agreementScope' | translate }}
    </p>
    @if (url(); as href) {
      <a [href]="href" target="_blank" rel="noopener noreferrer">
        {{ 'admin.fulfilmentProof.openProof' | translate }}
        <small>{{ 'admin.fulfilmentProof.newTab' | translate }}</small>
      </a>
    }
  `,
  styles: `
    :host {
      display: grid;
      min-width: 0;
      gap: 0.6rem;
      overflow-wrap: anywhere;
      container-type: inline-size;
    }
    dl,
    p {
      margin: 0;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
      font-size: var(--admin-caption-size);
    }
    p,
    dt {
      color: var(--admin-muted);
    }
    dd {
      margin: 0.25rem 0 0;
      font-weight: 600;
    }
    code {
      font-size: inherit;
    }
    a {
      color: var(--admin-accent);
      justify-self: start;
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    a:focus-visible {
      outline: 2px solid var(--admin-focus);
      outline-offset: 3px;
    }
    @container (max-width: 28rem) {
      dl {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `
})
export class AdminFulfilmentReferencesComponent {
  readonly evidence = input.required<SponsorshipFulfilmentEvidence>();
  readonly url = computed(() =>
    publicationExternalUrl(this.evidence().externalPostUrl)
  );
}
