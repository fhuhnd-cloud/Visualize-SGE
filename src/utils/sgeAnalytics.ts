import {
  CardLifecycleStatus,
  CauseFinding,
  ColorMode,
  CustomPalette,
  DevelopmentStep,
  KombiIntegration,
  MethodikLearning,
  MicroIteration,
  PhaseVersionConfig,
  ProjectEditsOverlay,
  RseMaster,
  RsePhaseEvent,
  RseReferenceLink,
  SgeDataset,
  SgeVariationFilterGroup,
  SgeVariationKind,
  StatusCode,
  StatusColorGroup,
} from '../types/sge';
import {
  CANONICAL_SGE_LANES,
  SYSTEM_DOMAINS,
  VARIATION_MARKER_COLORS,
  derivePlanningCategoryFromStatus,
  deriveVariationTypeFromStatus,
  isPlannedStatusCode,
  resolveLaneSystemDomain,
  statusCodeToColorGroup,
  statusCodeToSgeFilterGroup,
  statusCodeToVariationKind,
} from './sgeVisualConfig';

export type RsePresenceInVersion = 'active' | 'removed_here' | 'removed_earlier' | 'future';

export interface RseStateAtVersion {
  rse: RseMaster;
  presence: RsePresenceInVersion;
  statusCode: StatusCode | '';
  eventAtVersion: RsePhaseEvent | null;
  latestEventUpToVersion: RsePhaseEvent | null;
  kombiIdsAtVersion: string[];
  removedInVersionLabel: string | null;
}

export interface VersionKpiSnapshot {
  version: PhaseVersionConfig;
  activeCount: number;
  removedHereCount: number;
  removedTotalCount: number;
  futureCount: number;
  countsByGroup: Record<StatusColorGroup, number>;
  countsByCode: Record<StatusCode, number>;
  /** Canonical SGE variation counts (Model of SGE): CV, AV, PV, REM */
  countsByVariation: Record<SgeVariationKind, number>;
  /** Strict Model of SGE filter counts (BASE/G₁, CV, AV, PV, REM) */
  countsBySgeFilter: Record<SgeVariationFilterGroup, number>;
  plannedChanges: number;       // EC-AV + EC-PV
  unplannedDeviations: number;  // UD-AV + UD-PV
  unplannedRatio: number;       // UD / (EC + UD + NEW + REM)
  carryoverRatio: number;       // CV / activeCount
}

/** Group of Engineering Generations E_{n,j} belonging to one System Generation G_n (strictly G_1 & G_2) */
export interface GenerationGroup {
  generationId: string;         // G_1, G_2
  generationName: string;
  milestoneLabel: string;
  versions: PhaseVersionConfig[];
}

export function groupVersionsByGeneration(versions: PhaseVersionConfig[]): GenerationGroup[] {
  const groups: GenerationGroup[] = [];
  const byId = new Map<string, GenerationGroup>();

  for (const ver of versions) {
    let grp = byId.get(ver.generationId);
    if (!grp) {
      grp = {
        generationId: ver.generationId,
        generationName: ver.generationName,
        milestoneLabel: ver.milestoneLabel,
        versions: [],
      };
      byId.set(ver.generationId, grp);
      groups.push(grp);
    }
    grp.versions.push(ver);
    if (ver.milestoneLabel && /^ME\s*G/i.test(ver.milestoneLabel)) {
      grp.milestoneLabel = ver.milestoneLabel;
    }
  }
  return groups;
}

/** Summarizes reference counts (CV, AV, PV, REM) for the detached reference bar under a card */
export function countReferencesByVariation(references: RseReferenceLink[]): {
  CV: number;
  AV: number;
  PV: number;
  REM: number;
  total: number;
} {
  let CV = 0;
  let AV = 0;
  let PV = 0;
  let REM = 0;
  for (const r of references) {
    if (r.variationType === 'CV') CV++;
    else if (r.variationType === 'AV') AV++;
    else if (r.variationType === 'REM') REM++;
    else PV++;
  }
  return { CV, AV, PV, REM, total: references.length };
}

