import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  afterRenderEffect,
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
import { EngineCollectivePlansComponent } from '../../components/engine-supervision/engine-collective-plans.component.js';
import { AdminPublicationChainComponent } from '../../components/admin-sponsors/admin-publication-chain.component.js';
import {
  publicationReturnId,
  publicationWorkshopParams
} from '../../components/admin-sponsors/publication-monitor-navigation.js';
import {
  preflightViewIcons,
  preflightWorkspacePath,
  preflightWorkspaceViews
} from '../../models/admin-preflight-workspace.js';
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
import { AdminStatusLightComponent } from '../../components/admin-ui/admin-status-light.component.js';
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
import { observeSandbox } from '../../services/sandbox-events.js';
import { EngineSimulationLabComponent } from '../../components/engine-supervision/engine-simulation-lab.component.js';

import {
  engineRoomPresentation,
  publicationLaneViews,
  type EngineRoomMotorState,
  type EngineRoomPresentationMessage,
  type EngineRoomStatusTone
} from './admin-engine-room-presentation.js';

/** Funding supervision with contextual access to the shared destination editor. */
@Component({
  selector: 'openg7-admin-engine-room-page',
  standalone: true,
  imports: [
    EngineCalendarAiComponent,
    EngineCollectivePlansComponent,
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
    'publications' | 'preflight' | 'calendar' | 'validation' | 'groups' | null
  >(null);
  readonly inspectionHeading =
    viewChild<ElementRef<HTMLElement>>('inspectionHeading');
  private readonly preflightTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('preflightTrigger');
  private readonly document = inject(DOCUMENT);
  private inspectionOpener: HTMLElement | null = null;
  readonly dispatchLanes = computed(() =>
    publicationLaneViews(this.data(), this.clock(), this.stale())
  );
  readonly scheduleView = signal(false);
  readonly technical = computed(
    () => !!this.previewLane() && this.inspectorView() === 'diagnostic'
  );
  showMonitor(view: 'monitor' | 'schedule' | 'diagnostic') {
    this.scheduleView.set(view === 'schedule');
    this.inspectorView.set(view === 'diagnostic' ? 'diagnostic' : 'overview');
  }
  readonly monitorIncident = computed(() => {
    const snapshot = this.data();
    if (!this.previewLane() || !snapshot || this.stale()) return null;
    const worker = this.supervision()?.issues.find(
      (issue) =>
        issue.id === 'workerCycleError' ||
        issue.id === 'workerSignalStale' ||
        issue.id === 'workerSignalMissing' ||
        issue.id === 'workerActivityUnavailable'
    );
    if (worker) return this.ct('issues.' + worker.id + '.title');
    const action = this.supervision()?.issues.find(
      (issue) => issue.id === 'destination'
    )?.action;
    const feed =
      action?.kind === 'select'
        ? snapshot.publications.feeds.find((feed) => feed.id === action.feedId)
        : null;
    return feed
      ? this.feedName(feed) +
          ' · ' +
          this.ct(
            'assembly.optimizer.' + (feed.paused ? 'paused' : 'connection')
          )
      : null;
  });
  readonly workerSummary = computed(() => {
    const activity = this.supervision()?.workerActivity;
    const state =
      this.data()?.publications.workerEnabled === false
        ? 'stopped'
        : activity?.presence === 'recent'
          ? 'recent'
          : activity?.presence === 'stale'
            ? 'stale'
            : 'unknown';
    return this.ct('assembly.optimizer.worker.' + state);
  });
  readonly previewLane = computed(() =>
    this.canOptimize() && this.inspectedLane()?.available
      ? this.inspectedLane()
      : null
  );
  readonly inspectedLane = computed(() =>
    this.selectedFeedId()
      ? null
      : this.dispatchLanes().find((item) => item.id === this.inspection())
  );
  readonly assemblyTitle = computed(() =>
    this.inspectedLane()
      ? this.ct('assembly.' + this.inspectedLane()!.lane)
      : this.inspection() === 'calendar'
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
    if (value === 'calendar' || value === 'validation' || value === 'groups')
      this.selectStage(value);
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
  selectStage(stage: 'calendar' | 'validation' | 'groups'): void {
    this.focusInspection();
    this.inspection.set(stage);
    if (stage === 'groups') {
      this.selected.set('publications');
      this.inspectorView.set('overview');
    }
    this.motorSelection.update((prev) => ({
      id: stage,
      revision: prev.revision + 1
    }));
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
    this.scheduleView.set(false);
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
  readonly canOptimize = computed(
    () =>
      this.sandbox.available() &&
      !this.contextual() &&
      this.admin.identity()?.role === 'owner'
  );
  private readonly queueView = viewChild(EngineCollectivePlansComponent);
  private readonly dispatchMotor =
    viewChild<ElementRef<HTMLButtonElement>>('dispatchMotor');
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
      ? { sponsorshipId: this.uniqueFilter('sponsorshipId') }
      : {}),
    ...(this.params().has('deliveryId')
      ? { deliveryId: this.uniqueFilter('deliveryId') }
      : {})
  }));
  readonly preflightPath = preflightWorkspacePath;
  readonly preflightViews = preflightWorkspaceViews;
  readonly preflightIcons = preflightViewIcons;
  readonly preflightSponsor = computed(() =>
    this.scope().deliveryId === undefined
      ? publicationReturnId(this.scope().sponsorshipId)
      : null
  );
  readonly workshopParams = computed(() => {
    const id = this.preflightSponsor();
    return id ? publicationWorkshopParams(id) : null;
  });
  private uniqueFilter(key: keyof EngineRoomScope): string {
    const values = this.params().getAll(key);
    return values.length === 1 ? values[0]! : '';
  }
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
  followDispatch(): void {
    this.closeSimulation();
    afterNextRender(
      () => {
        if (this.simulationOpen()) return;
        const motor = this.dispatchMotor()?.nativeElement;
        motor?.focus({ preventScroll: true });
        motor?.scrollIntoView({ block: 'center', inline: 'nearest' });
      },
      { injector: this.injector }
    );
  }
  closeSimulation(): void {
    const lab = this.simulationLab();
    if (lab?.target()) void lab.returnToEngines();
    else this.simulationOpen.set(false);
  }
  async canLeave(): Promise<boolean> {
    if (!this.admin.hasValidAdminSession()) return true;
    const editor = this.editor();
    if (editor?.writePending() || this.refreshingConfiguration()) return false;
    if (editor && !(await editor.canLeave())) return false;
    return this.simulationLab()?.canLeave() ?? true;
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
        this.inspection() === 'publications' ||
        this.inspection() === 'groups')
      ? engineSupervision(
          snapshot,
          this.selected(),
          this.selectedFeedId(),
          this.clock(),
          !!this.previewLane()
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
          ? this.preflightPath
          : '/admin/fundraiser/publications/automation'
      ],
      {
        queryParams:
          action.workspace === 'preflight'
            ? {
                view: action.view ?? 'desk',
                publicationReturn: this.preflightSponsor()
              }
            : {
                ...this.scope(),
                ...(action.deliveryId ? { deliveryId: action.deliveryId } : {})
              }
      }
    );
  }
  readonly flowTotals = computed(() => {
    return this.presentation().flowTotals;
  });
  readonly kpis = computed(() => this.presentation().kpis);
  readonly attention = computed(() => this.presentation().attention);
  number(value: number | null | undefined): string {
    return value == null
      ? this.t('unknownValue')
      : new Intl.NumberFormat(this.i18n.currentLanguage()).format(value);
  }
  readonly loading = signal(false);
  private dispatchDirty = false;
  private observingDispatch = false;
  private refreshDispatch = () => {
    if (
      this.destroyed ||
      this.document.visibilityState === 'hidden' ||
      this.simulationOpen() ||
      this.configuration() ||
      this.preflightConfiguration() ||
      !this.admin.hasValidAdminSession()
    )
      return;
    if (this.loading() || this.observingDispatch) {
      this.dispatchDirty = true;
      return;
    }
    this.observingDispatch = true;
    this.dispatchDirty = false;
    void this.load(true, true).finally(() => {
      this.observingDispatch = false;
      if (this.dispatchDirty) this.refreshDispatch();
    });
  };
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
    this.presentation().feedName(feed);
  readonly preflightState = (): string =>
    this.presentMessage(this.presentation().preflightState);
  readonly inspectionState = (): string =>
    this.presentMessage(this.presentation().inspectionState);
  readonly consequence = (): string =>
    this.presentMessage(this.presentation().consequence);
  motorState(feed?: PublicationFeed): EngineRoomMotorState {
    return this.presentation().motorState(feed);
  }
  motorTone(feed?: PublicationFeed): EngineRoomStatusTone {
    return this.presentation().motorTone(feed);
  }
  preflightMotorState(): 'off' | 'unknown' | 'running' {
    return this.presentation().preflightMotorState;
  }
  inspectionTone(): EngineRoomStatusTone {
    return this.presentation().inspectionTone;
  }
  relayTone(): EngineRoomStatusTone {
    return this.presentation().relayTone;
  }
  readonly motorSelection = signal({ id: '', revision: 0 });
  selectEngine(engine: 'publications' | 'preflight'): void {
    this.inspectEngine(engine);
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
  private inspectEngine(engine: 'publications' | 'preflight'): void {
    this.focusInspection();
    this.inspection.set(engine);
    this.motorSelection.update((previous) => ({
      id: engine,
      revision: previous.revision + 1
    }));
    this.selected.set(engine);
    this.selectedFeedId.set(null);
    this.inspectorView.set('overview');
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
  private readonly presentation = computed(() =>
    engineRoomPresentation({
      data: this.data(),
      stale: this.stale(),
      selected: this.selected(),
      selectedFeed: this.selectedFeed(),
      preflightRuntime: this.observedPreflightRuntime(),
      heartbeat: this.heartbeat()
    })
  );
  private presentMessage(message: EngineRoomPresentationMessage): string {
    switch (message.namespace) {
      case 'cockpit':
        return this.ct(message.key);
      case 'publicationHealth':
        return this.pt(message.key);
      case 'room':
        return this.t(message.key);
    }
  }
  readonly ct = (key: string) => this.i18n.t('admin.engineRoom.cockpit.' + key);
  readonly t = (key: string) => this.i18n.t('admin.engineRoom.' + key);
  readonly pt = (key: string) =>
    this.i18n.t('admin.pilotage.publicationHealth.' + key);
  readonly cycleTime = (value: string) =>
    new Intl.DateTimeFormat(this.i18n.currentLanguage(), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'America/Toronto',
      timeZoneName: 'short'
    }).format(new Date(value));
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
    // On return from a workspace, the inspector only exists after the first read.
    afterRenderEffect(() => {
      const heading = this.inspectionHeading();
      if (
        heading &&
        this.inspection() === 'preflight' &&
        !this.simulationOpen() &&
        this.document.activeElement === this.document.body
      ) {
        this.inspectionOpener = this.preflightTrigger()?.nativeElement ?? null;
        heading.nativeElement.focus({ preventScroll: true });
      }
    });
    // The simulation lab owns its own stream while open. Reconcile on every handoff.
    effect((cleanup) => {
      if (
        !this.browser ||
        !this.sandbox.available() ||
        this.simulationOpen() ||
        this.configuration() ||
        this.preflightConfiguration()
      )
        return;
      this.admin.sessionGeneration();
      this.admin.identity();
      if (!this.admin.hasValidAdminSession()) return;
      let disconnect: (() => void) | undefined;
      const sync = () => {
        disconnect?.();
        disconnect = undefined;
        if (this.document.visibilityState === 'hidden') return;
        disconnect = observeSandbox(this.admin, {
          topics: ['worker', 'calendar', 'publication', 'journey'],
          read: (topics) => {
            if (!topics || topics.some((topic) => topic !== 'worker'))
              this.queueView()?.invalidate();
            this.refreshDispatch();
          }
        });
      };
      untracked(sync);
      this.document.addEventListener('visibilitychange', sync);
      cleanup(() => {
        this.dispatchDirty = false;
        disconnect?.();
        this.document.removeEventListener('visibilitychange', sync);
      });
    });
    afterNextRender(() => {
      if (this.params().get('simulation') === '1')
        this.simulationOpen.set(true);
    });
    effect(() => {
      if (
        this.params().get('engine') === 'preflight' &&
        this.params().get('simulation') !== '1'
      ) {
        untracked(() => {
          if (this.simulationOpen() || this.inspection() !== 'preflight')
            this.inspectEngine('preflight');
          this.simulationOpen.set(false);
        });
      }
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
          this.selected() === 'preflight' ||
            this.params().get('engine') === 'groups'
            ? null
            : (this.params().get('feedId') as PublicationFeedId | null)
        );
        const engine = this.params().get('engine');
        this.inspection.set(
          engine === 'publications' ||
            engine === 'preflight' ||
            engine === 'calendar' ||
            engine === 'validation' ||
            engine === 'groups'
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
  async load(preserveSnapshot = false, background = false): Promise<void> {
    if (this.destroyed) return;
    if (!background) void this.runtimeControl()?.refresh();
    // Re-reading observations is not a new selection or observed machine activity.
    if (!background) this.motorSelection.set({ id: '', revision: 0 });
    const request = ++this.request;
    if (!background) this.loading.set(true);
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
      if (!this.destroyed && request === this.request) {
        this.loading.set(false);
        if (!background && this.dispatchDirty) this.refreshDispatch();
      }
    }
  }
}
