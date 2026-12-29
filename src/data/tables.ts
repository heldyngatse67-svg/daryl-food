/** Plan de salle : numéro, position (mètres) et capacité. Modifiable librement. */
export interface TableSpot { id: string; x: number; z: number; seats: number; kind: 'table' | 'booth' }
const t = (id: string, x: number, z: number, seats: number, kind: TableSpot['kind'] = 'table'): TableSpot => ({ id, x, z, seats, kind });
export const tableSpots: TableSpot[] = [
  t('1', -5.6, -0.4, 2), t('2', -5.6, -3.4, 4), t('3', -2.4, 0.9, 4), t('4', -2.2, -2.4, 6), t('5', 2.2, -2.4, 4),
  t('6', 2.4, 0.9, 2), t('7', -2.4, 3.8, 2), t('8', 2.6, 3.9, 4), t('9', -5.4, -6.0, 4), t('10', 5.0, -5.6, 2),
  t('11', 7.55, -3.9, 4, 'booth'), t('12', 7.55, -0.9, 4, 'booth'), t('13', 7.55, 2.1, 4, 'booth'),
];