export function applyEditsToDataset(
  dataset: SgeDataset,
  edits: ProjectEditsOverlay
): SgeDataset {
  const hasEventEdits = Object.keys(edits.events).length > 0;
  const hasMicroEdits = Object.keys(edits.microIterations).length > 0;
  const hasKombiEdits = Object.keys(edits.kombis).length > 0;
  if (!hasEventEdits && !hasMicroEdits && !hasKombiEdits) return dataset;

  const events = dataset.events.map((ev) => {
    const patch = edits.events[ev.eventId];
    if (!patch) return ev;
    const statusCode = patch.statusCode ?? ev.statusCode;
    return {
      ...ev,
      statusCode,
      sgeVariation: statusCodeToVariationKind(statusCode),
      isPlanned: isPlannedStatusCode(statusCode),
      planningCategoryFig2: derivePlanningCategoryFromStatus(statusCode),
      variationType: deriveVariationTypeFromStatus(statusCode, 'en'),
      shortTitle: patch.shortTitle ?? ev.shortTitle,
      stateDescription: patch.stateDescription ?? ev.stateDescription,
      rationale: patch.rationale ?? ev.rationale,
      mediaRef: patch.mediaRef ?? ev.mediaRef,
    };
  });

  const microIterations = dataset.microIterations.map((m) => {
    const patch = edits.microIterations[m.id];
    if (!patch) return m;
    const change = patch.change ?? m.change;
    const evaluation = patch.evaluation ?? m.evaluation;
    const isPlaceholder =
      (m.detailBox.toUpperCase().startsWith('BOX PH_') &&
        change.trim().startsWith('[Platzhalter')) ||
      evaluation.toLowerCase().includes('platzhalter');
    return {
      ...m,
      change,
      result: patch.result ?? m.result,
      evaluation,
      mediaRef: patch.mediaRef ?? m.mediaRef,
      isPlaceholder,
    };
  });

  const kombis = dataset.kombis.map((k) => {
    const patch = edits.kombis[k.kombiId];
    if (!patch) return k;
    return {
      ...k,
      partName: patch.partName ?? k.partName,
      rationale: patch.rationale ?? k.rationale,
      mediaRef: patch.mediaRef ?? k.mediaRef,
    };
  });

  return { ...dataset, events, microIterations, kombis };
}

export function computeRseStatesAtVersion(
  dataset: SgeDataset,
  version: PhaseVersionConfig
): Map<string, RseStateAtVersion> {
  const matrixByRse = new Map(dataset.matrix.map((m) => [m.rseId, m]));
  const eventsByRse = new Map<string, RsePhaseEvent[]>();
  for (const ev of dataset.events) {
    const list = eventsByRse.get(ev.rseId) ?? [];
    list.push(ev);
    eventsByRse.set(ev.rseId, list);
  }
  for (const list of eventsByRse.values()) {
    list.sort((a, b) => a.versionNr - b.versionNr || a.rowIndex - b.rowIndex);
  }

  const versionBySort = new Map(dataset.versions.map((v) => [v.sortOrder, v]));
  const map = new Map<string, RseStateAtVersion>();

  for (const rse of dataset.rseList) {
    const matRow = matrixByRse.get(rse.rseId);
    const rseEvents = eventsByRse.get(rse.rseId) ?? [];
    const eventAtVersion = rseEvents.find((e) => e.versionNr === version.sortOrder) ?? null;

    let latestEventUpToVersion: RsePhaseEvent | null = null;
    for (const ev of rseEvents) {
      if (ev.versionNr <= version.sortOrder) latestEventUpToVersion = ev;
    }

    let statusCode: StatusCode | '' = matRow?.statusByVersionKey[version.versionKey] ?? '';
    if (!statusCode && eventAtVersion) statusCode = eventAtVersion.statusCode;

    let presence: RsePresenceInVersion = 'future';
    let removedInVersionLabel: string | null = null;

    if (statusCode === 'REM') {
      presence = 'removed_here';
      removedInVersionLabel = version.versionKey;
    } else if (statusCode) {
      presence = 'active';
    } else if (latestEventUpToVersion && latestEventUpToVersion.statusCode === 'REM') {
      presence = 'removed_earlier';
      const remVer = versionBySort.get(latestEventUpToVersion.versionNr);
      removedInVersionLabel = remVer ? remVer.versionKey : latestEventUpToVersion.version;
    } else if (latestEventUpToVersion) {
      // RSE already existed in an earlier version and was not removed -> unchanged carryover (CV)
      presence = 'active';
      statusCode = 'CV';
    } else {
      presence = 'future';
    }

    let kombiIdsAtVersion: string[] = [];
    if (presence === 'active') {
      if (eventAtVersion && eventAtVersion.kombiPartIds.length > 0) {
        kombiIdsAtVersion = eventAtVersion.kombiPartIds;
      } else if (latestEventUpToVersion && latestEventUpToVersion.kombiPartIds.length > 0) {
        kombiIdsAtVersion = latestEventUpToVersion.kombiPartIds;
      } else if (rse.currentKombiIds.length > 0) {
        const alreadyIntegrated = rseEvents.some(
          (ev) =>
            ev.versionNr <= version.sortOrder &&
            ev.kombiPartIds.some((kId) => rse.currentKombiIds.includes(kId))
        );
        if (alreadyIntegrated) kombiIdsAtVersion = rse.currentKombiIds;
      }
    } else if (presence === 'removed_here' && eventAtVersion) {
      kombiIdsAtVersion = eventAtVersion.kombiPartIds;
    }

    map.set(rse.rseId, {
      rse,
      presence,
      statusCode,
      eventAtVersion,
      latestEventUpToVersion,
      kombiIdsAtVersion,
      removedInVersionLabel,
    });
  }

  return map;
}

