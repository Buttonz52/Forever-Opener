import { EXAMPLE_OPENERS, EXAMPLE_TALENTS, type ExampleOpener } from '../data/exampleOpeners';

/** Ready-made openers to load and study; made for the 16/5/30 Subtlety example build. */
export function ExamplesPanel({ talents, onLoad, onUseTalents }: { talents: Record<string, number>; onLoad: (o: ExampleOpener) => void; onUseTalents: () => void }) {
  const sameBuild = Object.keys(EXAMPLE_TALENTS).length === Object.keys(talents).length && Object.entries(EXAMPLE_TALENTS).every(([k, v]) => talents[k] === v);
  return (
    <section className="panel saved examples">
      <h2>Example openers</h2>
      <p className="muted small">
        Made for the 16/5/30 Subtlety example build (Hemorrhage, Premeditation, Ghostly Strike, Cold Blood, Boot Knife 5/5).{' '}
        {sameBuild ? <span className="ok-text">You're using it.</span> : <button type="button" className="link-btn" onClick={onUseTalents}>Use that talent build</button>}
      </p>
      <ul className="saved-list">
        {EXAMPLE_OPENERS.map((o) => (
          <li key={o.name}>
            <div className="saved-name">
              <strong>{o.name}</strong>
              <span className="muted small">{o.about}</span>
            </div>
            <button type="button" className="btn" onClick={() => onLoad(o)}>Load</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
