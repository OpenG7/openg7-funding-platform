import type {
  PublicationAutomationFilter,
  PublicationPreparationCounts,
  PublicationDelivery,
  PublicationFeed
} from './publication-automation.js';
import type { SponsorshipGoldenPathObservation } from './sponsorship-golden-path.js';
import type { AdminWorkQueueResponse } from './admin-work-queue.js';
import type { AdminFlowMeasurement } from './admin-flow-measurement.js';

/** A read projection, never a command or evidence of provider delivery. */
export type EngineRoomScope = Pick<
  PublicationAutomationFilter,
  'sponsorshipId' | 'deliveryId'
>;
export interface EngineRoomSnapshot {
  readonly calendarAi?: import('./calendar-ai.js').CalendarAiObservation;
  readonly flowMeasurement?: AdminFlowMeasurement | null;
  /** Existing canonical attention queue; no separate decisions or mutations. */
  readonly workQueue?: AdminWorkQueueResponse | null;
  /** Absent on older APIs; null outside an exact dossier scope. */
  readonly goldenPath?: SponsorshipGoldenPathObservation | null;
  readonly observedAt: string;
  readonly scope: EngineRoomScope;
  readonly publications: {
    readonly available: boolean;
    readonly workerEnabled: boolean | null;
    /** Absent on older APIs; independent of scoped destinations and publication reads. */
    readonly workerActivity?:
      import('./publication-automation.js').PublicationWorkerActivity | null;
    readonly feeds: readonly PublicationFeed[];
    readonly deliveries: readonly PublicationDelivery[];
    /** Scoped sources without an outgoing delivery. Missing on older or incomplete reads. */
    readonly preparation?: PublicationPreparationCounts;
    /** The preparation page and the delivery list have independent bounds. */
    readonly deliveriesPartial?: boolean;
    readonly partial: boolean;
  };
  readonly preflight: {
    readonly connectorEnabled: boolean;
    readonly localPreparationEnabled: boolean;
    /** Absent on older APIs. Editorial transport is distinct from remote health. */
    readonly preparationTransport?: 'connector' | 'standalone' | 'disabled';
    readonly available: boolean;
    /** Connection to the remote Preflight service is not tested by this read. */
    readonly connection: 'disabled' | 'not_verified' | 'unavailable';
    readonly lastWorkerSeenAt: string | null;
    /** These counts describe the connector tenant globally, not a selected dossier. */
    readonly pending: number | null;
    readonly quarantined: number | null;
  };
}
