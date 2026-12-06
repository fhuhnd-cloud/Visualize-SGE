import { SgeDataset } from '../types/sge';
import { AppLang } from '../utils/i18n';

/**
 * Domain-specific Duckomat / SGE / ISEM phrase & glossary rules (German -> English).
 * Ordered longest/most-specific first so multi-word technical terms are translated cleanly
 * before single-word fallbacks.
 */
const PHRASE_RULES: [RegExp, string][] = [
  // Phases, milestones & generations
  [/GSD-Abschlusspräsentation\s*\(Referenzsystem\)/gi, 'GSD Final Presentation (Reference System)'],
  [/GSD-Abschlusspräsentation/gi, 'GSD Final Presentation'],
  [/GSD-Abschluss/gi, 'GSD Completion'],
  [/Vorgängersystem/gi, 'Predecessor System'],
  [/Referenzsystem/gi, 'Reference System'],
  [/Aktuelle Entwicklung/gi, 'Current Development'],
  [/Aktuelle Version/gi, 'Current Version'],
  [/Entenrennen/gi, 'Duck Race'],
  [/Antrittsvorlesung/gi, 'Inaugural Lecture'],
  [/Ein-Sensor-Betrieb/gi, 'Single-Sensor Operation'],
  [/Dreigurt-Förderband/gi, 'Three-Belt Conveyor'],
  [/Wasch- und Sortieranlage/gi, 'Washing & Sorting System'],
  [/Waschanlage/gi, 'Washing System'],
  [/Sortiermodul/gi, 'Sorting Module'],

  // Hardware & mechanical components (Duckomat domain)
  [/Titangetriebe-Servo/gi, 'Titanium-Gear Servo'],
  [/Ultraschallsensor/gi, 'Ultrasonic Sensor'],
  [/Ultraschall/gi, 'Ultrasonic'],
  [/Lichtschranke/gi, 'Light Barrier'],
  [/NFC-Reader/gi, 'NFC Reader'],
  [/On-Metal-Tags/gi, 'On-Metal Tags'],
  [/Unterwasser-Klebeband/gi, 'Underwater Adhesive Tape'],
  [/Reparaturband/gi, 'Repair Tape'],
  [/Grundgerüst/gi, 'Base Frame'],
  [/ITEM-Profil/gi, 'ITEM Profile'],
  [/Seitenwände/gi, 'Side Walls'],
  [/Seitenwand/gi, 'Side Wall'],
  [/Zentrierung/gi, 'Centering'],
  [/Klöppel/gi, 'Clapper / Diverter'],
  [/Messingrohr/gi, 'Brass Tube'],
  [/Schirme/gi, 'Shields'],
  [/Schirm/gi, 'Shield'],
  [/Zahnstocher/gi, 'Toothpick'],
  [/Kettenrad/gi, 'Sprocket'],
  [/Umlenkrollen/gi, 'Idler Rollers'],
  [/Umlenkrolle/gi, 'Idler Roller'],
  [/Buchsenleisten/gi, 'Pin Header Sockets'],
  [/Buchsenleiste/gi, 'Pin Header Socket'],
  [/Lochrasterplatine/gi, 'Perfboard'],
  [/Lochraster/gi, 'Perfboard'],
  [/Spannungsspitzen/gi, 'Voltage Spikes'],
  [/Schaltrelais/gi, 'Switching Relay'],
  [/Gebläse/gi, 'Blower'],
  [/Wasserablauf/gi, 'Water Drainage'],
  [/Wasserdurchlass/gi, 'Water Passage'],
  [/Förderband/gi, 'Conveyor Belt'],
  [/Antriebsstrang/gi, 'Drivetrain'],
  [/Antrieb/gi, 'Drive'],
  [/Steuerung/gi, 'Control'],
  [/Sensorik/gi, 'Sensors'],
  [/Elektronik/gi, 'Electronics'],
  [/Mechanik/gi, 'Mechanics'],
  [/Gehäuse/gi, 'Housing'],
  [/Halterung/gi, 'Bracket / Mount'],
  [/Führung/gi, 'Guide'],
  [/Weiche/gi, 'Diverter'],
  [/Rutschen/gi, 'Chutes'],
  [/Rutsche/gi, 'Chute'],
  [/Lager/gi, 'Bearing'],
  [/Welle/gi, 'Shaft'],
  [/Gurt/gi, 'Belt'],
  [/Band/gi, 'Belt'],
  [/Düse/gi, 'Nozzle'],
  [/Pumpe/gi, 'Pump'],
  [/Wasser/gi, 'Water'],

  // States, failure modes & engineering actions
  [/Rutschquote Nasslauf/gi, 'Wet-Run Slip Rate'],
  [/Nasslauf/gi, 'Wet Run'],
  [/Trockenlauf/gi, 'Dry Run'],
  [/Schlupf/gi, 'Slip'],
  [/Steigung/gi, 'Incline'],
  [/Durchsatz/gi, 'Throughput'],
  [/Zuverlässigkeit/gi, 'Reliability'],
  [/ausgeworfen/gi, 'ejected'],
  [/verhakt/gi, 'jammed'],
  [/gerissen/gi, 'torn'],
  [/entfernt/gi, 'removed'],
  [/ersetzt/gi, 'replaced'],
  [/überarbeitet/gi, 'revised'],
  [/übernommen/gi, 'carried over'],
  [/integriert/gi, 'integrated'],
  [/kombiniert mit/gi, 'combined with'],
  [/optimiert/gi, 'optimized'],
  [/verstärkt/gi, 'reinforced'],
  [/angepasst/gi, 'adapted'],
  [/stabilisiert/gi, 'stabilized'],
  [/reduziert/gi, 'reduced'],
  [/erhöht/gi, 'increased'],
  [/verbessert/gi, 'improved'],
  [/getestet/gi, 'tested'],
  [/verifiziert/gi, 'verified'],
  [/validiert/gi, 'validated'],
  [/Entfall/gi, 'Removed'],
  [/Neuentwicklung/gi, 'New Development'],
  [/Bauteil-Integration/gi, 'Component Integration'],
  [/Funktionsintegration/gi, 'Function Integration'],
  [/Mikro-Iteration/gi, 'Micro-Iteration'],
  [/Entwicklungsschritt/gi, 'Development Step'],
  [/Ursache/gi, 'Root Cause'],
  [/Befund/gi, 'Finding'],
  [/Begründung/gi, 'Rationale'],
  [/Beobachtung/gi, 'Observation'],
  [/Hypothese/gi, 'Hypothesis'],
  [/Fakt/gi, 'Fact'],
  [/Maßnahme/gi, 'Countermeasure'],
  [/Ergebnis/gi, 'Result'],
  [/Bewertung/gi, 'Evaluation'],
  [/Änderung/gi, 'Change'],
  [/Problem/gi, 'Issue'],
  [/Lösung/gi, 'Solution'],
  [/Ausfall/gi, 'Failure'],
  [/Störung/gi, 'Malfunction'],
  [/Fehler/gi, 'Error'],
  [/Verstopfung/gi, 'Clogging'],
  [/Verklemmung/gi, 'Jamming'],
  [/Undichtigkeit/gi, 'Leakage'],
  [/Korrosion/gi, 'Corrosion'],
  [/Reibung/gi, 'Friction'],
  [/Schwingung/gi, 'Vibration'],
  [/Ausrichtung/gi, 'Alignment'],
  [/Montage/gi, 'Assembly'],
  [/Wartung/gi, 'Maintenance'],
  [/Zugänglichkeit/gi, 'Accessibility'],
  [/Sicherheit/gi, 'Safety'],

  // Units & quantifiers
  [/Enten\/min/gi, 'ducks/min'],
  [/\bEnten\b/g, 'ducks'],
  [/\bEnte\b/g, 'duck'],
  [/\bSekunden\b/gi, 's'],
  [/\bSekunde\b/gi, 's'],
  [/\bMinuten\b/gi, 'min'],
  [/\bStunden\b/gi, 'h'],
  [/\bStück\b/gi, 'pcs'],

  // Common connecting words (conservative to avoid mangling IDs/acronyms)
  [/\bdurch\b/g, 'via'],
  [/\bwegen\b/g, 'due to'],
  [/\bfür\b/g, 'for'],
  [/\bmit\b/g, 'with'],
  [/\bohne\b/g, 'without'],
  [/\bund\b/g, 'and'],
  [/\boder\b/g, 'or'],
  [/\bbei\b/g, 'at'],
  [/\bnach\b/g, 'after'],
  [/\bvor\b/g, 'before'],
  [/\bvon\b/g, 'from'],
  [/\bzu\b/g, 'to'],
  [/\bin\b/g, 'in'],
  [/\bauf\b/g, 'on'],
  [/\baus\b/g, 'from'],
  [/\bnicht\b/g, 'not'],
  [/\bkeine\b/g, 'no'],
  [/\bkein\b/g, 'no'],
  [/\bmehr\b/g, 'more'],
  [/\bweniger\b/g, 'less'],
  [/\bneu\b/g, 'new'],
  [/\bAlt\b/g, 'Legacy'],
];

