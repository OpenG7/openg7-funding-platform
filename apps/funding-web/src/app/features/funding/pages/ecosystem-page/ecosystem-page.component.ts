import { CommonModule } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  Injector,
  inject,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { FundingHeaderComponent } from '../../components/funding-header/funding-header.component.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { FundingSeoService } from '../../services/funding-seo.service.js';
import {
  bindPublicSectionFocus,
  isUnmodifiedLinkClick
} from '../../services/public-section-navigation.js';

interface EcosystemPlatform {
  readonly id: number;
  readonly name: string;
  readonly familyKey: string;
  readonly descriptionKey: string;
  readonly asset: string;
  readonly repositoryUrl: string;
}

interface ConnectionExample {
  readonly nameKey: string;
  readonly detailKey: string;
  readonly icon: string;
}

interface ArchitectureItem {
  readonly labelKey: string;
  readonly icon: string;
}

interface DevelopmentRow {
  readonly labelKey: string;
  readonly progress: number;
  readonly statusKey: string;
  readonly asOf: string;
  readonly sourceKey: string;
}

@Component({
  selector: 'openg7-ecosystem-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe, FundingHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ecosystem-page.component.html',
  styleUrls: ['../public-editorial.css', './ecosystem-page.component.css']
})
export class EcosystemPageComponent {
  private readonly i18n = inject(FundingI18nService);
  private readonly injector = inject(Injector);
  private readonly seo = inject(FundingSeoService);

