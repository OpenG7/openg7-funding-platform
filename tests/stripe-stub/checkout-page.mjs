const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const styles = `
*{box-sizing:border-box}
body{margin:0;background:#eef3f7;color:#102d46;font:16px/1.5 system-ui,sans-serif}
main{width:min(940px,94%);margin:clamp(16px,7vh,90px) auto}
header,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{margin:0 4px 20px;font-size:23px;font-weight:800;letter-spacing:-1px}
header span{color:#007665}
small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;font-weight:750}
header small{background:#ffedbd;color:#794507;border-radius:30px;padding:6px 13px}
article{display:grid;grid-template-columns:42% 58%;background:white;border-radius:22px;box-shadow:0 18px 55px #17395317}
aside,section{padding:clamp(22px,4vw,44px);min-width:0}
aside{border-radius:22px 0 0 22px;color:white;background:radial-gradient(ellipse at 110% 110%,#087869,transparent 63%),#102e4a;display:flex;flex-direction:column}
aside small{color:#9ce6d6}
h1,h2,p{margin:0 0 15px}
h1{font-size:clamp(25px,3vw,32px);letter-spacing:-.04em;margin-top:8px}
h2{font-size:20px}
.total{font-size:clamp(30px,4vw,42px);font-weight:700;letter-spacing:-.04em;margin:15px 0}
.summary{padding:18px 0;border-block:1px solid #ffffff42;margin-bottom:24px}
.notice{margin:auto 0 0;color:#e3f9f6}
label{display:block;font-weight:650;font-size:14px;flex:1;min-width:0}
input,button{font:inherit;width:100%;padding:12px;border:1px solid #acbdcb;border-radius:9px;color:inherit}
input{font-size:16px;font-weight:400;margin-top:6px}
input[readonly]{background:#f3f6f9;color:#445d72;font-variant-numeric:tabular-nums}
.hint{font-size:13px;color:#486076;margin:6px 0 21px;overflow-wrap:anywhere}
.row{margin-top:12px}
button{background:white;cursor:pointer;font-weight:650;font-size:14px;min-height:46px}
button:hover{background:#edf5f7}
.primary{background:#006b5d;color:white;border:none;margin-top:24px;font-size:16px}
.primary:hover{background:#005147}
:focus-visible{outline:3px solid #2275d1;outline-offset:3px}
a{display:block;text-align:center;color:#155978;margin-top:20px;font-weight:600}
[role=alert]{color:#872f1f;background:#fff0ea;padding:14px;border-radius:9px}
@media(max-width:760px){
article{display:block}
aside{border-radius:22px 22px 0 0}
.total{margin:0 0 8px}
.summary{padding:8px 0;margin-bottom:10px}
.notice,.summary{font-size:14px}
h1{margin:4px 0}
.row button{padding:9px 4px}
}
`;

function paymentForm(record) {
  if (record.paymentStatus === 'paid') {
    const destination = record.successUrl.replace(
      '{CHECKOUT_SESSION_ID}',
      record.id
    );
    return `<h2>Paiement simulé déjà confirmé</h2><p>Votre contribution est enregistrée. Vous pouvez retrouver votre dossier sans refaire le paiement.</p><a href="${escapeHtml(destination)}">Continuer vers OpenG7</a>`;
  }
  const back = `<a href="${escapeHtml(record.cancelUrl)}">Retourner à OpenG7</a>`;
  if (record.sessionStatus === 'expired')
    return `<h2>Session terminée</h2><p role="alert">Session simulée expirée. Retournez à OpenG7 pour commencer une nouvelle contribution.</p>${back}`;
  return `<h2>Informations de paiement</h2>
${record.declined ? '<p role="alert">Paiement simulé refusé. Vous pouvez réessayer avec le bouton de confirmation.</p>' : ''}
<form method="post">
<label>Courriel simulé<input type="email" name="email" required maxlength="254" autocomplete="off" pattern="[A-Za-z0-9._+\\-]+@simulation\\.example\\.test" aria-describedby="domain" value="${escapeHtml(record.customerEmail)}"></label>
<p class="hint" id="domain">Utilisez une adresse fictive en @simulation.example.test.</p>
<h2>Carte fictive</h2>
<label>Numéro de carte<input readonly value="4242 4242 4242 4242"></label>
<div class="row"><label>Expiration<input readonly value="12 / 34"></label><label>Code de sécurité<input readonly value="123"></label></div>
<button class="primary" type="submit">Confirmer le paiement simulé</button>
<div class="row"><button name="action" value="decline">Simuler un refus</button><button name="action" value="expire">Simuler une expiration</button></div>
</form>${back}`;
}

export function checkoutPage(record) {
  const amount = (record.amountTotal / 100).toFixed(2);
  const currency = escapeHtml(record.currency.toUpperCase());
  return `<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Checkout simulé · OpenG7</title><style>${styles}</style></head>
<body><main><header><div>Open<span>G7</span></div><small>Sandbox</small></header>
<article><aside><small>Récapitulatif</small><h1>Checkout simulé</h1>
<div class="total">${amount.replace('.', ',')} $ <small>${currency}</small></div>
<div class="summary">Contribution : ${amount} ${currency}</div>
<p class="notice"><strong>Aucun paiement réel.</strong><br>Cette simulation utilise uniquement des données fictives.</p></aside>
<section>${paymentForm(record)}</section></article></main></body></html>`;
}
