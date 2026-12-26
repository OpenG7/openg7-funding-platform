-- Additive only. No enrollment by name, payment or email.
CREATE TABLE sponsor_organization_access (
  email_message_id uuid PRIMARY KEY REFERENCES email_messages(id),
  contribution_id uuid NOT NULL REFERENCES fund_contributions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sponsor_organization_access_recent ON sponsor_organization_access(contribution_id, created_at DESC);

CREATE TABLE sponsor_organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sponsor_organization_members (
  organization_id uuid NOT NULL REFERENCES sponsor_organizations(id),
  payer_email text NOT NULL CHECK (payer_email = lower(btrim(payer_email)) AND length(payer_email) BETWEEN 3 AND 254),
  role text NOT NULL CHECK (role = 'owner'),
  PRIMARY KEY (organization_id, payer_email),
  UNIQUE(organization_id,role)
);
CREATE TABLE sponsor_organization_contributions (
  contribution_id uuid PRIMARY KEY REFERENCES fund_contributions(id),
  organization_id uuid NOT NULL REFERENCES sponsor_organizations(id),
  linked_at timestamptz NOT NULL DEFAULT now(),
  access_id uuid NOT NULL REFERENCES sponsor_organization_access(email_message_id)
);
CREATE INDEX sponsor_organization_history ON sponsor_organization_contributions(organization_id,linked_at);

CREATE TRIGGER sponsor_organization_access_immutable BEFORE UPDATE OR DELETE ON sponsor_organization_access FOR EACH ROW EXECUTE FUNCTION protect_sponsorship_commitment_history();
CREATE TRIGGER sponsor_organizations_immutable BEFORE UPDATE OR DELETE ON sponsor_organizations FOR EACH ROW EXECUTE FUNCTION protect_sponsorship_commitment_history();
CREATE TRIGGER sponsor_organization_members_immutable BEFORE UPDATE OR DELETE ON sponsor_organization_members FOR EACH ROW EXECUTE FUNCTION protect_sponsorship_commitment_history();
CREATE TRIGGER sponsor_organization_contributions_immutable BEFORE UPDATE OR DELETE ON sponsor_organization_contributions FOR EACH ROW EXECUTE FUNCTION protect_sponsorship_commitment_history();
