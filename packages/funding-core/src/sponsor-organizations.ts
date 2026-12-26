/** A private, verified payer session. No token, storage key or publication grant in the projection. */
export interface SponsorOrganizationDossier {
  readonly id: string;
  readonly organizationId: string | null;
  readonly reference: string | null;
  readonly paidAt: string | null;
  readonly amountMinor: number;
  readonly currency: string;
  readonly details: {
    readonly companyName: string;
    readonly websiteUrl: string;
    readonly message: string;
    readonly contactName: string;
    readonly contactEmail: string;
  } | null;
}
export interface SponsorOrganizationWorkspace {
  readonly expiresAt: string;
  readonly currentId: string;
  readonly dossiers: readonly SponsorOrganizationDossier[];
}
export type SponsorOrganizationCommand =
  | { readonly action: 'read'; readonly token: string }
  | {
      readonly action: 'link';
      readonly token: string;
      readonly sourceId: string;
      readonly expectedOrganizationId: string | null;
      readonly confirmed: true;
    };

export interface SponsorLibraryImage {
  readonly id: string;
  readonly altText: string | null;
  readonly kind: 'supporting_image' | 'logo';
  readonly filename: string;
  readonly version: string;
}
