import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, PackageCheck, Truck } from 'lucide-react';
import { toast } from 'react-toastify';
import { PrintProtectedImage } from '@/components/PrintProtectedImage';
import { PaymentCountdown } from '@/components/customer/PaymentCountdown';
import { usePaymentClock } from '@/components/customer/usePaymentClock';
import { OrderButton } from '@/components/customer/CustomerOrderControls';
import { printApiError, printService, type PrintOrderDto } from '@/services/printService';
import { paymentService } from '@/services/paymentService';

const money = (value: number) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

export default function PrintOrderDetailPage() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const justCreated = search.get('created') === '1';
  const now = usePaymentClock();

  const [order, setOrder] = useState<PrintOrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const simKey = useRef<{ ref: string; key: string } | null>(null);

  const load = useCallback(async () => {
    const data = await printService.getOrder(id);
    setOrder(data);
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    printService
      .getOrder(id)
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((err) => {
        if (active) setError(printApiError(err, 'Không tải được chi tiết đơn in.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!order || order.status !== 'awaiting_payment') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load().catch(() => {});
    }, 5000);
    return () => window.clearInterval(timer);
  }, [order, load]);

  const handleCancel = async () => {
    if (!order || cancelling) return;
    setCancelling(true);
    try {
      const updated = await printService.cancelOrder(order._id, 'Khách hàng hủy đơn in.');
      setOrder(updated);
      toast.success('Đã hủy đơn in ảnh.');
    } catch (err) {
      toast.error(printApiError(err, 'Không thể hủy đơn.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleSimulate = async () => {
    const ref = order?.activePayment?.reference;
    if (!ref || simulating) return;
    setSimulating(true);
    if (simKey.current?.ref !== ref) simKey.current = { ref, key: crypto.randomUUID() };
    try {
      await paymentService.simulateDeposit(ref, simKey.current.key);
      await load();
      toast.success('Đã ghi nhận thanh toán SePay.');
    } catch (err) {
      toast.error(printApiError(err, 'Chưa thể mô phỏng thanh toán.'));
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="customer-order-surface rounded-xl border p-6">
        <p>Đang tải đơn in ảnh…</p>
      </div>
    );
  }
  if (error || !order) {
    return (
      <div className="customer-order-surface rounded-xl border p-6 space-y-3" role="alert">
        <p>{error || 'Không tìm thấy đơn in.'}</p>
        <Link to="/account/orders?tab=prints" className="app-back-link inline-flex items-center gap-2">
          <ArrowLeft size={16} /> Quay lại danh sách đơn in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/account/orders?tab=prints"
            className="app-back-link inline-flex items-center gap-2 text-sm"
          >
            <ArrowLeft size={16} /> Quay lại đơn in ảnh
          </Link>
          <h1 className="customer-page-title mt-2">
            Đơn in ảnh {order.orderCode}
          </h1>
          <p className="customer-copy">
            Trạng thái: <strong>{order.statusLabel}</strong> · Nguồn:{' '}
            {order.source === 'album' ? `Từ album (${order.packageName || order.albumServiceType})` : 'In độc lập'}
          </p>
        </div>
        {order.canCancel && (
          <button
            type="button"
            disabled={cancelling}
            onClick={() => void handleCancel()}
            className="rounded-lg border border-destructive/40 px-4 py-2 text-sm text-destructive"
          >
            {cancelling ? 'Đang hủy…' : 'Hủy đơn in'}
          </button>
        )}
      </div>

      {justCreated && order.status !== 'awaiting_payment' && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 size={18} />
          Đơn in ảnh {order.orderCode} đã được xác nhận thành công!
        </div>
      )}

      {order.status === 'awaiting_payment' && order.activePayment && (
        <section className="customer-order-surface rounded-xl border p-5 space-y-4">
          <h2 className="text-lg font-semibold">Thanh toán SePay để xác nhận đơn in</h2>
          {order.activePayment.expiresAt && (
            <PaymentCountdown expiresAt={order.activePayment.expiresAt} now={now} />
          )}
          <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
            {order.activePayment.qrUrl &&
              Date.parse(order.activePayment.expiresAt || '') > now && (
                <img
                  src={order.activePayment.qrUrl}
                  alt="Mã QR thanh toán"
                  width={200}
                  height={200}
                  className="rounded-lg bg-white p-2"
                />
              )}
            <dl className="space-y-1.5 text-sm">
              <div>
                <dt className="text-muted-foreground">Số tiền</dt>
                <dd className="text-lg font-bold">{money(order.activePayment.amount)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Ngân hàng / Số tài khoản</dt>
                <dd>
                  {order.activePayment.bankName} · {order.activePayment.accountNumber} (
                  {order.activePayment.accountName})
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Nội dung chuyển khoản</dt>
                <dd className="font-semibold">{order.activePayment.reference}</dd>
              </div>
            </dl>
          </div>
          {order.activePayment.demoSimulation && (
            <OrderButton type="button" disabled={simulating} onClick={() => void handleSimulate()}>
              {simulating ? 'Đang xử lý…' : 'Thanh toán (SePay Sandbox)'}
            </OrderButton>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="customer-order-surface rounded-xl border p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <Truck size={18} /> Thông tin giao nhận & Studio
          </h2>
          {order.shipping && (
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Hình thức</dt>
                <dd>
                  {order.shipping.deliveryMethod === 'pickup'
                    ? 'Nhận tại Studio'
                    : 'Giao hàng tận nơi'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Người nhận</dt>
                <dd>
                  {order.shipping.recipientName} · {order.shipping.phone}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Địa chỉ</dt>
                <dd className="text-right">{order.shipping.address}</dd>
              </div>
              {order.shipping.carrier && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Đơn vị vận chuyển</dt>
                  <dd>{order.shipping.carrier}</dd>
                </div>
              )}
              {order.shipping.trackingCode && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Mã vận đơn</dt>
                  <dd className="font-semibold">{order.shipping.trackingCode}</dd>
                </div>
              )}
              {order.shipping.estimatedDeliveryAt && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Ngày dự kiến giao</dt>
                  <dd>{new Date(order.shipping.estimatedDeliveryAt).toLocaleDateString('vi-VN')}</dd>
                </div>
              )}
              {order.studioNote && (
                <div className="pt-2 border-t">
                  <dt className="text-muted-foreground">Ghi chú của Studio</dt>
                  <dd>{order.studioNote}</dd>
                </div>
              )}
            </dl>
          )}
        </section>

        <section className="customer-order-surface rounded-xl border p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <PackageCheck size={18} /> Chi tiết thanh toán
          </h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt>Tiền in ảnh</dt>
              <dd>{money(order.pricing.printSubtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Tiền viền / khung</dt>
              <dd>{money(order.pricing.frameSubtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Tiền kính ép</dt>
              <dd>{money(order.pricing.glassSubtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Phí vận chuyển</dt>
              <dd>{money(order.pricing.shippingFee)}</dd>
            </div>
            {order.pricing.giftDiscount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <dt>Ảnh tặng từ gói ({order.pricing.freeImagesUsed} bản)</dt>
                <dd>-{money(order.pricing.giftDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 font-bold">
              <dt>Tổng thanh toán</dt>
              <dd>{money(order.pricing.totalToPay)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="customer-order-surface rounded-xl border p-5 space-y-3">
        <h2 className="font-semibold">Danh sách ảnh in ({order.items.length} mục)</h2>
        <div className="space-y-3">
          {order.items.map((item) => (
            <div
              key={item._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
            >
              <div className="flex items-center gap-3">
                <PrintProtectedImage
                  src={item.thumbnailUrl}
                  alt={item.fileName}
                  className="h-16 w-16 rounded object-cover"
                />
                <div>
                  <p className="font-medium">{item.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.materialName} · {item.sizeName} · {item.frameName} · {item.glassName} · SL:{' '}
                    {item.quantity}
                    {item.freeUnits > 0 ? ` (Miễn phí ${item.freeUnits})` : ''}
                  </p>
                </div>
              </div>
              <p className="font-semibold">{money(item.lineTotal)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="customer-order-surface rounded-xl border p-5 space-y-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Clock size={18} /> Timeline xử lý đơn
        </h2>
        <ol className="space-y-3 text-sm">
          {order.statusHistory.map((step) => (
            <li key={step._id} className="border-l-2 border-primary/40 pl-3">
              <p className="font-medium">
                {step.newStatusLabel}
                {step.trackingCode ? ` · Mã vận đơn: ${step.trackingCode}` : ''}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(step.at).toLocaleString('vi-VN')}
                {step.updatedByName ? ` · ${step.updatedByName}` : ''}
              </p>
              {step.note && <p className="text-xs mt-0.5">{step.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