export function computeVersionKpis(
  dataset: SgeDataset,
  version: PhaseVersionConfig,
  states?: Map<string, RseStateAtVersion>
): VersionKpiSnapshot {
  const resolvedStates = states ?? computeRseStatesAtVersion(dataset, version);
  const countsByCode: Record<StatusCode, number> = {
    BASE: 0,
    CV: 0,
    NEW: 0,
    'EC-AV': 0,
    'EC-PV': 0,
    'UD-AV': 0,
    'UD-PV': 0,
    REM: 0,
  };
  const countsByGroup: Record<StatusColorGroup, number> = {
    BASE: 0,
    CV: 0,
    NEW: 0,
    EC: 0,
    UD: 0,
    REM: 0,
    KOMBI: 0,
  };
  const countsByVariation: Record<SgeVariationKind, number> = {
    CV: 0,
    AV: 0,
    PV: 0,
    REM: 0,
  };
  const countsBySgeFilter: Record<SgeVariationFilterGroup, number> = {
    BASE: 0,
    CV: 0,
    AV: 0,
    PV: 0,
    REM: 0,
  };

  let activeCount = 0;
  let removedHereCount = 0;
  let removedTotalCount = 0;
  let futureCount = 0;

  for (const st of resolvedStates.values()) {
    if (st.presence === 'active') {
      activeCount++;
      if (st.kombiIdsAtVersion.length > 0) countsByGroup.KOMBI++;
      if (st.statusCode) {
        countsByCode[st.statusCode]++;
        countsByGroup[statusCodeToColorGroup(st.statusCode)]++;
        countsByVariation[statusCodeToVariationKind(st.statusCode)]++;
        countsBySgeFilter[statusCodeToSgeFilterGroup(st.statusCode)]++;
      }
    } else if (st.presence === 'removed_here') {
      removedHereCount++;
      removedTotalCount++;
      countsByCode.REM++;
      countsByGroup.REM++;
      countsByVariation.REM++;
      countsBySgeFilter.REM++;
    } else if (st.presence === 'removed_earlier') {
      removedTotalCount++;
    } else {
      futureCount++;
    }
  }

  const plannedChanges = countsByCode['EC-AV'] + countsByCode['EC-PV'];
  const unplannedDeviations = countsByCode['UD-AV'] + countsByCode['UD-PV'];
  const totalChanges = plannedChanges + unplannedDeviations + countsByCode.NEW + countsByCode.REM;

  return {
    version,
    activeCount,
    removedHereCount,
    removedTotalCount,
    futureCount,
    countsByGroup,
    countsByCode,
    countsByVariation,
    countsBySgeFilter,
    plannedChanges,
    unplannedDeviations,
    unplannedRatio: totalChanges > 0 ? unplannedDeviations / totalChanges : 0,
    carryoverRatio: activeCount > 0 ? countsByCode.CV / activeCount : 0,
  };
}

export function getLearningsForEvent(
  event: RsePhaseEvent,
  dataset: SgeDataset
): MethodikLearning[] {
  const stepSet = new Set(event.stepIds);
  const causeSet = new Set(event.causeIds);
  const learningIds = new Set<string>();

  for (const step of dataset.steps) {
    if (stepSet.has(step.id)) step.learnings.forEach((id) => learningIds.add(id));
  }
  for (const cause of dataset.causes) {
    if (causeSet.has(cause.id)) cause.learnings.forEach((id) => learningIds.add(id));
  }
  for (const l of dataset.learnings) {
    if (
      l.linkedStepIds.some((sId) => stepSet.has(sId)) ||
      l.linkedCauseIds.some((cId) => causeSet.has(cId))
    ) {
      learningIds.add(l.id);
    }
  }
  return dataset.learnings.filter((l) => learningIds.has(l.id));
}

export function getCausesForEvent(event: RsePhaseEvent, dataset: SgeDataset): CauseFinding[] {
  const causeMap = new Map(dataset.causes.map((c) => [c.id, c]));
  const result: CauseFinding[] = [];
  const seen = new Set<string>();

  for (const id of event.causeIds) {
    const c = causeMap.get(id);
    if (c && !seen.has(c.id)) {
      seen.add(c.id);
      result.push(c);
    }
  }

  // Also include causes linked via stepIds (affectedStepId or triggeredStepId)
  if (event.stepIds.length > 0) {
    const stepSet = new Set(event.stepIds);
    for (const c of dataset.causes) {
      if (seen.has(c.id)) continue;
      if (
        (c.affectedStepId && stepSet.has(c.affectedStepId)) ||
        (c.triggeredStepId && stepSet.has(c.triggeredStepId))
      ) {
        seen.add(c.id);
        result.push(c);
      }
    }
  }

  return result;
}