const translationCache = new Map<string, string>();

/**
 * Non-destructively translates German domain content to English when `lang === 'en'`.
 * Returns the exact original string untouched when `lang === 'de'`.
 */
export function translateContentText(text: string | undefined, lang: AppLang): string {
  if (!text) return text ?? '';
  if (lang === 'de') return text;

  const cached = translationCache.get(text);
  if (cached !== undefined) return cached;

  let out = text;
  for (const [pattern, replacement] of PHRASE_RULES) {
    out = out.replace(pattern, replacement);
  }

  // Keep cache bounded
  if (translationCache.size > 4000) {
    translationCache.clear();
  }
  translationCache.set(text, out);
  return out;
}

/**
 * Returns a non-destructive localized view of `SgeDataset` for UI rendering & PNG export.
 * - When `lang === 'de'`: returns the exact original `dataset` reference.
 * - When `lang === 'en'`: translates all human-readable display fields while keeping ALL
 *   structural IDs, keys, statusCodes, variationCodes, and Excel column references intact.
 */
export function localizeDatasetForDisplay(dataset: SgeDataset, lang: AppLang): SgeDataset {
  if (lang === 'de') return dataset;

  const t = (s: string | undefined): string => translateContentText(s, lang);

  return {
    ...dataset,
    dashboard: dataset.dashboard.map((row) => ({
      ...row,
      name: t(row.name),
      role: t(row.role),
      maturitySummary: t(row.maturitySummary),
    })),
    dashboardTotal: dataset.dashboardTotal
      ? {
          ...dataset.dashboardTotal,
          name: t(dataset.dashboardTotal.name),
          role: t(dataset.dashboardTotal.role),
          maturitySummary: t(dataset.dashboardTotal.maturitySummary),
        }
      : null,
    versions: dataset.versions.map((v) => ({
      ...v,
      generationName: t(v.generationName),
      milestoneLabel: t(v.milestoneLabel),
      phaseName: t(v.phaseName),
      milestoneBadge: t(v.milestoneBadge),
      systemStateSummary: t(v.systemStateSummary),
    })),
    rseList: dataset.rseList.map((r) => ({
      ...r,
      name: t(r.name),
      origin: t(r.origin),
      currentLifecycle: t(r.currentLifecycle),
      functionSummary: t(r.functionSummary),
    })),
    events: dataset.events.map((ev) => ({
      ...ev,
      shortTitle: ev.shortTitle ? t(ev.shortTitle) : ev.shortTitle,
      stateDescription: t(ev.stateDescription),
      rationale: t(ev.rationale),
      metricLabel: ev.metricLabel ? t(ev.metricLabel) : ev.metricLabel,
      metricUnit: ev.metricUnit ? t(ev.metricUnit) : ev.metricUnit,
      references: ev.references.map((ref) => ({
        ...ref,
        refName: t(ref.refName),
        rationale: t(ref.rationale),
      })),
    })),
    matrix: dataset.matrix.map((m) => ({
      ...m,
      name: t(m.name),
    })),
    kombis: dataset.kombis.map((k) => ({
      ...k,
      partName: t(k.partName),
      rationale: t(k.rationale),
    })),
    microIterations: dataset.microIterations.map((mi) => ({
      ...mi,
      change: t(mi.change),
      result: t(mi.result),
      evaluation: t(mi.evaluation),
    })),
    steps: dataset.steps.map((st) => ({
      ...st,
      title: t(st.title),
      implementation: t(st.implementation),
      stand: t(st.stand),
      metricLabel: st.metricLabel ? t(st.metricLabel) : st.metricLabel,
      metricUnit: st.metricUnit ? t(st.metricUnit) : st.metricUnit,
    })),
    causes: dataset.causes.map((c) => ({
      ...c,
      category: t(c.category),
      title: t(c.title),
      observation: t(c.observation),
      hypothesis: t(c.hypothesis),
      metricLabel: c.metricLabel ? t(c.metricLabel) : c.metricLabel,
      metricUnit: c.metricUnit ? t(c.metricUnit) : c.metricUnit,
    })),
    arrows: dataset.arrows.map((a) => ({
      ...a,
      rationale: t(a.rationale),
    })),
    learnings: dataset.learnings.map((l) => ({
      ...l,
      topic: t(l.topic),
      title: t(l.title),
      principle: t(l.principle),
      projectExample: t(l.projectExample),
      scientificContext: t(l.scientificContext),
    })),
    preDimensioning: dataset.preDimensioning.map((p) => ({
      ...p,
      subDomain: t(p.subDomain),
      parameter: t(p.parameter),
      unit: t(p.unit),
      formulaOrSource: t(p.formulaOrSource),
      evidenceType: t(p.evidenceType),
      methodicalNotes: t(p.methodicalNotes),
    })),
    sgeSummary: dataset.sgeSummary.map((s) => ({
      ...s,
      metricLabel: t(s.metricLabel),
      totalOrSummary: t(s.totalOrSummary),
    })),
  };
}
