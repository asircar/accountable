import { stageOf, type Stage } from '../lib/stages';

/** A stage: its coloured dot and its name in Midnight. No tint, so it looks different from a status (concern 11). */
export function StageBadge({ stage, chip = false }: { stage: Stage; chip?: boolean }) {
  const info = stageOf(stage);
  return (
    <span className={chip ? 'stage-chip' : 'stage-badge'}>
      <i className="dot" style={{ background: info.color }} aria-hidden="true" />
      {info.name}
    </span>
  );
}