export function getStepsForEvent(event: RsePhaseEvent, dataset: SgeDataset): DevelopmentStep[] {
  if (event.stepIds.length > 0) {
    const stepMap = new Map(dataset.steps.map((s) => [s.id, s]));
    const matched = event.stepIds
      .map((id) => stepMap.get(id))
      .filter((s): s is DevelopmentStep => Boolean(s));
    if (matched.length > 0) return matched;
  }
  return dataset.steps.filter(
    (s) => s.rseIds.includes(event.rseId) && s.versionNr === event.versionNr
  );
}

/** Determines whether an event represents the current/final end state of its RSE */
export function isEventFinalState(
  ev: RsePhaseEvent,
  allEventsForRse: RsePhaseEvent[],
  primaryStep?: DevelopmentStep
): boolean {
  const hasLaterChange = allEventsForRse.some(
    (other) => other.versionNr > ev.versionNr && other.statusCode !== 'CV'
  );
  if (hasLaterChange) return false;
  const standLower = (primaryStep?.stand || '').toLowerCase();
  if (
    standLower.includes('überarbeitet') ||
    standLower.includes('abgelöst') ||
    standLower.includes('ersetzt')
  ) {
    return false;
  }
  return true;
}

/** Summarizes ISEM register-tab counts (CV, EC, UD, NEW, REM) for a development step card */
export function countEventIsemCategories(
  ev: RsePhaseEvent
): { CV: number; EC: number; UD: number; NEW: number; REM: number } {
  const counts = { CV: 0, EC: 0, UD: 0, NEW: 0, REM: 0 };
  for (const r of ev.references) {
    if (r.variationType === 'CV') {
      counts.CV++;
    } else if (r.variationType === 'REM') {
      counts.REM++;
    } else if (
      ev.statusCode === 'NEW' ||
      r.originGeneration.toLowerCase().includes('neu') ||
      r.originGeneration.toLowerCase().includes('extern')
    ) {
      counts.NEW++;
    } else if (!ev.isPlanned || ev.statusCode === 'UD-AV' || ev.statusCode === 'UD-PV') {
      counts.UD++;
    } else {
      counts.EC++;
    }
  }
  // Ensure the event's own ISEM category is always reflected
  const selfGroup = statusCodeToColorGroup(ev.statusCode);
  if (selfGroup === 'CV' && counts.CV === 0) counts.CV = 1;
  else if (selfGroup === 'EC' && counts.EC === 0) counts.EC = 1;
  else if (selfGroup === 'UD' && counts.UD === 0) counts.UD = 1;
  else if (selfGroup === 'NEW' && counts.NEW === 0) counts.NEW = 1;
  else if (selfGroup === 'REM' && counts.REM === 0) counts.REM = 1;
  else if (selfGroup === 'BASE' && counts.CV === 0) counts.CV = 1;
  return counts;
}

/** Determines card lifecycle badge (FINAL / ÜBERARBEITET / ENTFALL / REFERENZ) */
export function deriveEventLifecycleStatus(
  ev: RsePhaseEvent,
  allEventsForRse: RsePhaseEvent[],
  primaryStep?: DevelopmentStep
): CardLifecycleStatus {
  if (ev.statusCode === 'REM') return 'ENTFALL';
  const standLower = (primaryStep?.stand || '').toLowerCase();
  if (standLower.includes('entfall') || standLower.includes('entfernt')) return 'ENTFALL';
  if (standLower.includes('überarbeitet') || standLower.includes('abgelöst') || standLower.includes('ersetzt')) {
    return 'UEBERARBEITET';
  }
  if (standLower.includes('final') || standLower.includes('aktuell')) {
    return 'FINAL';
  }
  const hasLaterChange = allEventsForRse.some(
    (other) => other.versionNr > ev.versionNr && other.statusCode !== 'CV'
  );
  if (ev.statusCode === 'BASE') {
    return hasLaterChange ? 'UEBERARBEITET' : 'REFERENZ';
  }
  return hasLaterChange ? 'UEBERARBEITET' : 'FINAL';
}

export interface PerspectiveShareSegment {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
  bg: string;
  border: string;
  text: string;
  dashed?: boolean;
}

/**
 * Rounds segment counts into integer percentages that ALWAYS sum to 100%
 * using the Largest Remainder (Hamilton) method whenever total > 0.
 */
function roundPercentagesTo100(counts: number[], total: number): number[] {
  if (total <= 0) return counts.map(() => 0);
  const raw = counts.map((c) => (c / total) * 100);
  const floors = raw.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, idx) => ({ idx, frac: v - floors[idx], count: counts[idx] }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.frac - a.frac || b.count - a.count || a.idx - b.idx);
  const out = [...floors];
  for (let i = 0; i < remainder && i < order.length; i++) {
    out[order[i].idx] += 1;
  }
  return out;
}

