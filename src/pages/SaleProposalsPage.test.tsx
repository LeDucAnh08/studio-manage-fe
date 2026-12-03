import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SaleProposalsPage from './SaleProposalsPage';
import { saleProposalService, type SaleProposal } from '../services/saleProposalService';
const auth = vi.hoisted(() => ({
  user: { _id: 'client-1', roles: [6], isActive: true, username: 'client' },
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
const fixture: SaleProposal = {
  _id: '1',
  clientId: 'client-1',
  clientName: 'Khách thử',
  serviceType: 'yearbook',
  version: 2,
  status: 'sent',
  updatedAt: '2099-01-01',
  orderPath: null,
  revisions: [
    {
      version: 2,
      sentAt: '2099-01-01',
      sentBy: 'Sale Lan',
      payload: {
        students: [
          {
            name: 'Nguyễn An',
            phone: '0901234567',
            height: 165,
            weight: 50,
            pantsSize: 'M',
            shirtSize: 'L',
          },
        ],
      },
      summary: {
        name: 'Gói kỉ yếu',
        total: 100000,
        deposit: 30000,
        contactName: 'Khách thử',
        terms: ['Đặt cọc 30% sau khi studio duyệt.'],
      },
    },
  ],
};
function open() {
  return render(
    <MemoryRouter initialEntries={['/account/order-proposals/1']}>
      <Routes>
        <Route path="/account/order-proposals/:id" element={<SaleProposalsPage />} />
        <Route path="/account/bookings/:id" element={<p>Đơn chính thức</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  auth.user = { _id: 'client-1', roles: [6], isActive: true, username: 'client' };
  vi.spyOn(saleProposalService, 'get').mockResolvedValue(structuredClone(fixture));
  vi.spyOn(saleProposalService, 'action').mockResolvedValue({
    ...fixture,
    status: 'confirmed',
    orderPath: '/account/bookings/99',
  });
});
describe('Sale proposals', () => {
  it('shows the immutable summary and only confirms with explicit consent and the displayed revision', async () => {
    open();
    await screen.findAllByText('Nguyễn An');
    expect(screen.queryByRole('button', { name: 'Gửi khách xác nhận' })).not.toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Xác nhận và đặt dịch vụ' });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Tôi đã kiểm tra/ }));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(saleProposalService.action).toHaveBeenCalledWith('1', 'confirm', {
        expectedVersion: 2,
        accepted: true,
        note: '',
      }),
    );
    expect(await screen.findByText('Đơn chính thức')).toBeInTheDocument();
  });
  it('keeps the displayed information and consent when the server rejects a changed revision', async () => {
    vi.mocked(saleProposalService.action).mockRejectedValue({
      response: { data: { message: 'Yêu cầu đã thay đổi. Tải lại phiên bản mới.' } },
    });
    open();
    await screen.findAllByText('Nguyễn An');
    fireEvent.click(screen.getByRole('checkbox', { name: /Tôi đã kiểm tra/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận và đặt dịch vụ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Yêu cầu đã thay đổi');
    expect(screen.getAllByText('Nguyễn An')).toHaveLength(2);
  });
  it('lets Sale send a draft while hiding customer acceptance', async () => {
    auth.user = { _id: 'sale-1', roles: [7], isActive: true, username: 'sale' };
    vi.mocked(saleProposalService.get).mockResolvedValue({
      ...fixture,
      status: 'draft',
      revisions: [],
    });
    open();
    const send = await screen.findByRole('button', { name: 'Gửi khách xác nhận' });
    expect(
      screen.queryByRole('button', { name: 'Xác nhận và đặt dịch vụ' }),
    ).not.toBeInTheDocument();
    fireEvent.click(send);
    await waitFor(() =>
      expect(saleProposalService.action).toHaveBeenCalledWith('1', 'send', {
        expectedVersion: 2,
        accepted: false,
        note: '',
      }),
    );
  });
});
