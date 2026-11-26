// The pipeline stages and contact statuses, as the spec names them (DEAL-3, section 2.7).

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Status = 'lead' | 'qualified' | 'customer';

export interface StageInfo {
  key: Stage;
  name: string;
  probability: number;
  color: string;
  tint: string;
  open: boolean;
}

export const STAGES: StageInfo[] = [
  { key: 'new', name: 'New', probability: 5, color: '#06D6A0', tint: '#CDF7EC', open: true },
  { key: 'qualified', name: 'Qualified', probability: 20, color: '#FFC145', tint: '#FFF3DA', open: true },
  { key: 'proposal', name: 'Proposal', probability: 40, color: '#F78C6B', tint: '#FDE8E1', open: true },
  { key: 'negotiation', name: 'Negotiation', probability: 70, color: '#118AB2', tint: '#CFE8F0', open: true },
  { key: 'won', name: 'Won', probability: 100, color: '#073B4C', tint: '#CDD8DB', open: false },
  { key: 'lost', name: 'Lost', probability: 0, color: '#CDD8DB', tint: '#F5F7F8', open: false },
];

export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key);

export function stageOf(key: Stage): StageInfo {
  const found = STAGES.find((s) => s.key === key);
  if (!found) throw new Error(`Unknown stage: ${key}`);
  return found;
}

export function isOpen(stage: Stage): boolean {
  return stageOf(stage).open;
}

/** The usual probability of close for a stage (DEAL-3). */
export function usualProbability(stage: Stage): number {
  return stageOf(stage).probability;
}

/** Won is always 100% and Lost always 0% (concern 10). */
export function probabilityFor(stage: Stage, probability: number): number {
  if (stage === 'won') return 100;
  if (stage === 'lost') return 0;
  return probability;
}

export const STATUSES: { key: Status; name: string }[] = [
  { key: 'lead', name: 'Lead' },
  { key: 'qualified', name: 'Qualified' },
  { key: 'customer', name: 'Customer' },
];

export function statusName(key: Status): string {
  return STATUSES.find((s) => s.key === key)?.name ?? key;
}