/**
 * Computes percentage breakdown strictly for the active classification:
 * - ISEM ('planning'): BASE, CV, EC, UD, NEW, REM
 * - Model of SGE ('variation'): G₁ (BASE), CV, AV, PV, REM
 * Integer percentages are Hamilton-rounded so non-zero segments always sum to exactly 100%.
 */
export function computePerspectiveShares(
  statuses: (StatusCode | '')[],
  colorMode: ColorMode,
  palette: CustomPalette
): { segments: PerspectiveShareSegment[]; total: number } {
  const valid = statuses.filter((s): s is StatusCode => Boolean(s));
  const total = valid.length;

  if (colorMode === 'planning') {
    const order: { key: Exclude<StatusColorGroup, 'KOMBI'>; label: string }[] = [
      { key: 'BASE', label: 'BASE' },
      { key: 'CV', label: 'CV' },
      { key: 'EC', label: 'EC' },
      { key: 'UD', label: 'UD' },
      { key: 'NEW', label: 'NEW' },
      { key: 'REM', label: 'REM' },
    ];
    const counts: Record<Exclude<StatusColorGroup, 'KOMBI'>, number> = {
      BASE: 0,
      CV: 0,
      EC: 0,
      UD: 0,
      NEW: 0,
      REM: 0,
    };
    for (const s of valid) {
      const grp = statusCodeToColorGroup(s);
      if (grp !== 'KOMBI') counts[grp]++;
    }
    const orderedCounts = order.map(({ key }) => counts[key]);
    const pcts = roundPercentagesTo100(orderedCounts, total);
    const segments: PerspectiveShareSegment[] = order.map(({ key, label }, idx) => {
      const sw = palette[key];
      const count = orderedCounts[idx];
      return {
        key,
        label,
        count,
        pct: pcts[idx],
        color: sw.bg,
        bg: sw.bg,
        border: sw.border,
        text: sw.text,
        dashed: sw.dashed,
      };
    });
    return { segments, total };
  }

  // SGE ('variation'): G₁ Referenz (BASE) in G_1 + CV, AV, PV (NO REM in SGE bar charts)
  const order: { key: 'BASE' | 'CV' | 'AV' | 'PV'; label: string }[] = [
    { key: 'BASE', label: 'G₁ Referenz' },
    { key: 'CV', label: 'CV' },
    { key: 'AV', label: 'AV' },
    { key: 'PV', label: 'PV' },
  ];
  const counts: Record<'BASE' | 'CV' | 'AV' | 'PV', number> = {
    BASE: 0,
    CV: 0,
    AV: 0,
    PV: 0,
  };
  let sgeTotal = 0;
  for (const s of valid) {
    if (s === 'REM') continue;
    const grp = statusCodeToSgeFilterGroup(s);
    if (grp === 'BASE') {
      counts.BASE++;
      sgeTotal++;
    } else if (grp === 'CV') {
      counts.CV++;
      sgeTotal++;
    } else if (grp === 'AV') {
      counts.AV++;
      sgeTotal++;
    } else if (grp === 'PV') {
      counts.PV++;
      sgeTotal++;
    }
  }
  const orderedCounts = order.map(({ key }) => counts[key]);
  const pcts = roundPercentagesTo100(orderedCounts, sgeTotal);
  const segments: PerspectiveShareSegment[] = order.map(({ key, label }, idx) => {
    const vc = VARIATION_MARKER_COLORS[key];
    const count = orderedCounts[idx];
    return {
      key,
      label,
      count,
      pct: pcts[idx],
      color: vc.bg,
      bg: vc.bg,
      border: vc.border,
      text: vc.text,
      dashed: false,
    };
  });
  return { segments, total: sgeTotal };
}

/**
 * Computes SGE bar shares for G₁ Referenz (BASE) and CV, AV, PV (NO REM) from direct counts.
 */
export function buildSgeSharesFromCounts(counts: {
  BASE?: number;
  CV: number;
  AV: number;
  PV: number;
}): { segments: PerspectiveShareSegment[]; total: number } {
  const baseCount = counts.BASE ?? 0;
  const order: { key: 'BASE' | 'CV' | 'AV' | 'PV'; label: string }[] = [
    { key: 'BASE', label: 'G₁ Referenz' },
    { key: 'CV', label: 'CV' },
    { key: 'AV', label: 'AV' },
    { key: 'PV', label: 'PV' },
  ];
  const orderedCounts = [baseCount, counts.CV, counts.AV, counts.PV];
  const total = baseCount + counts.CV + counts.AV + counts.PV;
  const pcts = roundPercentagesTo100(orderedCounts, total);
  const segments: PerspectiveShareSegment[] = order.map(({ key, label }, idx) => {
    const vc = VARIATION_MARKER_COLORS[key];
    return {
      key,
      label,
      count: orderedCounts[idx],
      pct: pcts[idx],
      color: vc.bg,
      bg: vc.bg,
      border: vc.border,
      text: vc.text,
      dashed: false,
    };
  });
  return { segments, total };
}

