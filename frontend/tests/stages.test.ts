import { describe, expect, it } from 'vitest';
import { OPEN_STAGES, probabilityFor, STAGES, STATUSES, stageOf, usualProbability } from '../src/lib/stages';

describe('stages (DEAL-3)', () => {
  it('has the six stages in order, with their usual probabilities', () => {
    expect(STAGES.map((s) => [s.key, s.name, s.probability])).toEqual([
      ['new', 'New', 5],
      ['qualified', 'Qualified', 20],
      ['proposal', 'Proposal', 40],
      ['negotiation', 'Negotiation', 70],
      ['won', 'Won', 100],
      ['lost', 'Lost', 0],
    ]);
    expect(OPEN_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation']);
  });

  it('uses the agreed stage colours (spec 2.7, concern 2)', () => {
    expect(STAGES.map((s) => s.color)).toEqual(['#06D6A0', '#FFC145', '#F78C6B', '#118AB2', '#073B4C', '#CDD8DB']);
  });

  it('keeps Won at 100% and Lost at 0% (concern 10)', () => {
    expect(probabilityFor('won', 30)).toBe(100);
    expect(probabilityFor('lost', 30)).toBe(0);
    expect(probabilityFor('proposal', 55)).toBe(55);
    expect(usualProbability('negotiation')).toBe(70);
    expect(stageOf('won').open).toBe(false);
  });

  it('names the contact statuses', () => {
    expect(STATUSES.map((s) => s.name)).toEqual(['Lead', 'Qualified', 'Customer']);
  });
});
