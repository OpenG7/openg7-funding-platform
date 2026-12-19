import { analyze, git, history, record } from './lib/structure/repository.mjs';
import { configure } from './lib/structure/hooks.mjs';
import {
  proposals,
  propose,
  recordCommitEvent,
  sessionEnd,
  verifyProposal
} from './lib/structure/proposal.mjs';

function summary(report) {
  const { sha, mode, processed, total, flagged, regressions, counts, date } =
    report;
  const findings = Object.entries(counts)
    .map(([key, n]) => key + '=' + n)
    .join(' ');
  return [
    date.slice(0, 10),
    mode,
    sha.slice(0, 10),
    processed + '/' + total + ' traités',
    flagged + ' signalés',
    mode === 'all' ? '' : regressions + ' dégradés',
    findings
  ]
    .filter(Boolean)
    .join(' · ');
}

function run() {
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel');
  const [action = 'commit', ref, ...rest] = process.argv.slice(2);
  const mode = action === 'post-commit' ? 'commit' : action;
  if (
    rest.length ||
    (ref && !['pr', 'propose-event', 'verify-proposal'].includes(mode))
  )
    throw new Error();
  if (mode === 'install' || mode === 'uninstall') {
    configure(root, mode === 'install');
    console.log(
      mode === 'install'
        ? 'Hook post-commit installé.'
        : 'Hook post-commit retiré.'
    );
    return;
  }
  if (mode === 'session-end') return sessionEnd(root);
  if (mode === 'verify-proposal') return verifyProposal(root, ref);
  if (mode === 'propose' || mode === 'propose-event') {
    const job = propose(root, ref, undefined, mode === 'propose-event');
    console.log(job ? JSON.stringify(job) : 'Aucune proposition en attente.');
    if (job?.status === 'failed') process.exitCode = 1;
    return;
  }
  if (mode === 'history') {
    for (const report of history(root)) console.log(summary(report));
    for (const job of proposals(root)) console.log(JSON.stringify(job));
    return;
  }
  if (!['commit', 'pr', 'all'].includes(mode)) throw new Error();
  const report = analyze(root, mode, ref);
  record(root, report);
  if (action === 'post-commit') recordCommitEvent(root, report);
  printReport(report);
}

function printReport(report) {
  console.log(summary(report));
  const rows = report.rows.filter((row) => (row.worse ?? row.signals).length);
  rows.sort(
    (a, b) => b.signals.length - a.signals.length || b.complexity - a.complexity
  );
  for (const row of rows.slice(0, 10))
    console.log(
      '  ' +
        JSON.stringify(row.file) +
        ' · ' +
        (row.worse ?? row.signals).join(', ')
    );
  if (report.skipped.length) {
    console.error(
      'Analyse incomplète. Fichiers dépassant 1 Mio',
      report.skipped.length
    );
    process.exitCode = 1;
  }
}

try {
  run();
} catch {
  console.error(
    'Échec du diagnostic OpenG7. Vérifier le dépôt, la référence Git et les hooks existants.'
  );
  console.error(
    'Usage: yarn structure [install|uninstall|commit|pr [base]|all|history|propose]'
  );
  process.exitCode = 1;
}