/**
 * Single shared source of truth for BOTH column-header percentage bars (all RSEs)
 * and per-lane summary percentage bars (filtered to one lane's RSE IDs) as well as Matrix Evaluation.
 *
 * - In ISEM ('planning'): BASE (only in G_1), CV, EC, UD, NEW, REM across active + removed_here RSEs.
 * - In SGE ('variation'): 100% G₁ Referenz (BASE) in G_1 (first column); STRICTLY CV, AV, PV (NO REM!)
 *   in all subsequent columns, aggregating ALL variation contributions from each RSE's events & references.
 */
export function computeColumnPerspectiveShares(
  rseStates: Map<string, RseStateAtVersion> | undefined,
  colorMode: ColorMode,
  palette: CustomPalette,
  filterRseIds?: Set<string>,
  isFirstColumn = true
): { segments: PerspectiveShareSegment[]; total: number; activeCount: number; removedHereCount: number } {
  if (!rseStates) {
    return { ...computePerspectiveShares([], colorMode, palette), activeCount: 0, removedHereCount: 0 };
  }

  let activeCount = 0;
  let removedHereCount = 0;

  if (colorMode === 'planning') {
    const statuses: StatusCode[] = [];
    for (const [rseId, st] of rseStates.entries()) {
      if (filterRseIds && !filterRseIds.has(rseId)) continue;
      if (st.presence === 'active' && st.statusCode) {
        // Special rule: BASE may ONLY appear in column 1 (G_1), never in subsequent columns
        const effectiveStatus: StatusCode =
          !isFirstColumn && st.statusCode === 'BASE' ? 'CV' : st.statusCode;
        statuses.push(effectiveStatus);
        activeCount++;
      } else if (st.presence === 'removed_here') {
        statuses.push('REM');
        removedHereCount++;
      }
    }
    const shares = computePerspectiveShares(statuses, colorMode, palette);
    return { ...shares, activeCount, removedHereCount };
  }

  // SGE ('variation'): Column 1 (G_1) is 100% G₁ Referenz (BASE) in neutral gray;
  // subsequent columns aggregate ALL CV, AV, PV shares (NO REM, NO BASE!)
  const sgeCounts = { BASE: 0, CV: 0, AV: 0, PV: 0 };
  for (const [rseId, st] of rseStates.entries()) {
    if (filterRseIds && !filterRseIds.has(rseId)) continue;
    if (st.presence === 'removed_here') {
      removedHereCount++;
      continue;
    }
    if (st.presence !== 'active' || !st.statusCode) continue;
    activeCount++;

    if (isFirstColumn) {
      sgeCounts.BASE++;
      continue;
    }

    const ev = st.eventAtVersion;
    if (ev && ev.statusCode !== 'REM' && ev.references.length > 0) {
      const rc = countReferencesByVariation(ev.references);
      const refSum = rc.CV + rc.AV + rc.PV;
      if (refSum > 0) {
        sgeCounts.CV += rc.CV;
        sgeCounts.AV += rc.AV;
        sgeCounts.PV += rc.PV;
        continue;
      }
    }
    // Fallback to status code (e.g. pure CV carryover without explicit event, or event without refs)
    const grp = statusCodeToSgeFilterGroup(st.statusCode);
    if (grp === 'BASE' || grp === 'CV') sgeCounts.CV++;
    else if (grp === 'AV') sgeCounts.AV++;
    else if (grp === 'PV') sgeCounts.PV++;
  }

  const shares = buildSgeSharesFromCounts(sgeCounts);
  return { ...shares, activeCount, removedHereCount };
}

/** Computes left RSE-register-tab summary counts: total involved RSE, added (+), removed (×) */
export function getRseTabCountsForEvent(
  ev: RsePhaseEvent,
  dataset: SgeDataset
): { totalRse: number; addedCount: number; removedCount: number } {
  const rseIds = new Set<string>([ev.rseId]);
  for (const ref of ev.references) {
    if (ref.refRseId && ref.refRseId !== 'EXTERN') rseIds.add(ref.refRseId);
  }
  for (const kId of ev.kombiPartIds) {
    const k = dataset.kombis.find((x) => x.kombiId === kId);
    if (k) k.involvedRseIds.forEach((id) => rseIds.add(id));
  }
  for (const sId of ev.stepIds) {
    const s = dataset.steps.find((x) => x.id === sId);
    if (s) s.rseIds.forEach((id) => rseIds.add(id));
  }

  let addedCount = ev.statusCode === 'NEW' ? 1 : 0;
  let removedCount = ev.statusCode === 'REM' ? 1 : 0;
  for (const ref of ev.references) {
    if (ref.originGeneration.toLowerCase().includes('neu') || ref.originGeneration.toLowerCase().includes('extern')) {
      if (ev.statusCode !== 'NEW') addedCount++;
    }
    if (ref.variationType === 'REM' && ev.statusCode !== 'REM') {
      removedCount++;
    }
  }

  return {
    totalRse: Math.max(1, rseIds.size),
    addedCount,
    removedCount,
  };
}

