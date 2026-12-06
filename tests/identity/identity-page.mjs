const identities = {
  owner: {
    label: 'Propriétaire',
    avatar: 'owner',
    description: 'Personnage de test propriétaire.'
  },
  operator: {
    label: 'Opérateur',
    avatar: 'operator',
    description: 'Personnage de test opérateur.'
  },
  reader: {
    label: 'Lecteur',
    avatar: 'viewer',
    description: 'Personnage de test en lecture seule.'
  },
  unknown: {
    label: 'Compte inconnu',
    description: 'Vérifier le refus d’un compte non autorisé.'
  },
  'no-mfa': {
    label: 'Sans double facteur',
    description: 'Vérifier le refus d’une connexion sans MFA.'
  },
  'bad-signature': {
    label: 'Signature invalide',
    description: 'Vérifier le refus d’un jeton mal signé.'
  }
};

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]
  );
}

/** Presentation only: the provider remains the owner of subjects and authorization. */
export function renderIdentityPage(ticket, subjects) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Identité simulée · OpenG7</title>
  <link rel="stylesheet" href="/assets/identity/identity.css">
</head>
<body>
<main class="sandbox-identity-page">
  <header class="sandbox-brand"><a href="#identity-heading" aria-label="OpenG7"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span> OpenG7</a><span class="sandbox-badge">SANDBOX</span></header>
  <section class="identity-heading" aria-labelledby="identity-heading">
    <p class="eyebrow">LA RAFFINERIE · ESPACE D’EXPLORATION</p>
    <h1 id="identity-heading">Identité simulée</h1>
    <p>Choisissez votre identité de test pour accéder à la raffinerie.</p>
  </section>
  <aside class="sandbox-safety-notice"><span aria-hidden="true">◇</span><div><strong>Fournisseur d’identité simulé</strong><p>Identités fictives pour les tests. Aucun mot de passe réel n’est demandé. Les accès restent vérifiés par l’application.</p></div></aside>
  <form class="identity-selection-form" action="/approve" method="post">
    <input type="hidden" name="ticket" value="${escapeHtml(ticket)}">
    <fieldset class="identity-grid"><legend>Compte de test</legend>
      ${subjects
        .map((subject, index) => {
          const identity = identities[subject] ?? {
            label: subject,
            description: 'Identité de test.'
          };
          return `<label class="identity-card" data-og7="sandbox-identity-card">
          <input type="radio" name="subject" value="${escapeHtml(subject)}" ${index === 0 ? 'checked' : ''} required>
          <span class="identity-card-content">
            <span class="identity-avatar"><img src="/assets/identity/${identity.avatar ?? 'generic'}.${identity.avatar ? 'webp' : 'svg'}" alt="" width="250" height="250"></span>
            <span class="identity-information"><strong>${escapeHtml(identity.label)}</strong><code>${escapeHtml(subject)}</code><span>${escapeHtml(identity.description)}</span></span>
            <span class="selection-indicator" aria-hidden="true"><span class="unselected">Choisir ce personnage</span><span class="selected">✓ Personnage sélectionné</span></span>
          </span>
        </label>`;
        })
        .join('')}
    </fieldset>
    <div class="identity-actions"><button type="submit">Accéder à la raffinerie <span aria-hidden="true">→</span></button><p>La sélection prépare votre choix. Ce bouton lance la connexion.</p></div>
  </form>
  <footer class="sandbox-footer"><span>OPENG7 · IDENTITÉS DE TEST</span><span>Simulation locale · Aucun compte réel créé</span></footer>
</main>
</body></html>`;
}
