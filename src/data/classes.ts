/** Enemy classes for the target frame. Icons live in public/portraits/<id>.jpg. */
export const CLASSES = [
  { id: 'warrior', name: 'Warrior', color: '#c79c6e' },
  { id: 'hunter', name: 'Hunter', color: '#abd473' },
  { id: 'mage', name: 'Mage', color: '#69ccf0' },
  { id: 'rogue', name: 'Rogue', color: '#fff569' },
  { id: 'priest', name: 'Priest', color: '#ffffff' },
  { id: 'warlock', name: 'Warlock', color: '#9482c9' },
  { id: 'paladin', name: 'Paladin', color: '#f58cba' },
  { id: 'druid', name: 'Druid', color: '#ff7d0a' },
  { id: 'shaman', name: 'Shaman', color: '#0070de' },
] as const;
export const CLASS_BY_ID: Record<string, (typeof CLASSES)[number]> = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export const classIcon = (id: string) => `${import.meta.env.BASE_URL}portraits/${id}.jpg`;