export interface ExtractedMetricTile {
  value: string;
  caption: string;
}

/**
 * Extracts up to 2 crisp quantitative metric callout tiles from observation/hypothesis text
 * (e.g. "35 %", "ab 6°", "μ < 0,18", "120 mm") for the Stage 3 Detail Panel.
 */
export function extractMetricTilesFromText(text: string): ExtractedMetricTile[] {
  if (!text) return [];
  const tiles: ExtractedMetricTile[] = [];
  const regex =
    /(?:(?:ab|ca\.?|~|≥|≤|<|>|μ\s*[<≤>≥≈]?|±)\s*)?\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:%|°C|°|mm|cm\/s|cm|m\/s|m\b|kg|g\b|Nm|N\b|V\b|A\b|W\b|Hz|ms|s\b|min|bar|rpm|Enten\/min|Stück|Enten|RSE)/gi;

  let match: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((match = regex.exec(text)) !== null && tiles.length < 2) {
    const val = match[0].trim();
    if (seen.has(val)) continue;
    seen.add(val);
    const start = Math.max(0, match.index - 18);
    const end = Math.min(text.length, match.index + val.length + 52);
    let snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
    if (start > 0) snippet = `…${snippet}`;
    if (end < text.length) snippet = `${snippet}…`;
    tiles.push({ value: val, caption: snippet });
  }
  return tiles;
}

export function getKombisForRse(rseId: string, dataset: SgeDataset): KombiIntegration[] {
  return dataset.kombis.filter((k) => k.involvedRseIds.includes(rseId));
}

export function getMicroIterationsForRse(rseId: string, dataset: SgeDataset): MicroIteration[] {
  return dataset.microIterations
    .filter((m) => m.rseId === rseId)
    .sort((a, b) => (a.versionNr ?? 99) - (b.versionNr ?? 99) || a.rowIndex - b.rowIndex);
}

/**
 * Collects all `${rseId}::${versionKey}` endpoints participating in causal arrows
 * ('problemFor' / 'enables' — i.e. NOT exclusively flow arrows).
 * Used to ensure CV tiles involved in causal Wirkbeziehungen are NEVER hidden.
 */
export function getCausalNodeKeys(dataset: SgeDataset): Set<string> {
  const keys = new Set<string>();
  const stepById = new Map(dataset.steps.map((s) => [s.id, s]));
  const verKeyByNr = new Map(dataset.versions.map((v) => [v.sortOrder, v.versionKey]));

  const resolveVerKey = (raw?: string): string => {
    if (!raw) return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const direct = dataset.versions.find(
      (v) => v.versionKey === trimmed || v.engineeringGenId === trimmed || v.phaseName === trimmed
    );
    if (direct) return direct.versionKey;
    const norm = trimmed.replace(/[{}]/g, '').toLowerCase();
    const byNorm = dataset.versions.find(
      (v) =>
        v.versionKey.replace(/[{}]/g, '').toLowerCase() === norm ||
        v.engineeringGenId.replace(/[{}]/g, '').toLowerCase() === norm
    );
    return byNorm?.versionKey ?? '';
  };

  for (const arrow of dataset.arrows) {
    if (arrow.category !== 'problemFor' && arrow.category !== 'enables') continue;
    const sFrom = arrow.from ? stepById.get(arrow.from) : undefined;
    const sTo = arrow.to ? stepById.get(arrow.to) : undefined;

    const fromRseId = arrow.fromRseId?.trim() || sFrom?.rseIds[0] || '';
    const toRseId = arrow.toRseId?.trim() || sTo?.rseIds[0] || '';
    const fromVerKey =
      resolveVerKey(arrow.fromVersionKey) ||
      (sFrom?.versionNr ? verKeyByNr.get(sFrom.versionNr) ?? '' : '');
    const toVerKey =
      resolveVerKey(arrow.toVersionKey) ||
      (sTo?.versionNr ? verKeyByNr.get(sTo.versionNr) ?? '' : '');

    if (fromRseId && fromVerKey) keys.add(`${fromRseId}::${fromVerKey}`);
    if (toRseId && toVerKey) keys.add(`${toRseId}::${toVerKey}`);
  }

  return keys;
}

