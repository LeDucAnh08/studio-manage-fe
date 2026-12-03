import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSalePreparation, stopSalePreparation } from '../services/saleProposalService';
import { Button } from './ui';
export default function SalePreparationBanner() {
  useLocation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const context = getSalePreparation();
  if (!context || !user?.roles.some((role) => [0, 1, 7].includes(role))) return null;
  return (
    <aside
      className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b bg-background p-4"
      aria-label="Đang soạn yêu cầu đặt hộ"
    >
      <p>
        Đang soạn cho <strong>{context.clientName}</strong>. Thao tác gửi sẽ lưu nháp để khách xác
        nhận, chưa đặt dịch vụ.
      </p>
      <Button
        variant="outline"
        onClick={() => {
          stopSalePreparation();
          navigate('/sales/order-proposals');
        }}
      >
        Thoát soạn yêu cầu
      </Button>
    </aside>
  );
}
