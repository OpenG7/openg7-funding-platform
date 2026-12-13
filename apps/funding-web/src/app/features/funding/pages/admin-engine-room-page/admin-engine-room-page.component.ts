import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
  signal,
  untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  EngineRoomScope,
  EngineRoomSnapshot,
  PreflightRuntimeStatus,
  PublicationFeed,
  PublicationFeedId
} from '@openg7/funding-core';

import { EngineCalendarAiComponent } from '../../components/engine-supervision/engine-calendar-ai.component.js';
import { AdminPublicationChainComponent } from '../../components/admin-sponsors/admin-publication-chain.component.js';
import { EnginePreflightConnectorComponent } from '../../components/engine-supervision/engine-preflight-connector.component.js';
import { AdminLayoutComponent } from '../../components/admin-layout/admin-layout.component.js';
import { AdminGoldenPathComponent } from '../../components/admin-golden-path/admin-golden-path.component.js';
import { AdminOperationalQueueComponent } from '../../components/admin-operational-queue/admin-operational-queue.component.js';
import { AdminFlowMeasurementComponent } from '../../components/admin-flow-measurement/admin-flow-measurement.component.js';
import { AdminIconComponent } from '../../components/admin-ui/admin-icon.component.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { AdminDrawerComponent } from '../../components/admin-ui/admin-drawer.component.js';
import { AdminDestinationSettingsComponent } from '../../components/admin-destination-settings/admin-destination-settings.component.js';
import {
  type EngineConfigurationPoint,
  type EngineConfigurationSection,
  type DestinationConfigurationSection,
  type PreflightConfigurationSection
} from '../../components/engine-configuration-ring/engine-configuration-ring.component.js';
import { EngineMotorComponent } from '../../components/admin-ui/engine-motor.component.js';
import {
  AdminStatusLightComponent,
  type AdminStatusLightTone
} from '../../components/admin-ui/admin-status-light.component.js';
import {
  engineFeedHealth,
  heartbeatState
} from '../../components/engine-supervision/engine-room-view.js';
import {
  engineSupervision,
  observedTimestamp,
  type EngineDiagnosticAction
} from '../../components/engine-supervision/engine-supervision.js';
import { EngineSupervisionComponent } from '../../components/engine-supervision/engine-supervision.component.js';
import { EngineNextActionConsoleComponent } from '../../components/engine-supervision/engine-next-action-console.component.js';
import { EnginePreflightDiagnosticsComponent } from '../../components/engine-supervision/engine-preflight-diagnostics.component.js';
import { EnginePreflightRuntimeComponent } from '../../components/engine-supervision/engine-preflight-runtime.component.js';
import { registerAdminEngineRoomTranslations } from '../../services/admin-engine-room-translations.js';
import { AdminSandboxService } from '../../services/admin-sandbox.service.js';
import { EngineSimulationLabComponent } from '../../components/engine-supervision/engine-simulation-lab.component.js';