/**
 * Returns true if a CV tile has additional engineering information:
 * at least one Micro-Iteration, Finding/Cause, or Learning.
 */
export function hasCvAdditionalInfo(
  dataset: SgeDataset,
  rseId: string,
  versionNr: number,
  ev: RsePhaseEvent | null
): boolean {
  const hasMicro = dataset.microIterations.some(
    (m) => m.rseId === rseId && m.versionNr === versionNr
  );
  if (hasMicro) return true;
  if (!ev) return false;
  if (getCausesForEvent(ev, dataset).length > 0) return true;
  if (getLearningsForEvent(ev, dataset).length > 0) return true;
  return false;
}

/**
 * Determines whether a CV tile must stay visible & receive a Laufnummer:
 * - Always true if it participates in causal Wirkbeziehungen (problemFor / enables)
 * - In detailLevels 1..3: also true if it has Micro-Iterations, Causes/Findings, or Learnings
 * - Pure CV tiles without any of these Besonderheiten return false (no Laufnummer)
 */
export function isSpecialCvTile(
  dataset: SgeDataset,
  rseId: string,
  version: PhaseVersionConfig,
  ev: RsePhaseEvent | null,
  causalNodeKeys: Set<string>,
  detailLevel: number
): boolean {
  if (causalNodeKeys.has(`${rseId}::${version.versionKey}`)) return true;
  if (detailLevel >= 1 && hasCvAdditionalInfo(dataset, rseId, version.sortOrder, ev)) return true;
  return false;
}

/**
 * Assigns a deterministic, view-independent canonical sequential number (1, 2, 3...)
 * to every tile `(rseId, versionKey)` in the Swimlane grid: counts top-to-bottom within
 * Column 1, then continues at the top of Column 2, and so on.
 * Numbers stay reserved across all detail levels (`0`–`3`), Board, Matrix, Detail Drawer,
 * and Focus Stage—even when a CV tile is hidden in View 0.
 * Pure CV tiles without causal arrows or micros/causes/learnings NEVER receive a Laufnummer.
 * Keyed by `${rseId}::${versionKey}`.
 */
export function computeTileSequenceNumbers(
  dataset: SgeDataset
): Map<string, number> {
  const orderedLanes: string[] = [];
  const seenLanes = new Set<string>();
  const dashboardByLane = new Map(dataset.dashboard.map((l) => [l.spurId, l]));

  for (const laneId of CANONICAL_SGE_LANES) {
    if (dataset.rseList.some((r) => r.spur === laneId)) {
      orderedLanes.push(laneId);
      seenLanes.add(laneId);
    }
  }
  for (const rse of dataset.rseList) {
    if (!seenLanes.has(rse.spur)) {
      seenLanes.add(rse.spur);
      orderedLanes.push(rse.spur);
    }
  }

  const rseByLane = new Map<string, RseMaster[]>();
  for (const rse of dataset.rseList) {
    const list = rseByLane.get(rse.spur) ?? [];
    list.push(rse);
    rseByLane.set(rse.spur, list);
  }

  const orderedRses: RseMaster[] = [];
  for (const domain of SYSTEM_DOMAINS) {
    for (const laneId of orderedLanes) {
      const dash = dashboardByLane.get(laneId);
      const rses = rseByLane.get(laneId) ?? [];
      const explicitDomain = dash?.systemDomain || rses[0]?.systemDomain;
      if (resolveLaneSystemDomain(laneId, explicitDomain) === domain.id) {
        orderedRses.push(...rses);
      }
    }
  }

  const eventsByKey = new Map<string, RsePhaseEvent>();
  for (const ev of dataset.events) {
    eventsByKey.set(`${ev.rseId}::${ev.versionNr}`, ev);
  }
  const matrixByRse = new Map(dataset.matrix.map((m) => [m.rseId, m]));
  const causalNodeKeys = getCausalNodeKeys(dataset);

  const map = new Map<string, number>();
  let counter = 1;
  const sortedVersions = [...dataset.versions].sort((a, b) => a.sortOrder - b.sortOrder);

  for (const ver of sortedVersions) {
    for (const rse of orderedRses) {
      const ev = eventsByKey.get(`${rse.rseId}::${ver.sortOrder}`) ?? null;
      if (ev && ev.statusCode !== 'CV') {
        map.set(`${rse.rseId}::${ver.versionKey}`, counter++);
        continue;
      }
      const matStatus = matrixByRse.get(rse.rseId)?.statusByVersionKey[ver.versionKey] ?? '';
      const isCvHere = ev?.statusCode === 'CV' || matStatus === 'CV';
      if (isCvHere && isSpecialCvTile(dataset, rse.rseId, ver, ev, causalNodeKeys, 1)) {
        map.set(`${rse.rseId}::${ver.versionKey}`, counter++);
      }
    }
  }

  return map;
}
