import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Equal,
  Landmark,
  Minus,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCashSummary } from '../../../api/cash';
import { Button } from '../../../components/ui/button';
import { formatCurrency, formatDate } from '../../../utils/formatters';

const MONTH_OPTIONS = [
  { value: 6, label: 'آخر 6 أشهر' },
  { value: 12, label: 'آخر 12 شهراً' },
  { value: 24, label: 'آخر 24 شهراً' },
];

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCompact = (value) => {
  const num = toNumber(value);
  if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(0)}K`;
  return String(num);
};

const formatMonthLabel = (monthStr) => {
  if (!monthStr) return '—';
  const [year, month] = String(monthStr).split('-');
  const d = new Date(Number(year), Number(month) - 1, 1);
  if (!Number.isFinite(d.getTime())) return monthStr;
  return d.toLocaleDateString('ar-EG-u-nu-latn', { month: 'short', year: 'numeric' });
};

function CashSummarySkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="h-28 animate-pulse rounded-xl border border-border bg-white p-4">
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-36 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-28 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2].map((key) => (
          <div key={key} className="h-48 animate-pulse rounded-xl border border-border bg-white p-4">
            <div className="h-5 w-40 rounded bg-slate-200" />
            <div className="mt-4 space-y-3">
              <div className="h-8 rounded bg-slate-100" />
              <div className="h-8 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl border border-border bg-white p-4" />
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg" dir="rtl">
      <p className="mb-2 border-b border-slate-100 pb-1.5 font-bold text-slate-800">
        {formatMonthLabel(label)} ({label})
      </p>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            الوارد:
          </span>
          <span className="font-mono font-bold text-emerald-700">{formatCurrency(row.total_in)}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-red-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" />
            المنصرف:
          </span>
          <span className="font-mono font-bold text-red-700">{formatCurrency(row.total_out)}</span>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-slate-100 pt-1.5">
          <span className="text-slate-600">صافي الشهر:</span>
          <span className={`font-mono font-bold ${toNumber(row.net) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {toNumber(row.net) >= 0 ? '+' : ''}
            {formatCurrency(row.net)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-blue-700">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            الرصيد التراكمي:
          </span>
          <span className="font-mono font-bold text-blue-700">{formatCurrency(row.running_balance)}</span>
        </div>
        {row.count !== undefined ? (
          <div className="flex items-center justify-between gap-6 text-slate-400">
            <span>عدد الحركات:</span>
            <span className="font-mono">{toNumber(row.count).toLocaleString('en-US')}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SourceBreakdownCard({ title, subtitle, items, variant = 'in' }) {
  const isIn = variant === 'in';
  const accentText = isIn ? 'text-emerald-700' : 'text-red-700';
  const barBg = isIn ? 'bg-emerald-500' : 'bg-red-500';
  const trackBg = isIn ? 'bg-emerald-100' : 'bg-red-100';
  const badgeBg = isIn ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700';
  const Icon = isIn ? ArrowDownLeft : ArrowUpRight;

  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center gap-2.5">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${badgeBg}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          لا توجد حركات مسجلة في هذه الفئة
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, index) => {
            const pct = Math.min(100, Math.max(0, toNumber(item.percentage)));
            return (
              <div key={item.source || item.label || index} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">{item.label || item.source || '—'}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {toNumber(item.count).toLocaleString('en-US')} حركة
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-sm font-bold ${accentText}`}>
                      {formatCurrency(item.amount)}
                    </span>
                    <span className="min-w-[44px] text-left font-mono text-xs font-semibold text-slate-500">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className={`h-2.5 w-full overflow-hidden rounded-full ${trackBg}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barBg}`}
                    style={{ width: `${pct > 0 ? Math.max(pct, 2) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CashSummarySection() {
  const [months, setMonths] = useState(12);

  const summaryQuery = useQuery({
    queryKey: ['cash-summary', months],
    queryFn: async () => {
      const response = await getCashSummary({ months });
      return response?.data?.data ?? response?.data ?? {};
    },
    keepPreviousData: true,
    retry: (failureCount, error) => {
      const status = error?.response?.status;
      if (status === 404 || status === 405) return false;
      return failureCount < 1;
    },
  });

  const data = summaryQuery.data || {};
  const overall = data?.overall || {};
  const inBySource = useMemo(() => (Array.isArray(data?.in_by_source) ? data.in_by_source : []), [data]);
  const outBySource = useMemo(() => (Array.isArray(data?.out_by_source) ? data.out_by_source : []), [data]);
  const monthlyTrend = useMemo(() => (Array.isArray(data?.monthly_trend) ? data.monthly_trend : []), [data]);

  const dateRangeLabel = useMemo(() => {
    const first = overall?.first_transaction_date;
    const last = overall?.last_transaction_date;
    if (first && last) {
      return `من تاريخ ${formatDate(first)} حتى ${formatDate(last)}`;
    }
    if (first) return `من تاريخ ${formatDate(first)}`;
    if (last) return `حتى ${formatDate(last)}`;
    return 'لا توجد حركات مسجلة بعد';
  }, [overall]);

  if (summaryQuery.isLoading) {
    return (
      <section className="mb-6 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-800">تحليل وإحصائيات الخزنة</h2>
        </div>
        <CashSummarySkeleton />
      </section>
    );
  }

  if (summaryQuery.isError) {
    return (
      <section className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-700" />
          <span>تعذر تحميل تحليل وإحصائيات الخزنة</span>
        </div>
        <p className="mt-1 text-xs text-amber-800">
          تأكد من تفعيل مسار <code className="rounded bg-amber-100 px-1 py-0.5">GET /store/cash/summary</code> في الباك إند.
        </p>
      </section>
    );
  }

  const openingBalance = toNumber(overall?.opening_balance);
  const totalIn = toNumber(overall?.total_in);
  const totalOut = toNumber(overall?.total_out);
  const currentBalance = toNumber(overall?.current_balance);
  const inCount = toNumber(overall?.in_count);
  const outCount = toNumber(overall?.out_count);
  const totalTransactions = toNumber(overall?.total_transactions);

  return (
    <section className="mb-6 space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">تحليل وإحصائيات الخزنة</h2>
            <p className="text-xs text-slate-500">
              ملخص شامل لمصدر رصيد الخزنة الحالي وتفاصيل الوارد والمنصرف ({totalTransactions.toLocaleString('en-US')} حركة)
            </p>
          </div>
        </div>

        <Link to="/store/cash/transactions">
          <Button type="button" variant="outline" className="flex items-center gap-1.5 text-sm">
            <span>استعراض كافة حركات الخزنة</span>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* 1. Cash Equation (4 KPI Cards) */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">الرصيد الافتتاحي</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Landmark className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono text-xl font-bold text-slate-800">{formatCurrency(openingBalance)}</p>
          <p className="mt-1 text-[11px] text-slate-400">رصيد البداية المسجل للخزنة</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Plus className="h-3.5 w-3.5" />
              إجمالي الوارد
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono text-xl font-bold text-emerald-700">{formatCurrency(totalIn)}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            عدد الحركات: <span className="font-mono font-semibold">{inCount.toLocaleString('en-US')}</span> حركة
          </p>
        </div>

        <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1 text-xs font-semibold text-red-700">
              <Minus className="h-3.5 w-3.5" />
              إجمالي المنصرف
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono text-xl font-bold text-red-700">{formatCurrency(totalOut)}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            عدد الحركات: <span className="font-mono font-semibold">{outCount.toLocaleString('en-US')}</span> حركة
          </p>
        </div>

        <div className="rounded-xl border border-blue-300 bg-gradient-to-l from-blue-600 to-blue-700 p-4 text-white shadow-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1 text-xs font-semibold text-blue-100">
              <Equal className="h-3.5 w-3.5" />
              الرصيد الحالي في الخزنة
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono text-xl font-bold">{formatCurrency(currentBalance)}</p>
          <p className="mt-1 text-[11px] text-blue-100">{dateRangeLabel}</p>
        </div>
      </div>

      {/* 2. Sources Breakdown (Side-by-Side) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <SourceBreakdownCard
          title="من أين جاءت الأموال (الوارد)"
          subtitle="توزيع إجمالي الوارد حسب مصدر الحركة"
          items={inBySource}
          variant="in"
        />
        <SourceBreakdownCard
          title="أين ذهبت الأموال (المنصرف)"
          subtitle="توزيع إجمالي المنصرف حسب جهة الصرف"
          items={outBySource}
          variant="out"
        />
      </div>

      {/* 3. Monthly Cash Flow Trend */}
      <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">التدفق النقدي الشهري وتطور الرصيد</h3>
            <p className="text-xs text-slate-500">مقارنة الوارد والمنصرف لكل شهر مع خط الرصيد التراكمي</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1">
            {MONTH_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMonths(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                  months === opt.value
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {summaryQuery.isFetching ? (
          <div className="mb-2 text-xs text-slate-400">جاري تحديث البيانات...</div>
        ) : null}

        {monthlyTrend.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center text-sm text-slate-500">
            لا توجد بيانات تدفق نقدي للفترة المحددة
          </div>
        ) : (
          <div className="h-[320px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyTrend} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tickFormatter={(val) => formatMonthLabel(val)}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={56}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={(value) => {
                    if (value === 'total_in') return 'الوارد';
                    if (value === 'total_out') return 'المنصرف';
                    if (value === 'running_balance') return 'الرصيد التراكمي';
                    return value;
                  }}
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                />
                <Bar dataKey="total_in" name="total_in" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="total_out" name="total_out" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Line
                  type="monotone"
                  dataKey="running_balance"
                  name="running_balance"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#2563eb' }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
