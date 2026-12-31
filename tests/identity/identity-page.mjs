const identities = {
  owner: {
    label: 'Propriétaire',
    avatar: 'owner',
    description: 'Administrer les accès et piloter le fonds.'
  },
  operator: {
    label: 'Opérateur',
    avatar: 'operator',
    description: 'Traiter les opérations autorisées.'
  },
  reader: {
    label: 'Lecteur',
    avatar: 'viewer',
    description: 'Consulter les données et les registres.'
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
  const options = subjects.map((subject, index) => ({ subject, index }));
  const profiles = options.filter(({ subject }) => identities[subject]?.avatar);
  const scenarios = options.filter(
    ({ subject }) => !identities[subject]?.avatar
  );
  const renderCard = ({ subject, index }) => {
    const identity = identities[subject] ?? {
      label: subject,
      description: 'Identité de test.'
    };
    const titleId = `identity-option-${index}-title`;
    const descriptionId = `identity-option-${index}-description`;
    return `<label class="identity-card" data-og7="sandbox-identity-card">
      <input type="radio" name="subject" value="${escapeHtml(subject)}" aria-labelledby="${titleId}" aria-describedby="${descriptionId}" ${index === 0 ? 'checked' : ''} required>
      <span class="identity-card-content">
        <span class="identity-avatar"><img src="/assets/identity/${identity.avatar ?? 'generic'}.${identity.avatar ? 'webp' : 'svg'}" alt="" width="250" height="250"></span>
        <span class="identity-information"><strong id="${titleId}">${escapeHtml(identity.label)}</strong><span id="${descriptionId}">${escapeHtml(identity.description)}</span></span>
        <span class="selection-indicator" aria-hidden="true"><span class="unselected">Choisir cette identité</span><span class="selected"><span class="selection-check">✓</span> Identité sélectionnée</span></span>
      </span>
    </label>`;
  };
  return `<!doctype html>
<html lang="fr-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Identité simulée · OpenG7</title>
  <link rel="stylesheet" href="/assets/identity/identity.css">
</head>
<body>
<picture class="identity-landscape" aria-hidden="true" data-og7="identity-landscape">
  <source media="(max-width: 48rem)" srcset="/assets/identity/admin-login-nordic-960.webp">
  <img src="/assets/identity/admin-login-nordic-1920.webp" alt="" width="1920" height="1080" fetchpriority="high">
</picture>
<main class="sandbox-identity-page">
  <header class="sandbox-brand">
    <a class="identity-wordmark" href="#identity-heading" aria-label="OpenG7 Funding Platform">
      <svg viewBox="0 0 100 64" aria-hidden="true" focusable="false">
        <path fill="#f3c775" d="m8 48 18-13-4-9 11 3 5-16 8 9L56 3l6 18 10-5-3 16 14 12-22-7-13 8-18 6Z"/>
        <path fill="#ffe1a1" d="M3 56C31 52 48 31 57 10l-3 24 14-6 24 24-31-14C43 49 25 56 3 56Z"/>
        <path fill="#8fc7e6" d="M31 61c28-20 42-20 66-8-28-5-43 1-66 8Z"/>
      </svg>
      <span><strong>OpenG7</strong><span>Funding Platform</span></span>
    </a>
    <span class="sandbox-badge" data-og7="identity-simulation-badge"><span aria-hidden="true">◇</span> Simulation locale</span>
  </header>
  <section class="identity-heading" aria-labelledby="identity-heading">
    <p class="eyebrow">LA RAFFINERIE · IDENTITÉ SIMULÉE</p>
    <h1 id="identity-heading">Choisir votre identité</h1>
    <p>Choisissez une identité fictive pour explorer l’administration.</p>
    <svg class="identity-mountains" viewBox="0 0 320 48" aria-hidden="true" focusable="false">
      <path d="m3 44 66-22 24 9 47-26 44 24 27-11 40 14 66 12"/>
      <path d="m69 22 4 10 20-1 47-26-12 27 17-14 39 11 27-11-3 13 43 1"/>
    </svg>
  </section>
  <aside class="sandbox-safety-notice"><span aria-hidden="true">◇</span><div><strong>Fournisseur d’identité simulé</strong><p>Aucun mot de passe réel n’est demandé. Les accès restent vérifiés par l’application.</p></div></aside>
  <form class="identity-selection-form" action="/approve" method="post">
    <input type="hidden" name="ticket" value="${escapeHtml(ticket)}">
    <fieldset class="identity-options"><legend class="visually-hidden">Identité de test</legend>
      ${profiles.length ? `<div class="identity-grid" data-og7="identity-profiles">${profiles.map(renderCard).join('')}</div>` : ''}
      ${
        scenarios.length
          ? `<details class="identity-scenarios" data-og7="identity-test-scenarios" ${scenarios.some(({ index }) => index === 0) ? 'open' : ''}>
        <summary><span>Scénarios de test</span><span class="scenario-selected-status">Scénario sélectionné</span></summary>
        <p class="scenario-help">Explorer les refus de connexion avec des identités fictives.</p>
        <div class="scenario-grid">${scenarios.map(renderCard).join('')}</div>
      </details>`
          : ''
      }
    </fieldset>
    <div class="identity-actions"><button type="submit" data-og7="identity-continue">Continuer <span aria-hidden="true">→</span></button><p>La sélection prépare votre choix. Ce bouton lance la connexion.</p></div>
  </form>
  <footer class="sandbox-footer"><span>OPENG7 · IDENTITÉS DE TEST</span><span>Simulation locale · Aucun compte réel créé</span></footer>
</main>
</body></html>`;
}