  readonly homePath = computed(() => this.i18n.localizedPath('/'));
  readonly aboutPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/a-propos')
  );
  readonly ecosystemPath = computed(() =>
    this.i18n.localizedPath('/ecosystem')
  );
  readonly transparencyPath = computed(() =>
    this.i18n.localizedPath('/fonds-des-batisseurs/transparence')
  );
  readonly supportPath = computed(() => this.i18n.localizedPath('/support'));
  readonly currentYear = new Date().getUTCFullYear();
  readonly roadmapDate = computed(() =>
    new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'long',
      timeZone: 'UTC'
    }).format(new Date(this.developmentRows[0].asOf))
  );

  readonly interactive = signal(false);
  constructor() {
    bindPublicSectionFocus({
      platforms: 'platforms-title',
      connections: 'connections-title'
    });
    afterNextRender(() => this.interactive.set(true));
    this.seo.bind(
      {
        titleKey: 'funding.seo.ecosystem.title',
        descriptionKey: 'funding.seo.ecosystem.description',
        path: '/ecosystem',
        imagePath: '/assets/openg7-nexus-carte-canada-connecte.png'
      },
      this.injector
    );
  }

  readonly platforms: readonly EcosystemPlatform[] = [
    {
      id: 1,
      name: 'OpenG7 Nexus',
      familyKey: 'funding.ecosystemPage.families.economy',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.nexus',
      asset: 'assets/openg7-nexus-carte-canada-connecte-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-nexus'
    },
    {
      id: 2,
      name: 'Canadian Vehicle Registry',
      familyKey: 'funding.ecosystemPage.families.economy',
      descriptionKey:
        'funding.ecosystemPage.platformDescriptions.vehicleRegistry',
      asset: 'assets/openg7-canadian-vehicle-registry-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-ca-vehicle-registry'
    },
    {
      id: 3,
      name: 'Migration Flow Engine',
      familyKey: 'funding.ecosystemPage.families.governance',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.migration',
      asset: 'assets/openg7-migration-flow-engine-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-migration-flow-engine'
    },
    {
      id: 4,
      name: 'Patient Navigation',
      familyKey: 'funding.ecosystemPage.families.health',
      descriptionKey:
        'funding.ecosystemPage.platformDescriptions.patientNavigation',
      asset: 'assets/openg7-patient-navigation-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-patient-navigation'
    },
    {
      id: 5,
      name: 'Medical Referral Router',
      familyKey: 'funding.ecosystemPage.families.health',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.referral',
      asset: 'assets/openg7-medical-referral-router-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-medical-referral-router'
    },
    {
      id: 6,
      name: 'Clinical Workforce Exchange',
      familyKey: 'funding.ecosystemPage.families.health',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.workforce',
      asset:
        'assets/openg7-clinical-workforce-exchange-canada-miniature-480.webp',
      repositoryUrl:
        'https://github.com/OpenG7/openg7-clinical-workforce-exchange'
    },
    {
      id: 7,
      name: 'Health Supply Corridors',
      familyKey: 'funding.ecosystemPage.families.health',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.supply',
      asset: 'assets/openg7-health-supply-corridors-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-health-supply-corridors'
    },
    {
      id: 8,
      name: 'GovGraph',
      familyKey: 'funding.ecosystemPage.families.governance',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.govgraph',
      asset: 'assets/openg7-govgraph-gouvernance-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-govgraph'
    },
    {
      id: 9,
      name: 'Election Day Ops',
      familyKey: 'funding.ecosystemPage.families.governance',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.electionOps',
      asset:
        'assets/openg7-ca-election-day-ops-results-audit-miniature-480.webp',
      repositoryUrl:
        'https://github.com/OpenG7/openg7-ca-election-day-ops-and-audit'
    },
    {
      id: 10,
      name: 'Voter Register & Official Docs',
      familyKey: 'funding.ecosystemPage.families.governance',
      descriptionKey:
        'funding.ecosystemPage.platformDescriptions.voterRegister',
      asset: 'assets/openg7-ca-voter-register-official-docs-miniature-480.webp',
      repositoryUrl:
        'https://github.com/OpenG7/openg7-ca-voter-register-and-docs'
    },
    {
      id: 11,
      name: 'OpenG7 Social',
      familyKey: 'funding.ecosystemPage.families.society',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.social',
      asset:
        'assets/openg7-social-communautes-connectees-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-social'
    },
    {
      id: 12,
      name: 'OpenG7 Firewall',
      familyKey: 'funding.ecosystemPage.families.security',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.firewall',
      asset: 'assets/openg7-firewall-cybersecurite-canada-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-firewall'
    },
    {
      id: 13,
      name: 'OpenG7 Funding Platform',
      familyKey: 'funding.ecosystemPage.families.funding',
      descriptionKey: 'funding.ecosystemPage.platformDescriptions.funding',
      asset: 'assets/openg7-funding-platform-dragon-coffre-miniature-480.webp',
      repositoryUrl: 'https://github.com/OpenG7/openg7-funding-platform'
    }
  ];

  readonly atlasFamilies = Array.from(
    new Set(this.platforms.map((p) => p.familyKey))
  ).map((key, index, families) => {
    const angle = ((index * (360 / families.length) - 90) * Math.PI) / 180;
    return {
      key,
      x: 50 + 37 * Math.cos(angle),
      y: 50 + 39 * Math.sin(angle),
      count: this.platforms.filter((p) => p.familyKey === key).length
    };
  });
  readonly family = signal('');
  readonly selectedId = signal(1);
  readonly visiblePlatforms = computed(() =>
    this.platforms.filter(
      (p) => !this.family() || p.familyKey === this.family()
    )
  );
  readonly selected = computed(
    () =>
      this.visiblePlatforms().find((p) => p.id === this.selectedId()) ??
      this.visiblePlatforms()[0]
  );
  readonly listView = signal(false);
  readonly connections: readonly ConnectionExample[] = [
    {
      nameKey: 'funding.ecosystemPage.families.health',
      detailKey: 'funding.ecosystemPage.familyDetails.health',
      icon: '♡'
    },
    {
      nameKey: 'funding.ecosystemPage.families.data',
      detailKey: 'funding.ecosystemPage.familyDetails.data',
      icon: '▧'
    },
    {
      nameKey: 'funding.ecosystemPage.families.mobility',
      detailKey: 'funding.ecosystemPage.familyDetails.mobility',
      icon: '⌁'
    },
    {
      nameKey: 'funding.ecosystemPage.families.security',
      detailKey: 'funding.ecosystemPage.familyDetails.security',
      icon: '◈'
    },
    {
      nameKey: 'funding.ecosystemPage.families.funding',
      detailKey: 'funding.ecosystemPage.familyDetails.funding',
      icon: '$'
    }
  ];

  readonly architectureItems: readonly ArchitectureItem[] = [
    { labelKey: 'funding.ecosystemPage.architecture.items.core', icon: '◌' },
    { labelKey: 'funding.ecosystemPage.architecture.items.design', icon: '▣' },
    { labelKey: 'funding.ecosystemPage.architecture.items.models', icon: '▰' },
    {
      labelKey: 'funding.ecosystemPage.architecture.items.security',
      icon: '▨'
    },
    { labelKey: 'funding.ecosystemPage.architecture.items.gateway', icon: '⌘' },
    { labelKey: 'funding.ecosystemPage.architecture.items.i18n', icon: '◎' },
    {
      labelKey: 'funding.ecosystemPage.architecture.items.components',
      icon: '⚙'
    },
    { labelKey: 'funding.ecosystemPage.architecture.items.docs', icon: '▤' }
  ];

  readonly journeySteps = [
    {
      name: 'OpenGraph',
      detailKey: 'funding.ecosystemPage.journey.items.opengraph'
    },
    {
      name: 'Clinical Workforce Exchange',
      detailKey: 'funding.ecosystemPage.journey.items.workforce'
    },
    {
      name: 'Medical Referral Router',
      detailKey: 'funding.ecosystemPage.journey.items.referral'
    },
    {
      name: 'Patient Navigation',
      detailKey: 'funding.ecosystemPage.journey.items.patient'
    },
    {
      name: 'Health Supply Corridors',
      detailKey: 'funding.ecosystemPage.journey.items.supply'
    },
    {
      name: 'OpenG7 Nexus',
      detailKey: 'funding.ecosystemPage.journey.items.nexus'
    },
    {
      name: 'OpenG7 Firewall',
      detailKey: 'funding.ecosystemPage.journey.items.firewall'
    },
    {
      name: 'OpenG7 Funding Platform',
      detailKey: 'funding.ecosystemPage.journey.items.funding'
    }
  ];

  readonly developmentRows: readonly DevelopmentRow[] = [
    {
      labelKey: 'funding.ecosystemPage.development.rows.concepts',
      progress: 100,
      statusKey: 'funding.ecosystemPage.development.status.done',
      asOf: '2026-09-11',
      sourceKey: 'funding.ecosystemPage.development.source.internalRoadmap'
    },
    {
      labelKey: 'funding.ecosystemPage.development.rows.prototypes',
      progress: 78,
      statusKey: 'funding.ecosystemPage.development.status.inProgress',
      asOf: '2026-09-11',
      sourceKey: 'funding.ecosystemPage.development.source.internalRoadmap'
    },
    {
      labelKey: 'funding.ecosystemPage.development.rows.visuals',
      progress: 85,
      statusKey: 'funding.ecosystemPage.development.status.inProgress',
      asOf: '2026-09-11',
      sourceKey: 'funding.ecosystemPage.development.source.internalRoadmap'
    },
    {
      labelKey: 'funding.ecosystemPage.development.rows.integrations',
      progress: 56,
      statusKey: 'funding.ecosystemPage.development.status.inProgress',
      asOf: '2026-09-11',
      sourceKey: 'funding.ecosystemPage.development.source.internalRoadmap'
    },
    {
      labelKey: 'funding.ecosystemPage.development.rows.sharedServices',
      progress: 72,
      statusKey: 'funding.ecosystemPage.development.status.inProgress',
      asOf: '2026-09-11',
      sourceKey: 'funding.ecosystemPage.development.source.internalRoadmap'
    }
  ];

  focusSection(
    event: MouseEvent,
    title: HTMLElement,
    resetFamily = false
  ): void {
    if (!isUnmodifiedLinkClick(event)) return;
    if (resetFamily) this.selectFamily('');
    title.focus({ preventScroll: true });
  }

  showFamily(key: string, title: HTMLElement): void {
    this.selectFamily(key);
    afterNextRender(
      () => {
        title.focus({ preventScroll: true });
        title.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector }
    );
  }

  selectFamily(key: string): void {
    if (key && !this.atlasFamilies.some((group) => group.key === key)) return;
    this.family.set(key);
    this.selectedId.set(this.visiblePlatforms()[0].id);
  }

  platformNumber(id: number): string {
    return id.toString().padStart(2, '0');
  }
}
