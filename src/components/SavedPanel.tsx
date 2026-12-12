import { useState } from 'react';

interface Props<T extends { name: string }> {
  title: string;
  items: T[];
  /** Suggested name for a new save. */
  defaultName: string;
  /** One-line description of an item (e.g. "16/5/30"). */
  describe?: (item: T) => string;
  onSave: (name: string) => void;
  onLoad: (item: T) => void;
  onDelete: (name: string) => void;
}

/** Save the current state under a name; load or delete earlier saves. Stored in this browser. */
export function SavedPanel<T extends { name: string }>({ title, items, defaultName, describe, onSave, onLoad, onDelete }: Props<T>) {
  const [name, setName] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const id = `save-${title.replace(/\W+/g, '-').toLowerCase()}`;
  const show = (msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), 1800);
  };

  const save = () => {
    const n = (name || defaultName).trim();
    if (!n) return;
    const exists = items.some((x) => x.name === n);
    onSave(n);
    setName('');
    show(exists ? `Updated “${n}”` : `Saved “${n}”`);
  };

  return (
    <section className="panel saved">
      <h2>{title}</h2>
      <div className="row">
        <label className="sr-only" htmlFor={id}>Name</label>
        <input
          id={id}
          className="input grow"
          value={name}
          placeholder={defaultName || 'Name'}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <button type="button" className="btn primary-btn" onClick={save}>Save</button>
      </div>
      {flash && <p className="ok-text small" role="status">{flash}</p>}
      {items.length === 0 ? (
        <p className="muted small">Nothing saved yet. Saves are kept in this browser.</p>
      ) : (
        <ul className="saved-list">
          {items.map((it) => (
            <li key={it.name}>
              <div className="saved-name">
                <strong>{it.name}</strong>
                {describe && <span className="muted small">{describe(it)}</span>}
              </div>
              <button type="button" className="btn" onClick={() => { onLoad(it); show(`Loaded “${it.name}”`); }}>Load</button>
              <button type="button" className="link-btn" onClick={() => onDelete(it.name)} aria-label={`Delete ${it.name}`}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