/** Funding supervision with contextual access to the shared destination editor. */
@Component({
  selector: 'openg7-admin-engine-room-page',
  standalone: true,
  imports: [
    EngineCalendarAiComponent,
    AdminPublicationChainComponent,
    NgTemplateOutlet,
    RouterLink,
    AdminGoldenPathComponent,
    AdminOperationalQueueComponent,
    AdminFlowMeasurementComponent,
    AdminLayoutComponent,
    AdminIconComponent,
    EngineMotorComponent,
    AdminStatusLightComponent,
    AdminDrawerComponent,
    AdminDestinationSettingsComponent,
    EngineSupervisionComponent,
    EngineNextActionConsoleComponent,
    EnginePreflightDiagnosticsComponent,
    EnginePreflightRuntimeComponent,
    EnginePreflightConnectorComponent,
    EngineSimulationLabComponent
  ],
  templateUrl: './admin-engine-room-page.component.html',
  styleUrl: './admin-engine-room-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeInspection($event)' }
})
export class AdminEngineRoomPageComponent {
  readonly legendTones = [
    'off',
    'enabled',
    'ready',
    'attention',
    'running',
    'unknown'
  ] as const;
  readonly inspection = signal<
    'publications' | 'preflight' | 'calendar' | 'validation' | null
  >(null);
  readonly inspectionHeading =
    viewChild<ElementRef<HTMLElement>>('inspectionHeading');
  private readonly document = inject(DOCUMENT);
  private inspectionOpener: HTMLElement | null = null;
  readonly assemblyTitle = computed(() =>
    this.inspection() === 'calendar'
      ? this.ct('calendarAi.title')
      : this.inspection() === 'validation'
        ? this.ct('assembly.validation')
        : this.inspectionTitle()
  );
  readonly inspectionKey = computed(
    () => this.selectedFeedId() ?? this.inspection() ?? ''
  );
  inspectChoice(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'calendar' || value === 'validation') this.selectStage(value);
    else if (value === 'preflight' || value === 'publications')
      this.selectEngine(value);
    else {
      const feed = this.data()?.publications.feeds.find(
        (item) => item.id === value
      );
      if (feed) this.selectFeed(feed);
    }
  }
  private focusInspection(): void {
    if (
      !this.inspectionOpener ||
      !this.document
        .getElementById('room-inspector')
        ?.contains(this.document.activeElement)
    )
      this.inspectionOpener = this.document.activeElement as HTMLElement | null;
    afterNextRender(
      () =>
        this.inspectionHeading()?.nativeElement.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }
  selectStage(stage: 'calendar' | 'validation'): void {
    this.focusInspection();
    this.inspection.set(stage);
    this.selectedFeedId.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { engine: stage, feedId: null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
      replaceUrl: true
    });
  }
  closeInspection(event?: Event): void {
    if (
      !this.inspection() ||
      this.configuration() ||
      this.preflightConfiguration() ||
      this.simulationOpen() ||
      this.document.querySelector('dialog:modal')
    )
      return;
    event?.preventDefault();
    this.inspection.set(null);
    this.motorSelection.set({ id: '', revision: 0 });
    if (this.inspectionOpener?.isConnected)
      this.inspectionOpener.focus({ preventScroll: true });
    this.inspectionOpener = null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { engine: null, feedId: null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
      replaceUrl: true
    });
  }
  readonly sandbox = inject(AdminSandboxService);
  readonly simulationOpen = signal(false);
  readonly simulationLab = viewChild(EngineSimulationLabComponent);
  readonly modalConnectorOpened = signal(false);
  readonly modalConnectorControl =
    viewChild<EnginePreflightConnectorComponent>('modalConnector');
  closePreflightConfiguration(): void {
    this.preflightConfiguration.set(null);
    void this.connectorControl()?.refresh();
  }
  readonly preflightRuntime = signal<PreflightRuntimeStatus | null>(null);
  private readonly runtimeControl = viewChild(EnginePreflightRuntimeComponent);
  private readonly connectorControl = viewChild(
    EnginePreflightConnectorComponent
  );
  private readonly injector = inject(Injector);
  readonly observedPreflightRuntime = computed(() => {
    const status = this.preflightRuntime();
    const age = status
      ? Math.max(this.clock(), Date.now()) - Date.parse(status.observedAt)
      : Infinity;
    return status?.target === 'preflight' && age >= -5000 && age <= 45000
      ? status
      : null;
  });
  private readonly editor = viewChild(AdminDestinationSettingsComponent);
  readonly configuration = signal<{
    feedId: PublicationFeedId;
    section: DestinationConfigurationSection;
    name: string;
  } | null>(null);
  readonly preflightConfiguration =
    signal<PreflightConfigurationSection | null>(null);
  readonly preflightPoints = computed<EngineConfigurationPoint[]>(() => {
    const snapshot = this.data();
    if (!snapshot) return [];
    const facts = engineSupervision(
      snapshot,
      'preflight',
      null,
      this.clock()
    ).observations;
    return (['connector', 'preparation', 'relay'] as const).map((id) => {
      const fact = facts.find((item) => item.id === id)!;
      return {
        id,
        label: this.ct('preflight.' + id + '.title'),
        status: this.ct('states.' + fact.state),
        tone: fact.tone,
        icon:
          id === 'connector'
            ? 'globe'
            : id === 'preparation'
              ? 'publications'
              : 'clock',
        hint: this.ct(
          id === 'preparation'
            ? 'business.validation'
            : id === 'relay'
              ? 'diagnosticOnly'
              : 'serverManaged'
        )
      };
    });
  });
  readonly preflightTitle = computed(
    () =>
      this.t('preflightTitle') +
      ' / ' +
      this.ct(
        'preflight.' + (this.preflightConfiguration() ?? 'connector') + '.title'
      )
  );
  readonly refreshingConfiguration = signal(false);
  readonly configurationNotice = signal('');
  readonly configurationBusy = computed(
    () => !!(this.editor()?.busy() || this.editor()?.writePending())
  );
  readonly configurationTitle = computed(() => {
    const config = this.configuration();
    return config
      ? config.name +
          ' · ' +
          this.t(
            'configuration.' +
              (config.section === 'rules'
                ? 'schedule'
                : config.section === 'access'
                  ? 'connection'
                  : 'pause')
          )
      : this.t('configuration.label');
  });
  private readonly admin = inject(FundingAdminService);
  readonly i18n = inject(FundingI18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap
  });
  readonly scope = computed<EngineRoomScope>(() => ({
    ...(this.params().has('sponsorshipId')
      ? { sponsorshipId: this.params().get('sponsorshipId')! }
      : {}),
    ...(this.params().has('deliveryId')
      ? { deliveryId: this.params().get('deliveryId')! }
      : {})
  }));
  readonly contextual = computed(
    () => !!(this.scope().sponsorshipId || this.scope().deliveryId)
  );
  readonly measurementContext = computed(() =>
    JSON.stringify([
      this.scope(),
      this.admin.sessionGeneration(),
      this.admin.identity()?.id,
      this.admin.identity()?.role
    ])
  );
  readonly decisionId = computed(() => this.params().get('decisionId'));
  readonly selected = signal<'publications' | 'preflight'>('publications');
  readonly selectedFeedId = signal<PublicationFeedId | null>(null);
  readonly connectionChecking = computed(
    () =>
      this.configuration()?.section === 'access' &&
      this.editor()?.busy() === true
  );
  readonly configurationPoints = computed<EngineConfigurationPoint[]>(() => {
    const feed = this.selectedFeed();
    if (!feed) return [];
    return [
      {
        id: 'rules',
        label: this.t('configuration.schedule'),
        icon: 'calendar',
        status: this.t(this.stale() ? 'staleState' : 'configuration.saved'),
        tone: this.stale() ? 'unknown' : 'configured'
      },
      {
        id: 'access',
        label: this.t('configuration.connection'),
        icon: 'globe',
        status: this.connectionChecking()
          ? this.ct('checking')
          : this.stale()
            ? this.t('staleState')
            : feed.mode === 'disabled'
              ? this.pt('modes.disabled')
              : !feed.configured
                ? this.i18n.t('admin.destinationSettings.notConfigured')
                : feed.mode === 'mock'
                  ? this.pt('modes.mock') +
                    ' · ' +
                    this.i18n.t(
                      'admin.publicationAutomation.connection.' +
                        feed.connection
                    )
                  : this.i18n.t(
                      'admin.publicationAutomation.connection.' +
                        feed.connection
                    ),
        tone: this.connectionChecking()
          ? 'running'
          : this.stale()
            ? 'unknown'
            : feed.mode === 'disabled'
              ? 'off'
              : !feed.configured ||
                  feed.connection === 'expired' ||
                  feed.connection === 'error'
                ? 'error'
                : feed.connection === 'ready' &&
                    feed.mode === 'live' &&
                    !!observedTimestamp(feed.checkedAt, this.clock())
                  ? 'ready'
                  : 'attention'
      },
      {
        id: 'activation',
        label: this.t('configuration.pause'),
        icon: 'settings',
        status: this.stale()
          ? this.t('staleState')
          : feed.mode === 'disabled'
            ? this.pt('modes.disabled')
            : this.i18n.t(
                'admin.publicationAutomation.' +
                  (feed.paused ? 'paused' : 'active')
              ),
        tone: this.stale()
          ? 'unknown'
          : feed.paused || feed.mode === 'disabled'
            ? 'off'
            : 'configured'
      }
    ];
  });
  readonly configurationContext = computed(() => ({
    sponsorshipId: this.scope().sponsorshipId ?? null,
    deliveryId: this.scope().deliveryId ?? null,
    decisionId: this.decisionId(),
    feedId: this.configuration()?.feedId ?? null
  }));
  openConfiguration(section: EngineConfigurationSection): void {
    if (
      section === 'connector' ||
      section === 'preparation' ||
      section === 'relay'
    ) {
      if (this.selected() === 'preflight' && this.data()) {
        if (section === 'connector') {
          this.modalConnectorOpened.set(true);
          void this.modalConnectorControl()?.refresh();
        }
        this.preflightConfiguration.set(section);
      }
      return;
    }
    const feed = this.selectedFeed();
    this.configurationNotice.set('');
    if (feed)
      this.configuration.set({
        feedId: feed.id,
        section,
        name: this.feedName(feed)
      });
  }
  async closeConfiguration(): Promise<void> {
    if (this.refreshingConfiguration()) return;
    // A pending write must be reconciled before dismissing its contextual editor.
    if (this.editor()?.writePending()) return;
    if (await this.canLeave()) this.configuration.set(null);
  }
  async configurationSaved(notice: string): Promise<void> {
    const configuration = this.configuration();
    this.refreshingConfiguration.set(true);
    await this.load(true);
    this.refreshingConfiguration.set(false);
    if (this.configuration() === configuration) {
      this.configurationNotice.set(this.i18n.t(notice));
      this.configuration.set(null);
    }
  }
  canLeave(): Promise<boolean> {
    if (!this.admin.hasValidAdminSession()) return Promise.resolve(true);
    if (this.editor()?.writePending()) return Promise.resolve(false);
    return this.refreshingConfiguration()
      ? Promise.resolve(false)
      : (this.editor()?.canLeave() ?? Promise.resolve(true));
  }
  readonly inspectorView = signal<'overview' | 'diagnostic'>('overview');
  readonly selectedFeed = computed(
    () =>
      this.data()?.publications.feeds.find(
        (feed) => feed.id === this.selectedFeedId()
      ) ?? null
  );
  readonly data = signal<EngineRoomSnapshot | null>(null);
  readonly supervision = computed(() => {
    const snapshot = this.data();
    return snapshot &&
      (this.inspection() === 'preflight' ||
        this.inspection() === 'publications')
      ? engineSupervision(
          snapshot,
          this.selected(),
          this.selectedFeedId(),
          this.clock()
        )
      : null;
  });
  readonly configurationIssue = computed(() => {
    const section = this.configuration()?.section;
    return (
      this.supervision()?.issues.find(
        (issue) =>
          issue.action.kind === 'configure' && issue.action.section === section
      ) ?? null
    );
  });
  async followDiagnostic(action: EngineDiagnosticAction): Promise<void> {
    if (action.kind === 'connector-control') {
      if (this.preflightConfiguration() === 'relay')
        this.preflightConfiguration.set('connector');
      this.modalConnectorOpened.set(true);
      afterNextRender(
        () => {
          const control = this.modalConnectorControl();
          void control?.refresh();
          control?.focusControl(true);
        },
        {
          injector: this.injector
        }
      );
      return;
    }
    if (action.kind === 'refresh') {
      await this.load(!!this.preflightConfiguration());
      return;
    }
    if (action.kind === 'configure') {
      this.openConfiguration(action.section);
      return;
    }
    if (action.kind === 'preflight') {
      this.openConfiguration(action.section);
      return;
    }
    if (action.kind === 'select') {
      const feed = this.data()?.publications.feeds.find(
        (item) => item.id === action.feedId
      );
      if (feed) this.selectFeed(feed);
      return;
    }
    await this.router.navigate(
      [
        action.workspace === 'preflight'
          ? '/admin/fundraiser/preflight'
          : '/admin/fundraiser/publications/automation'
      ],
      {
        queryParams:
          action.workspace === 'preflight'
            ? { view: action.view ?? 'desk' }
            : {
                ...this.scope(),
                ...(action.deliveryId ? { deliveryId: action.deliveryId } : {})
              }
      }
    );
  }
  readonly flowTotals = computed(() => {
    const flow = this.data()?.flowMeasurement;
    return flow?.status === 'available' ? flow.totals : null;
  });
  readonly kpis = computed(() => {
    const totals = this.flowTotals();
    const queue = this.data()?.workQueue;
    return [
      {
        key: 'created',
        icon: 'publications' as const,
        value: totals?.entries,
        tone: 'cyan'
      },
      {
        key: 'qualified',
        icon: 'check' as const,
        value: totals?.qualifiedExits,
        tone: 'green'
      },
      {
        key: 'open',
        icon: 'transparency' as const,
        value: totals?.open,
        tone: 'gold'
      },
      {
        key: 'overdue',
        icon: 'clock' as const,
        value: totals?.overdue,
        tone: totals?.overdue ? 'alert' : 'amber'
      },
      {
        key: 'human',
        icon: 'sponsors' as const,
        value: queue?.available ? queue.humanTotal : null,
        tone: 'human'
      },
      {
        key: 'platform',
        icon: 'settings' as const,
        value: queue?.available ? queue.platformTotal : null,
        tone: 'cyan'
      }
    ];
  });
  number(value: number | null | undefined): string {
    return value == null
      ? this.t('unknownValue')
      : new Intl.NumberFormat(this.i18n.currentLanguage()).format(value);
  }
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly clock = signal(Date.now());
  readonly stale = computed(() => {
    const data = this.data();
    const at = data ? observedTimestamp(data.observedAt, this.clock()) : null;
    return !!data && (!at || this.clock() - Date.parse(at) > 180_000);
  });
  readonly heartbeat = computed(() =>
    heartbeatState(
      this.data()?.preflight.lastWorkerSeenAt ?? null,
      this.clock()
    )
  );
  readonly health = engineFeedHealth;
  readonly inspectionTitle = () => {
    const feed = this.selectedFeed();
    return feed
      ? this.feedName(feed)
      : this.t(
          this.selected() === 'publications'
            ? 'publicationsTitle'
            : 'preflightTitle'
        );
  };
  readonly feedName = (feed: PublicationFeed): string =>
    `${feed.id.endsWith(':facebook') ? 'Facebook' : 'LinkedIn'} · ${feed.id.split(':')[0].toUpperCase()}`;
  readonly publicationState = (): string => {
    const data = this.data()?.publications;
    if (!data?.available) return this.t('unknown');
    if (data.feeds.some((feed) => feed.mode === 'disabled' || !feed.configured))
      return this.t('configurationReview');
    if (this.attention()) return this.t('dependenciesReview');
    return this.t(data.workerEnabled ? 'enabled' : 'disabled');
  };
  readonly preflightState = (): string => {
    const runtime = this.observedPreflightRuntime();
    if (runtime) return this.ct('runtime.' + runtime.state);
    if (this.stale()) return this.t('staleState');
    const data = this.data()?.preflight;
    if (!data?.available) return this.t('unknown');
    return this.t(
      data.connectorEnabled
        ? 'connectorConfigured'
        : data.localPreparationEnabled
          ? 'localPreparation'
          : 'notConnected'
    );
  };
  readonly inspectionState = (): string =>
    this.selected() === 'preflight'
      ? this.preflightState()
      : this.stale()
        ? this.t('staleState')
        : this.selectedFeed()
          ? this.pt(engineFeedHealth(this.selectedFeed()!))
          : this.selected() === 'publications'
            ? this.publicationState()
            : this.preflightState();
  readonly consequence = (): string => {
    if (this.stale()) return this.t('staleConsequence');
    if (this.selected() === 'preflight') return this.t('preflightAuthority');
    const data = this.data()?.publications;
    if (!data?.available) return this.t('publicationsUnavailable');
    const feed = this.selectedFeed();
    if (feed) {
      if (feed.mode === 'disabled') return this.t('moduleDisabledConsequence');
      if (!feed.configured || feed.connection !== 'ready')
        return this.t('moduleConnectionConsequence');
      if (feed.paused) return this.t('modulePausedConsequence');
    }
    if (
      data.feeds.length &&
      data.feeds.every((item) => item.mode === 'disabled')
    )
      return this.t('allDisabledConsequence');
    if (!data.workerEnabled) return this.t('workerDisabledConsequence');
    if (!feed && this.attention()) return this.t('dependenciesConsequence');
    return this.t('approvalBoundary');
  };
  motorState(
    feed?: PublicationFeed
  ): 'off' | 'unknown' | 'attention' | 'error' | 'verified' {
    if (this.stale()) return 'unknown';
    if (feed) {
      if (feed.mode === 'disabled') return 'off';
      if (
        !feed.configured ||
        feed.connection === 'error' ||
        feed.connection === 'expired'
      )
        return 'error';
      if (feed.connection !== 'ready') return 'attention';
      // Account readiness is not a measurement of the publishing process.
      return feed.paused || this.data()?.publications.workerEnabled === false
        ? 'off'
        : 'unknown';
    }
    const data = this.data()?.publications;
    return !data?.available
      ? 'unknown'
      : data.workerEnabled === false
        ? 'off'
        : this.attention()
          ? 'attention'
          : 'unknown';
  }
  motorTone(feed?: PublicationFeed): AdminStatusLightTone {
    const state = this.motorState(feed);
    return state === 'verified' ? 'ready' : state;
  }
  preflightMotorState(): 'off' | 'unknown' | 'running' {
    const runtime = this.observedPreflightRuntime();
    if (runtime)
      return runtime.state === 'running'
        ? 'running'
        : runtime.state === 'stopped'
          ? 'off'
          : 'unknown';
    const preflight = this.data()?.preflight;
    return this.stale() ||
      !preflight?.available ||
      preflight.connectorEnabled ||
      preflight.localPreparationEnabled
      ? 'unknown'
      : 'off';
  }
  inspectionTone(): AdminStatusLightTone {
    return this.selectedFeed()
      ? this.motorTone(this.selectedFeed()!)
      : this.selected() === 'preflight'
        ? this.preflightMotorState()
        : this.motorTone();
  }
  relayTone(): AdminStatusLightTone {
    const preflight = this.data()?.preflight;
    if (this.stale() || !preflight?.available) return 'unknown';
    if (!preflight.connectorEnabled) return 'off';
    return this.heartbeat() === 'recent'
      ? 'ready'
      : this.heartbeat() === 'stale'
        ? 'attention'
        : 'unknown';
  }
  readonly motorSelection = signal({ id: '', revision: 0 });
  selectEngine(engine: 'publications' | 'preflight'): void {
    this.focusInspection();
    this.inspection.set(engine);
    this.motorSelection.update((previous) => ({
      id: engine,
      revision: previous.revision + 1
    }));
    this.selected.set(engine);
    this.selectedFeedId.set(null);
    this.inspectorView.set('overview');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        feedId: null,
        engine
      },
      queryParamsHandling: 'merge',
      scroll: 'manual',
      replaceUrl: true
    });
  }
  selectFeed(feed: PublicationFeed): void {
    this.focusInspection();
    this.inspection.set('publications');
    this.motorSelection.update((previous) => ({
      id: feed.id,
      revision: previous.revision + 1
    }));
    this.selected.set('publications');
    this.selectedFeedId.set(feed.id);
    this.inspectorView.set('overview');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { feedId: feed.id, engine: null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
      replaceUrl: true
    });
  }
  private request = 0;
  private destroyed = false;
  readonly attention = computed(
    () =>
      this.data()?.publications.feeds.filter(
        (feed) => engineFeedHealth(feed) !== 'ready'
      ).length ?? 0
  );
  readonly ct = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.' + key);
  readonly pt = (key: string) =>
    this.i18n.t('admin.pilotage.publicationHealth.' + key);
  readonly date = (value: string | null): string => {
    if (!value || !Number.isFinite(Date.parse(value)))
      return this.t('notObserved');
    return new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  };
  constructor() {
    registerAdminEngineRoomTranslations();
    afterNextRender(() => {
      if (this.params().get('simulation') === '1')
        this.simulationOpen.set(true);
    });
    effect(() => {
      if (
        this.params().get('engine') === 'preflight' &&
        this.params().get('simulation') !== '1'
      )
        this.simulationOpen.set(false);
    });
    // Selection query parameters must not discard the current observation or DOM.
    // Only a dossier/session change requires a fresh scoped read.
    effect(() => {
      this.measurementContext();
      untracked(() => {
        ++this.request;
        this.configuration.set(null);
        this.preflightConfiguration.set(null);
        this.configurationNotice.set('');
        this.data.set(null);
        this.selected.set(
          this.params().get('engine') === 'preflight'
            ? 'preflight'
            : 'publications'
        );
        this.selectedFeedId.set(
          this.selected() === 'preflight'
            ? null
            : (this.params().get('feedId') as PublicationFeedId | null)
        );
        const engine = this.params().get('engine');
        this.inspection.set(
          engine === 'publications' ||
            engine === 'preflight' ||
            engine === 'calendar' ||
            engine === 'validation'
            ? engine
            : this.params().has('feedId')
              ? 'publications'
              : null
        );
        this.loading.set(false);
        this.failed.set(false);
        if (this.browser && this.admin.hasValidAdminSession()) void this.load();
      });
    });
    const timer = this.browser
      ? setInterval(() => this.clock.set(Date.now()), 30_000)
      : null;
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      ++this.request;
      this.data.set(null);
      if (timer) clearInterval(timer);
    });
  }
  async load(preserveSnapshot = false): Promise<void> {
    if (this.destroyed) return;
    void this.runtimeControl()?.refresh();
    // Re-reading observations is not a new selection or observed machine activity.
    this.motorSelection.set({ id: '', revision: 0 });
    const request = ++this.request;
    this.loading.set(true);
    this.failed.set(false);
    if (!preserveSnapshot) this.data.set(null);
    try {
      const data = await this.admin.engineRoom(this.scope());
      if (this.destroyed || request !== this.request) return;
      this.data.set(data);
      if (
        this.selectedFeedId() &&
        !data.publications.feeds.some(
          (feed) => feed.id === this.selectedFeedId()
        )
      )
        this.selectedFeedId.set(null);
      this.clock.set(Date.now());
    } catch (error) {
      if (this.destroyed || request !== this.request) return;
      this.data.set(null);
      this.preflightConfiguration.set(null);
      this.failed.set(true);
      if (error instanceof AdminDashboardRequestError && error.status === 401)
        this.admin.clearAdminSession();
    } finally {
      if (!this.destroyed && request === this.request) this.loading.set(false);
    }
  }
}
