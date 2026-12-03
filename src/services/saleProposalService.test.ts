import { beforeEach, describe, expect, it } from 'vitest';
import {
  getSalePreparation,
  startSalePreparation,
  stopSalePreparation,
  clearSalePreparationSession,
} from './saleProposalService';
import type { User } from '../types';
const sale: User = { _id: 'sale-1', username: 'sale', roles: [7], isActive: true };
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('user', JSON.stringify(sale));
});
describe('Sale preparation drafts', () => {
  it('keeps unsaved drafts separate for each customer and resumes the right one', () => {
    startSalePreparation(sale, { _id: 'client-1', name: 'An' }, 'yearbook');
    sessionStorage.setItem('yume.booking-draft.v4', JSON.stringify({ className: 'Lớp An' }));
    startSalePreparation(sale, { _id: 'client-2', name: 'Bình' }, 'yearbook');
    expect(sessionStorage.getItem('yume.booking-draft.v4')).toBeNull();
    sessionStorage.setItem('yume.booking-draft.v4', JSON.stringify({ className: 'Lớp Bình' }));
    stopSalePreparation();
    startSalePreparation(sale, { _id: 'client-1', name: 'An' }, 'yearbook');
    expect(JSON.parse(sessionStorage.getItem('yume.booking-draft.v4')!)).toMatchObject({
      className: 'Lớp An',
      ownerId: 'sale-1',
    });
  });
  it('does not inherit another account preparation and clears private context on logout', () => {
    startSalePreparation(sale, { _id: 'client-1' }, 'yearbook');
    expect(getSalePreparation()?.clientId).toBe('client-1');
    stopSalePreparation();
    startSalePreparation(sale, { _id: 'client-1' }, 'yearbook');
    localStorage.setItem('user', JSON.stringify({ ...sale, _id: 'other', roles: [6] }));
    expect(getSalePreparation()).toBeNull();
    clearSalePreparationSession();
    expect(Object.keys(sessionStorage).filter((key) => key.startsWith('yume.sale-'))).toEqual([]);
  });
});
