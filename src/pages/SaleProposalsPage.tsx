import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  saleProposalService,
  saleError,
  proposalLabels,
  proposalServiceLabels,
  startSalePreparation,
  type ProposalService,
  type SaleProposal,
} from '../services/saleProposalService';
import { Button, Input } from '../components/ui';
import type { User } from '../types';

const money = (value: unknown) => Number(value || 0).toLocaleString('vi-VN') + ' đ';
const durationLabels: Record<string, string> = {
  full_day: 'Trọn ngày',
  half_day: 'Nửa ngày',
  two_thirds_day: '2/3 ngày',
};
const labels: Record<string, string> = {
  contactName: 'Người liên hệ',
  phone: 'Số điện thoại',
  note: 'Nội dung / ghi chú',
  startAt: 'Bắt đầu',
  endAt: 'Kết thúc',
  name: 'Dịch vụ',
  className: 'Lớp',
  school: 'Trường',
  members: 'Sĩ số',
  people: 'Số người',
  photographer: 'Thợ chụp',
  days: 'Số ngày thuê',
  duration: 'Thời lượng',
  depositPercent: 'Tỷ lệ cọc (%)',
  holdHours: 'Hạn cọc (giờ)',
  retouchQuota: 'Số ảnh chỉnh sửa',
  extraPhotoPrice: 'Giá ảnh bổ sung',
  costumeCount: 'Trang phục đi kèm',
  preparation: 'Chuẩn bị',
  wardrobeGuidance: 'Hướng dẫn trang phục',
};
export default function SaleProposalsPage() {
  const { user } = useAuth();
  const operator = !!user?.roles.some((r) => [0, 1, 7].includes(r));
  const { id } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState<SaleProposal[]>([]),
    [item, setItem] = useState<SaleProposal | null>(null);
  const [page, setPage] = useState(1),
    [total, setTotal] = useState(0);
  const [search, setSearch] = useState(''),
    [customers, setCustomers] = useState<Pick<User, '_id' | 'name' | 'username'>[]>([]);
  const [client, setClient] = useState(''),
    [service, setService] = useState<ProposalService>('yearbook');
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [accepted, setAccepted] = useState(false),
    [note, setNote] = useState('');
  useEffect(() => {
    let active = true;
    setItem(null);
    setAccepted(false);
    setError('');
    const request = id
      ? saleProposalService.get(id).then((value) => {
          if (active) setItem(value);
        })
      : saleProposalService.list(page).then((value) => {
          if (active) {
            setItems(value.data);
            setTotal(value.pagination.total);
          }
        });
    request.catch((e) => {
      if (active) setError(saleError(e));
    });
    return () => {
      active = false;
    };
  }, [id, page]);
  useEffect(() => {
    if (!operator || id) return;
    let active = true;
    const timer = setTimeout(() => {
      saleProposalService
        .customers(search)
        .then((value) => {
          if (active) setCustomers(value);
        })
        .catch((e) => {
          if (active) setError(saleError(e));
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [operator, id, search]);
  const run = async (action: string) => {
    if (!item) return;
    setBusy(true);
    setError('');
    try {
      const result = await saleProposalService.action(item._id, action, {
        expectedVersion: item.version,
        accepted,
        note,
      });
      setItem(result);
      setAccepted(false);
      if (action === 'confirm' && result.orderPath) navigate(result.orderPath);
    } catch (e) {
      setError(saleError(e));
    } finally {
      setBusy(false);
    }
  };
  const revision = item?.revisions.find((r) => r.version === item.version);
  return (
    <section aria-label="Yêu cầu đặt hộ" className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Yêu cầu đặt hộ</h1>
      <p>
        Sale chuẩn bị thông tin; khách xác nhận giá và điều khoản trước khi đặt dịch vụ chính thức.
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!id && (
        <>
          {operator && (
            <section className="space-y-4 rounded-xl border p-4">
              <h2 className="text-lg font-semibold">Soạn yêu cầu mới</h2>
              <label className="block">
                Tìm khách hàng
                <Input
                  value={search}
                  maxLength={100}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tên hoặc tên đăng nhập"
                />
              </label>
              <label className="block">
                Khách hàng
                <select
                  className="min-h-11 w-full rounded-md border bg-background px-3"
                  aria-label="Khách hàng"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                >
                  <option value="">Chọn tài khoản khách đang hoạt động</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} · {c.username}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Dịch vụ
                <select
                  className="min-h-11 w-full rounded-md border bg-background px-3"
                  aria-label="Dịch vụ"
                  value={service}
                  onChange={(e) => setService(e.target.value as ProposalService)}
                >
                  {Object.entries(proposalServiceLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                disabled={!client}
                onClick={() => {
                  const selected = customers.find((c) => c._id === client);
                  if (user && selected) navigate(startSalePreparation(user, selected, service));
                }}
              >
                Soạn yêu cầu
              </Button>
            </section>
          )}
          <div className="space-y-3">
            {items.map((row) => (
              <Link
                className="block rounded-xl border p-4 hover:bg-muted"
                key={row._id}
                to={`${operator ? '/sales/order-proposals' : '/account/order-proposals'}/${row._id}`}
              >
                <strong>
                  {proposalServiceLabels[row.serviceType]} · {row.clientName}
                </strong>
                <p>
                  {proposalLabels[row.status]} · Phiên bản {row.version + 1}
                </p>
              </Link>
            ))}
            {!items.length && <p>Chưa có yêu cầu đặt hộ.</p>}
          </div>
          <div className="flex items-center gap-4">
            <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Trang trước
            </Button>
            <span>Trang {page}</span>
            <Button
              variant="outline"
              disabled={page * 20 >= total}
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </Button>
          </div>
        </>
      )}
      {item && (
        <>
          <Link
            className="app-back-link"
            to={operator ? '/sales/order-proposals' : '/account/order-proposals'}
          >
            ← Danh sách yêu cầu
          </Link>
          <section className="space-y-3 rounded-xl border p-4">
            <h2 className="text-xl font-semibold">
              {proposalServiceLabels[item.serviceType]} · {item.clientName}
            </h2>
            <p>
              {proposalLabels[item.status]} · Phiên bản {item.version + 1}
            </p>
            {revision ? (
              <ProposalReview
                service={item.serviceType}
                payload={revision.payload}
                summary={revision.summary}
              />
            ) : (
              <p>
                Bản nháp chưa gửi. Chọn “Tiếp tục chỉnh sửa” để kiểm tra nội dung trước khi gửi
                khách.
              </p>
            )}
            {operator && item.status !== 'confirmed' && (
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    user &&
                    navigate(
                      startSalePreparation(
                        user,
                        { _id: item.clientId, name: item.clientName },
                        item.serviceType,
                        item,
                      ),
                    )
                  }
                >
                  Tiếp tục chỉnh sửa
                </Button>
                {item.status === 'draft' && (
                  <Button disabled={busy} onClick={() => void run('send')}>
                    Gửi khách xác nhận
                  </Button>
                )}
                {!['withdrawn', 'confirmed'].includes(item.status) && (
                  <Button variant="outline" disabled={busy} onClick={() => void run('withdraw')}>
                    Thu hồi yêu cầu
                  </Button>
                )}
              </div>
            )}
            {!operator && item.status === 'sent' && (
              <div className="space-y-4">
                <p>
                  Yêu cầu này chưa giữ lịch, giữ trang phục hoặc tạo khoản thanh toán. Hệ thống sẽ
                  kiểm tra lại điều kiện khi bạn xác nhận.
                </p>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  Tôi đã kiểm tra thông tin và đồng ý giá, điều khoản đặt dịch vụ hiển thị.
                </label>
                <Button disabled={busy || !accepted} onClick={() => void run('confirm')}>
                  Xác nhận và đặt dịch vụ
                </Button>
                <label className="block">
                  Nội dung cần Sale chỉnh sửa
                  <Input maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                </label>
                <Button
                  variant="outline"
                  disabled={busy || !note.trim()}
                  onClick={() => void run('decline')}
                >
                  Yêu cầu chỉnh sửa
                </Button>
              </div>
            )}
            {item.status === 'confirmed' && item.orderPath && (
              <Link
                to={
                  operator
                    ? item.orderPath
                        .replace('/account/bookings/', '/workflow-bookings/')
                        .replace('/account/concept-orders/', '/concept-orders/')
                        .replace('/account/rentals/', '/rental-orders/')
                        .split('?')[0]
                    : item.orderPath
                }
              >
                Mở đơn chính thức →
              </Link>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Lịch sử gửi</h2>
            {item.revisions.map((r) => (
              <details className="rounded-xl border p-4" key={r.version}>
                <summary>
                  Phiên bản {r.version + 1} · {r.sentBy} ·{' '}
                  {new Date(r.sentAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                </summary>
                <ProposalReview
                  service={item.serviceType}
                  payload={r.payload}
                  summary={r.summary}
                />
                {r.responseNote && <p>Khách phản hồi: {r.responseNote}</p>}
              </details>
            ))}
          </section>
        </>
      )}
    </section>
  );
}
function ProposalReview({
  service,
  payload,
  summary,
}: {
  service: ProposalService;
  payload: Record<string, unknown>;
  summary: Record<string, unknown>;
}) {
  const render = (value: unknown): string =>
    Array.isArray(value)
      ? value.map(render).join('; ')
      : value && typeof value === 'object'
        ? Object.values(value).map(render).join(' · ')
        : String(value ?? '');
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        {Object.keys(labels)
          .map((key) => [key, summary[key]] as const)
          .filter(([key, value]) => labels[key] && value != null && value !== '')
          .map(([key, value]) => (
            <div key={key}>
              <dt className="text-sm text-muted-foreground">{labels[key]}</dt>
              <dd className="whitespace-pre-wrap break-words">
                {key === 'extraPhotoPrice'
                  ? money(value)
                  : key === 'duration'
                    ? service === 'yearbook'
                      ? durationLabels[String(value)] || render(value)
                      : `${render(value)} phút`
                    : ['startAt', 'endAt'].includes(key)
                      ? new Date(String(value)).toLocaleString('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : render(value)}
              </dd>
            </div>
          ))}
      </dl>
      <p className="text-lg font-semibold">
        Tổng phí: {money(summary.total)} · Cọc ứng trước: {money(summary.deposit)}
      </p>
      {!!summary.terms && (
        <ul>
          {(summary.terms as string[]).map((term, index) => (
            <li key={index}>{term}</li>
          ))}
        </ul>
      )}
      {Array.isArray(summary.editingTerms) && <p>{summary.editingTerms.map(render).join('; ')}</p>}
      {service === 'concept' && (
        <p>
          Cọc 30%, giữ chỗ 15 phút sau khi đặt. Một lần đổi lịch miễn phí trước 48 giờ. Hủy trước ít
          nhất 48 giờ hoàn cọc; 24–48 giờ giữ nửa cọc; dưới 24 giờ giữ toàn bộ cọc. Hai vòng
          feedback miễn phí. Chọn lại dịch vụ nếu hết hạn. {render(payload.references)}
        </p>
      )}
      {service === 'rental' && (
        <>
          <p>
            Phí thuê tính theo số ngày bao gồm ngày nhận và ngày trả. Cọc 30% được trừ vào phí thuê;
            thanh toán phần còn lại trước khi nhận trang phục.
          </p>
          <ul>
            {((summary.policy as { terms?: string[] })?.terms || []).map((term, i) => (
              <li key={i}>{term}</li>
            ))}
          </ul>
          <ul>
            {(
              (summary.lines as {
                name: string;
                size: string;
                quantity: number;
                unitPrice: number;
              }[]) || []
            ).map((line, i) => (
              <li key={i}>
                {line.name} · size {line.size} · {line.quantity} bộ × {money(line.unitPrice)}/ngày
              </li>
            ))}
          </ul>
        </>
      )}
      {service === 'yearbook' && (
        <p>
          Yêu cầu được studio kiểm tra trước khi duyệt; nhận đủ cọc đúng hạn sẽ chốt lịch theo luồng
          hiện tại.
        </p>
      )}
      {(['students', 'wardrobeMeasurements'] as const).map(
        (key) =>
          Array.isArray(payload[key]) &&
          (payload[key] as object[]).length > 0 && (
            <div
              key={key}
              className="overflow-auto"
              role="region"
              tabIndex={0}
              aria-label={
                key === 'students' ? 'Danh sách học sinh trong yêu cầu' : 'Số đo trong yêu cầu'
              }
            >
              <h3 className="font-semibold">
                {key === 'students' ? 'Danh sách học sinh' : 'Số đo trang phục'}
              </h3>
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr>
                    {(key === 'students'
                      ? ['Họ tên', 'Số điện thoại', 'Cao (cm)', 'Nặng (kg)', 'Size quần', 'Size áo']
                      : ['Size', 'Cao (cm)', 'Nặng (kg)']
                    ).map((label) => (
                      <th key={label} className="p-2">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(payload[key] as Record<string, unknown>[]).map((row, index) => (
                    <tr key={index}>
                      {(key === 'students'
                        ? ['name', 'phone', 'height', 'weight', 'pantsSize', 'shirtSize']
                        : ['size', 'heightCm', 'weightKg']
                      ).map((field) => (
                        <td key={field} className="p-2">
                          {render(row[field])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
      )}
    </div>
  );
}
