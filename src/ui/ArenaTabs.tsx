// v1.57: Field Trials is one page with two tabs: Duels (the rival ladder, QR and online duels) and the Flight Circuit.
// Switching swaps the view in place (nav.replace), so Back always leaves Field Trials in one step.
import { useNav } from './nav';
import { Segmented } from './kit';
import { sfx } from '../app/audio';

export function ArenaTabs({ active }: { active: 'duels' | 'circuit' }) {
  const nav = useNav();
  return (
    <div className="arena-tabs">
      <Segmented label="Field Trials" value={active} options={[{ id: 'duels', label: 'Duels' }, { id: 'circuit', label: 'Flight Circuit' }]}
        onChange={(v) => { if (v === active) return; sfx.tap(); nav.replace(v === 'duels' ? { name: 'trials' } : { name: 'arcade' }); }} />
    </div>
  );
}
