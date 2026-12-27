import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowDownLeft,
  ArrowUpCircle,
  ArrowUpRight,
  Calendar,
  Landmark,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { deleteCashTransaction, getCashBalance, getCashDailyReport, setOpeningBalance } from '../../../api/cash';
import DataTable from '../../../components/shared/DataTable';
import LoadingSpinner from '../../../components/shared/LoadingSpinner';
import PageHeader from '../../../components/shared/PageHeader';
import PaginationControls from '../../../components/shared/PaginationControls';
import StatsCard from '../../../components/shared/StatsCard';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { formatCurrency, formatDate } from '../../../utils/formatters';
import { getReferenceTypeLabel } from '../../../utils/referenceTypeLabels';
import CreateCashTransactionModal from './CreateCashTransactionModal';
import CashSummarySection from './CashSummarySection';

const OPENING_BALANCE_SET_KEY = 'cash_opening_balance_set';

const getTodayDate = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const extractPayload = (response) => response?.data?.data ?? response?.data ?? {};

const pickFirstDefined = (values) => values.find((value) => value !== null && value !== undefined);

const getOpeningBalanceStatus = (payload) => {
  const explicitBoolean = pickFirstDefined([
    typeof payload?.has_opening_balance === 'boolean' ? payload.has_opening_balance : undefined,
    typeof payload?.hasOpeningBalance === 'boolean' ? payload.hasOpeningBalance : undefined,
    typeof payload?.opening_balance_set === 'boolean' ? payload.opening_balance_set : undefined,
    typeof payload?.openingBalanceSet === 'boolean' ? payload.openingBalanceSet : undefined,
    typeof payload?.is_opening_balance_set === 'boolean' ? payload.is_opening_balance_set : undefined,
    typeof payload?.isOpeningBalanceSet === 'boolean' ? payload.isOpeningBalanceSet : undefined,
  ]);

  const openingBalanceValue = pickFirstDefined([
    payload?.opening_balance,
    payload?.openingBalance,
    payload?.opening_balance_amount,
    payload?.openingBalanceAmount,
    payload?.initial_balance,
    payload?.initialBalance,
  ]);

  const hasOpeningByValue = openingBalanceValue !== null && openingBalanceValue !== undefined && openingBalanceValue !== '';

  return {
    hasOpeningBalance: typeof explicitBoolean === 'boolean' ? explicitBoolean : hasOpeningByValue,
  };
};

export default function CashPage() {
  const queryClient = useQueryClient();
  const [reportDate, setReportDate] = useState(getTodayDate());
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingBalanceAlreadySet, setOpeningBalanceAlreadySet] = useState(
    () => localStorage.getItem(OPENING_BALANCE_SET_KEY) === '1'
  );
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState('out'); // 'out' for expense/withdrawal, 'in' for deposit

  const balanceQuery = useQuery({
    queryKey: ['cash-balance'],
    queryFn: async () => extractPayload(await getCashBalance()),
  });

  const reportQuery = useQuery({
    queryKey: ['cash-daily-report', reportDate, page, perPage],
    queryFn: async () =>
      extractPayload(
        await getCashDailyReport({
          date: reportDate,
          page,
          per_page: perPage,
        })
      ),
    keepPreviousData: true,
  });

  const openingBalanceMutation = useMutation({
    mutationFn: (amount) => setOpeningBalance({ amount }),
    onSuccess: () => {
      toast.success('تم تسجيل الرصيد الافتتاحي بنجاح');
      setOpeningBalanceAlreadySet(true);
      localStorage.setItem(OPENING_BALANCE_SET_KEY, '1');
      setOpeningAmount('');
      queryClient.invalidateQueries({ queryKey: ['cash-balance'] });
      queryClient.invalidateQueries({ queryKey: ['cash-daily-report'] });
      queryClient.invalidateQueries({ queryKey: ['cash-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['cash-summary'] });
    },
    onError: (error) => {
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.errors?.opening_balance?.[0] ||
        'تعذر تسجيل الرصيد الافتتاحي';

      const normalizedMessage = String(message).trim();
      const isAlreadySetError =
        normalizedMessage.includes('تم تسجيل الرصيد الافتتاحي مسبق') ||
        normalizedMessage.includes('already set');

      if (isAlreadySetError) {
        setOpeningBalanceAlreadySet(true);
        localStorage.setItem(OPENING_BALANCE_SET_KEY, '1');
        queryClient.invalidateQueries({ queryKey: ['cash-balance'] });
      }

      toast.error(normalizedMessage);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteCashTransaction(id),
    onSuccess: () => {
      toast.success('تم حذف الحركة النقدية بنجاح');
      queryClient.invalidateQueries({ queryKey: ['cash-balance'] });
      queryClient.invalidateQueries({ queryKey: ['cash-daily-report'] });
      queryClient.invalidateQueries({ queryKey: ['cash-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['cash-summary'] });
    },
    onError: (error) => {
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.errors?.transaction?.[0] ||
        'تعذر حذف الحركة النقدية';
      toast.error(message);
    },
  });

  const balancePayload = balanceQuery.data || {};
  const reportPayload = useMemo(() => reportQuery.data || {}, [reportQuery.data]);
  const openingBalanceStatus = useMemo(() => getOpeningBalanceStatus(balancePayload), [balancePayload]);

  const currentBalance = toNumber(balancePayload?.current_balance ?? balancePayload?.balance);
  const hasOpeningBalance = openingBalanceAlreadySet || openingBalanceStatus.hasOpeningBalance;

  useEffect(() => {
    if (hasOpeningBalance) {
      localStorage.setItem(OPENING_BALANCE_SET_KEY, '1');

      if (!openingBalanceAlreadySet) {
        setOpeningBalanceAlreadySet(true);
      }
    }
  }, [hasOpeningBalance, openingBalanceAlreadySet]);

  const inToday = toNumber(reportPayload?.total_in ?? reportPayload?.in ?? reportPayload?.incoming);
  const outToday = toNumber(reportPayload?.total_out ?? reportPayload?.out ?? reportPayload?.outgoing);
  const netToday = toNumber(reportPayload?.net ?? inToday - outToday);
  const transactionsPayload = reportPayload?.transactions;

  const transactions = useMemo(() => {
    let raw = [];

    if (Array.isArray(transactionsPayload?.data)) {
      raw = transactionsPayload.data;
    } else if (Array.isArray(reportPayload?.entries)) {
      raw = reportPayload.entries;
    } else if (Array.isArray(reportPayload?.data)) {
      raw = reportPayload.data;
    }

    return Array.isArray(raw) ? raw : [];
  }, [reportPayload, transactionsPayload]);

  const pagination = {
    page: toNumber(transactionsPayload?.current_page ?? transactionsPayload?.page, page),
    perPage: toNumber(transactionsPayload?.per_page ?? transactionsPayload?.perPage, perPage),
    total: toNumber(transactionsPayload?.total, transactions.length),
    lastPage: toNumber(transactionsPayload?.last_page ?? transactionsPayload?.lastPage, 1),
  };

  const handleOpenModal = (type) => {
    setModalType(type);
    setIsModalOpen(true);
  };

  const handleDeleteTransaction = (row) => {
    if (!row?.id) return;
    if (window.confirm(`هل أنت تأكد من رغبتك في حذف الحركة النقدية: "${row.description}" بمبلغ ${formatCurrency(row.amount)}؟`)) {
      deleteMutation.mutate(row.id);
    }
  };

  const isManualTransaction = (row) => {
    const allowed = ['manual_expense', 'manual_deposit', 'manual_cash', 'cash_expense', 'cash_deposit'];
    return allowed.includes(row?.reference_type) || !row?.reference_type;
  };

  const columns = [
    {
      key: 'time',
      label: 'الوقت',
      render: (value, row) => value || row?.transaction_date?.split('T')?.[1]?.slice(0, 8) || row?.created_at?.split('T')?.[1]?.slice(0, 8) || '—',
    },
    {
      key: 'type',
      label: 'النوع',
      render: (value, row) => {
        const normalizedValue = String(value || row?.raw_type || '').toLowerCase();
        const isIn = normalizedValue === 'in' || normalizedValue === 'قبض' || normalizedValue === 'وارد';
        const isOpening = normalizedValue === 'opening_balance' || normalizedValue === 'رصيد افتتاحي';

        if (isOpening) {
          return (
            <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
              رصيد افتتاحي
            </span>
          );
        }

        return (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              isIn ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
            }`}
          >
            {isIn ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
            {isIn ? 'وارد' : 'صادر (مصروف)'}
          </span>
        );
      },
    },
    {
      key: 'description',
      label: 'البيان والتفاصيل',
      render: (value, row) => (
        <div>
          <span className="font-medium text-slate-800">{value || '—'}</span>
          {row?.reference_type && (
            <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
              {getReferenceTypeLabel(row.reference_type, { context: 'cash' })}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'المبلغ',
      render: (value) => <span className="font-mono font-bold">{formatCurrency(toNumber(value))}</span>,
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_, row) => {
        if (!isManualTransaction(row) || !row?.id) return null;
        return (
          <button
            type="button"
            onClick={() => handleDeleteTransaction(row)}
            disabled={deleteMutation.isPending}
            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
            title="حذف الحركة النقدية"
          >
            <Trash2 size={16} />
          </button>
        );
      },
    },
  ];

  const rowClassName = (row) => {
    const normalizedType = String(row?.type || row?.raw_type || '').toLowerCase();
    const isIn = normalizedType === 'in' || normalizedType === 'قبض' || normalizedType === 'وارد';
    return isIn ? 'bg-emerald-50/40' : 'bg-red-50/40';
  };

  if (balanceQuery.isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <div>
      <PageHeader
        title="الخزنة والنقدية"
        subtitle="متابعة حركة النقدية اليومية والمصروفات الإدارية والنثرية"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/store/cash/transactions">
              <Button type="button" variant="outline">
                سجل المصروفات والإيداعات
              </Button>
            </Link>

            <Button
              type="button"
              onClick={() => handleOpenModal('out')}
              className="bg-red-600 hover:bg-red-700 text-white font-medium shadow-sm transition-all flex items-center gap-2"
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>سحب / مصروفات نقدية</span>
            </Button>

            <Button
              type="button"
              onClick={() => handleOpenModal('in')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all flex items-center gap-2"
            >
              <ArrowDownLeft className="h-4 w-4" />
              <span>إيداع نقدي بالخزنة</span>
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="الرصيد الحالي بالخزنة" value={formatCurrency(currentBalance)} icon={Wallet} color="blue" />
        <StatsCard title="وارد اليوم" value={formatCurrency(inToday)} icon={ArrowDownCircle} color="green" />
        <StatsCard title="صادر اليوم (مصروفات)" value={formatCurrency(outToday)} icon={ArrowUpCircle} color="red" />
        <StatsCard title="صافي حركة اليوم" value={formatCurrency(netToday)} icon={Landmark} color={netToday >= 0 ? 'green' : 'amber'} />
      </div>

      <CashSummarySection />

      {!hasOpeningBalance ? (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-amber-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span className="font-semibold">لم يتم تسجيل الرصيد الافتتاحي للخزنة بعد</span>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-amber-900">المبلغ الافتتاحي</label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={openingAmount}
                onChange={(event) => setOpeningAmount(event.target.value)}
                className="bg-white"
              />
            </div>
            <Button
              type="button"
              disabled={openingBalanceMutation.isPending}
              onClick={() => {
                const amount = Number(openingAmount);
                if (!Number.isFinite(amount) || amount < 0) {
                  toast.error('أدخل مبلغًا صحيحًا');
                  return;
                }

                openingBalanceMutation.mutate(amount);
              }}
            >
              {openingBalanceMutation.isPending ? 'جاري التسجيل...' : 'تسجيل الرصيد الافتتاحي'}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Calendar className="h-4 w-4" />
          <span className="font-medium text-slate-700">تاريخ التقرير:</span>
        </div>

        <Input
          type="date"
          value={reportDate}
          onChange={(event) => {
            setReportDate(event.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
      </div>

      {reportQuery.isLoading ? (
        <LoadingSpinner />
      ) : (
        <DataTable
          columns={columns}
          data={transactions.map((item, index) => ({
            id: item.id ?? index,
            raw_type: item.raw_type,
            reference_type: item.reference_type,
            time: item.time || item.transaction_date?.split('T')?.[1]?.slice(0, 8) || item.created_at?.split('T')?.[1]?.slice(0, 8),
            type: item.type || item.transaction_type || item.direction,
            description: item.description || item.notes || (item.date ? formatDate(item.date) : ''),
            amount: item.amount,
          }))}
          loading={reportQuery.isFetching}
          rowClassName={rowClassName}
          emptyMessage="لا توجد حركات نقدية لليوم المحدد"
        />
      )}

      <PaginationControls
        page={pagination.page}
        perPage={pagination.perPage}
        total={pagination.total}
        lastPage={pagination.lastPage}
        onPageChange={(nextPage) => setPage(nextPage)}
        onPerPageChange={(nextPerPage) => {
          setPerPage(nextPerPage);
          setPage(1);
        }}
      />

      {/* Cash Transaction Modal (Expense / Deposit) */}
      <CreateCashTransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        defaultType={modalType}
        currentBalance={currentBalance}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['cash-balance'] });
          queryClient.invalidateQueries({ queryKey: ['cash-daily-report'] });
          queryClient.invalidateQueries({ queryKey: ['cash-transactions'] });
        }}
      />
    </div>
  );
}
