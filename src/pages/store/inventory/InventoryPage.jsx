import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileSpreadsheet, FileText, Package, Search, ShoppingCart, Warehouse, XCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Link } from 'react-router-dom';
import { getInventory, getInventoryDeficits } from '../../../api/inventory';
import LoadingSpinner from '../../../components/shared/LoadingSpinner';
import PageHeader from '../../../components/shared/PageHeader';
import StatsCard from '../../../components/shared/StatsCard';
import { useAuthStore } from '../../../store/authStore';
import { formatCurrency } from '../../../utils/formatters';

const extractInventoryItems = (response) => {
  const payload = response?.data?.data ?? response?.data ?? [];
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload)) return payload;
  return [];
};

const normalizeStatus = (status) => {
  if (status === 'out' || status === 'low' || status === 'available') return status;
  return 'available';
};

const normalizeItem = (item) => {
  const purchasePrice = Number(item?.purchase_price) || 0;
  const salePrice = Number(item?.sale_price) || 0;
  const currentStock = Number(item?.current_stock) || 0;

  return {
    variant_id: Number(item?.variant_id) || 0,
    product_name: item?.product_name || '—',
    variant_name: item?.variant_name || '—',
    supplier_name: item?.supplier_name || '—',
    category: item?.category || '—',
    sale_price: salePrice,
    purchase_price: purchasePrice,
    current_stock: currentStock,
    status: normalizeStatus(item?.status),
  };
};

const extractDeficits = (response) => {
  const payload = response?.data?.data ?? response?.data ?? [];
  if (Array.isArray(payload?.deficits)) return payload.deficits;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(response?.data?.deficits)) return response.data.deficits;
  if (Array.isArray(payload)) return payload;
  return [];
};

const getStatusLabel = (status) => {
  if (status === 'low') return 'منخفض';
  if (status === 'out') return 'نافد';
  return 'متاح';
};

const getStatusBadge = (status) => {
  if (status === 'low') {
    return 'bg-amber-100 text-amber-700';
  }
  if (status === 'out') {
    return 'bg-red-100 text-red-700';
  }
  return 'bg-green-100 text-green-700';
};

export default function InventoryPage() {
  const store = useAuthStore((state) => state.store);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const currentStoreId = Number(store?.id ?? store?.store_id ?? 0) || undefined;

  const inventoryQuery = useQuery({
    queryKey: ['inventory', currentStoreId],
    queryFn: async () => extractInventoryItems(await getInventory({ store_id: currentStoreId })),
    staleTime: 5 * 60 * 1000,
  });

  const deficitsQuery = useQuery({
    queryKey: ['inventory-deficits', currentStoreId],
    queryFn: async () => extractDeficits(await getInventoryDeficits({ store_id: currentStoreId })),
    staleTime: 60 * 1000,
  });

  const inventory = useMemo(() => {
    const source = Array.isArray(inventoryQuery.data) ? inventoryQuery.data : [];
    return source.map(normalizeItem);
  }, [inventoryQuery.data]);

  const deficits = useMemo(() => {
    const source = Array.isArray(deficitsQuery.data) ? deficitsQuery.data : [];
    return source
      .map((item) => {
        const currentStock = Number(item?.current_stock ?? 0);
        const explicitDeficit = Number(item?.deficit ?? item?.deficit_quantity ?? 0);
        const deficitValue = explicitDeficit > 0 ? explicitDeficit : Math.max(Math.abs(currentStock), 0);

        return {
          variant_id: Number(item?.variant_id ?? item?.id ?? 0),
          product_name: item?.product_name || item?.product?.name || '—',
          variant_name: item?.variant_name || item?.name || '—',
          deficit: deficitValue,
        };
      })
      .filter((item) => item.deficit > 0);
  }, [deficitsQuery.data]);

  const deficitsFromInventory = useMemo(() => {
    return inventory
      .filter((item) => Number(item.current_stock) < 0)
      .map((item) => ({
        variant_id: item.variant_id,
        product_name: item.product_name,
        variant_name: item.variant_name,
        deficit: Math.abs(Number(item.current_stock) || 0),
      }));
  }, [inventory]);

  const deficitItems = deficits.length > 0 ? deficits : deficitsFromInventory;

  const categories = useMemo(() => {
    const set = new Set(inventory.map((item) => item.category || '—'));
    return Array.from(set);
  }, [inventory]);

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim();

    return inventory.filter((item) => {
      const matchSearch =
        !normalizedSearch ||
        item.product_name.includes(normalizedSearch) ||
        item.variant_name.includes(normalizedSearch) ||
        item.supplier_name.includes(normalizedSearch);

      const matchCategory = categoryFilter === 'all' || item.category === categoryFilter;
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;

      return matchSearch && matchCategory && matchStatus;
    });
  }, [inventory, search, categoryFilter, statusFilter]);

  const totalVariants = inventory.length;
  const lowStock = inventory.filter((item) => item.status === 'low').length;
  const outOfStock = inventory.filter((item) => item.status === 'out').length;
  const totalValueCost = inventory.reduce((sum, item) => sum + item.purchase_price * item.current_stock, 0);
  const totalValueSale = inventory.reduce((sum, item) => sum + item.sale_price * item.current_stock, 0);

  const filteredTotalQty = filtered.reduce((sum, item) => sum + item.current_stock, 0);
  const filteredCostValue = filtered.reduce((sum, item) => sum + item.purchase_price * item.current_stock, 0);
  const filteredSaleValue = filtered.reduce((sum, item) => sum + item.sale_price * item.current_stock, 0);

  const lastUpdateText = new Date().toLocaleDateString('ar-EG-u-nu-latn', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrintPDF = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const rows = filtered.map((item, index) => ({
      '#': index + 1,
      المنتج: item.product_name,
      الحجم: item.variant_name,
      المورد: item.supplier_name,
      التصنيف: item.category,
      'سعر الشراء': item.purchase_price,
      'سعر البيع': item.sale_price,
      الكمية: item.current_stock,
      'قيمة المخزن': item.purchase_price * item.current_stock,
      الحالة: getStatusLabel(item.status),
    }));

    rows.push({
      '#': '',
      المنتج: 'الإجمالي',
      الحجم: '',
      المورد: '',
      التصنيف: '',
      'سعر الشراء': '',
      'سعر البيع': '',
      الكمية: filteredTotalQty,
      'قيمة المخزن': filteredCostValue,
      الحالة: '',
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();

    ws['!cols'] = [
      { wch: 5 },
      { wch: 20 },
      { wch: 15 },
      { wch: 16 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 15 },
      { wch: 10 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'تقرير المخزن');

    const date = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `inventory-${date}.xlsx`);
  };

  if (inventoryQuery.isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="space-y-4">
      <style>
        {`@media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          body { font-family: Cairo, sans-serif; direction: rtl; background: #fff !important; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #ddd; padding: 6px 8px; }
          thead { background: #f1f5f9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .inventory-row-low { background: #fffbeb !important; }
          .inventory-row-out { background: #fef2f2 !important; }
        }`}
      </style>

      <PageHeader
        title="المخزن"
        subtitle={`آخر تحديث: ${lastUpdateText}`}
        actions={
          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-2 rounded-lg border border-green-200 px-4 py-2 text-sm font-medium text-green-700 hover:bg-green-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>تصدير Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPDF}
              className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <FileText className="h-4 w-4" />
              <span>طباعة PDF</span>
            </button>
          </div>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 no-print">
        <StatsCard title="إجمالي الأصناف" value={totalVariants.toLocaleString('en-US')} icon={Package} color="blue" />
        <StatsCard title="مخزون منخفض" value={lowStock.toLocaleString('en-US')} icon={AlertTriangle} color="amber" />
        <StatsCard title="نافد" value={outOfStock.toLocaleString('en-US')} icon={XCircle} color="red" />
        <StatsCard
          title="قيمة المخزن"
          value={formatCurrency(totalValueCost)}
          icon={Warehouse}
          color="green"
          subtitle={`بسعر البيع: ${formatCurrency(totalValueSale)}`}
        />
      </div>

      {deficitItems.length > 0 ? (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 no-print">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h3 className="font-bold text-amber-800">تنبيه: يوجد عجز في {deficitItems.length.toLocaleString('en-US')} منتج</h3>
          </div>

          {/* Desktop Deficits Table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-amber-200 text-amber-700">
                  <th className="pb-2 text-right font-medium">المنتج</th>
                  <th className="pb-2 text-right font-medium">الحجم</th>
                  <th className="pb-2 text-right font-medium">العجز</th>
                  <th className="pb-2 text-right font-medium">الإجراء المطلوب</th>
                </tr>
              </thead>
              <tbody>
                {deficitItems.map((item, index) => (
                  <tr key={item.variant_id || index} className="border-b border-amber-200 last:border-0">
                    <td className="py-2 font-medium text-amber-900">{item.product_name}</td>
                    <td className="py-2 text-amber-700">{item.variant_name}</td>
                    <td className="py-2 font-mono font-bold text-red-600">{item.deficit.toLocaleString('en-US')} قطعة</td>
                    <td className="py-2">
                      <Link
                        to="/store/purchase-invoices/create"
                        className="text-xs text-amber-700 underline hover:text-amber-900"
                      >
                        إنشاء فاتورة شراء ←
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Deficits Cards */}
          <div className="block sm:hidden space-y-2">
            {deficitItems.map((item, index) => (
              <div key={item.variant_id || index} className="rounded-lg border border-amber-200 bg-white p-3 space-y-1">
                <div className="font-medium text-amber-900">{item.product_name} — <span className="text-amber-700">{item.variant_name}</span></div>
                <div className="flex justify-between items-center">
                  <span className="font-mono font-bold text-red-600">عجز: {item.deficit.toLocaleString('en-US')} قطعة</span>
                  <Link
                    to="/store/purchase-invoices/create"
                    className="text-xs text-amber-700 underline hover:text-amber-900"
                  >
                    فاتورة شراء ←
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-amber-200 pt-3">
            <Link
              to="/store/purchase-invoices/create"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
            >
              <ShoppingCart className="h-4 w-4" />
              إنشاء فاتورة شراء لتسوية العجز
            </Link>
          </div>
        </div>
      ) : null}

      <div className="no-print flex flex-col sm:flex-row flex-wrap gap-3 rounded-xl border border-border bg-white p-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="بحث بالمنتج أو المورد..."
            className="h-10 w-full rounded-lg border border-border pr-9 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          className="h-10 rounded-lg border border-border px-3 text-sm w-full sm:w-auto"
        >
          <option value="all">كل التصنيفات</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <div className="flex overflow-hidden rounded-lg border border-border w-full sm:w-auto">
          {[
            { value: 'all', label: 'الكل', color: '' },
            { value: 'available', label: '✅ متاح', color: 'text-green-600' },
            { value: 'low', label: '⚠️ منخفض', color: 'text-amber-600' },
            { value: 'out', label: '❌ نافد', color: 'text-red-600' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`flex-1 sm:flex-none border-r border-border px-3 py-2 text-sm last:border-0 ${
                statusFilter === tab.value ? 'bg-primary text-white' : `bg-white ${tab.color} hover:bg-slate-50`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="print-only mb-6 hidden text-center">
        <h1 className="text-xl font-bold">{store?.name || 'المتجر'} - تقرير المخزن</h1>
        <p className="text-sm text-gray-500">تاريخ الجرد: {lastUpdateText}</p>
        <p className="text-sm">إجمالي الأصناف: {filtered.length}</p>
      </div>

      <div className="rounded-xl border border-border bg-white overflow-hidden">
        {/* Desktop Inventory Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-border">
              <tr>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">#</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">المنتج</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">الحجم</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">المورد</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">التصنيف</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">سعر الشراء</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">سعر البيع</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">الكمية</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">قيمة المخزن</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-text-muted">الحالة</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((item, index) => {
                const rowClass = item.status === 'out' ? 'inventory-row-out bg-red-50' : item.status === 'low' ? 'inventory-row-low bg-amber-50' : 'hover:bg-slate-50';
                return (
                  <tr key={item.variant_id || index} className={`border-b border-border last:border-0 ${rowClass}`}>
                    <td className="px-4 py-3 text-text-muted">{index + 1}</td>
                    <td className="px-4 py-3 font-medium text-text">{item.product_name}</td>
                    <td className="px-4 py-3 text-text-muted">{item.variant_name}</td>
                    <td className="px-4 py-3 text-text-muted">{item.supplier_name}</td>
                    <td className="px-4 py-3 text-text-muted">{item.category}</td>
                    <td className="px-4 py-3 font-mono text-text">{formatCurrency(item.purchase_price)}</td>
                    <td className="px-4 py-3 font-mono text-text">{formatCurrency(item.sale_price)}</td>
                    <td className="px-4 py-3 font-mono font-bold text-text">{item.current_stock.toLocaleString('en-US')}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{formatCurrency(item.purchase_price * item.current_stock)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${getStatusBadge(item.status)}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${item.status === 'out' ? 'bg-red-500' : item.status === 'low' ? 'bg-amber-500' : 'bg-green-500'}`} />
                        {getStatusLabel(item.status)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot className="bg-slate-50 border-t-2 border-border">
              <tr>
                <td colSpan={7} className="px-4 py-3 text-sm font-medium text-text-muted">
                  {filtered.length} صنف
                </td>
                <td className="px-4 py-3 font-mono font-bold text-text">{filteredTotalQty.toLocaleString('en-US')}</td>
                <td className="px-4 py-3 font-mono font-bold text-primary">{formatCurrency(filteredCostValue)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Inventory Cards */}
        <div className="block md:hidden divide-y divide-border">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-text-muted">
              <Package className="mx-auto mb-3 h-10 w-10 opacity-30" />
              <p>لا توجد منتجات مطابقة للبحث</p>
            </div>
          ) : (
            <>
              {filtered.map((item, index) => {
                const bgClass = item.status === 'out' ? 'bg-red-50/60' : item.status === 'low' ? 'bg-amber-50/60' : 'bg-white';
                return (
                  <div key={item.variant_id || index} className={`p-4 space-y-2 ${bgClass}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-text-muted">#{index + 1}</span>
                        <h3 className="font-bold text-text">{item.product_name}</h3>
                        <p className="text-xs text-text-muted">{item.variant_name} — {item.category}</p>
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium shrink-0 ${getStatusBadge(item.status)}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${item.status === 'out' ? 'bg-red-500' : item.status === 'low' ? 'bg-amber-500' : 'bg-green-500'}`} />
                        {getStatusLabel(item.status)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm pt-1 border-t border-slate-100">
                      <div><span className="text-[11px] text-text-muted">الكمية</span><p className="font-mono font-bold text-text">{item.current_stock.toLocaleString('en-US')}</p></div>
                      <div><span className="text-[11px] text-text-muted">قيمة المخزن</span><p className="font-mono text-text-muted">{formatCurrency(item.purchase_price * item.current_stock)}</p></div>
                      <div><span className="text-[11px] text-text-muted">سعر الشراء</span><p className="font-mono text-text">{formatCurrency(item.purchase_price)}</p></div>
                      <div><span className="text-[11px] text-text-muted">سعر البيع</span><p className="font-mono text-text">{formatCurrency(item.sale_price)}</p></div>
                    </div>
                  </div>
                );
              })}

              <div className="p-4 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-text-muted">{filtered.length} صنف — الكمية: <span className="font-mono font-bold text-text">{filteredTotalQty.toLocaleString('en-US')}</span></span>
                <span className="font-mono font-bold text-primary">{formatCurrency(filteredCostValue)}</span>
              </div>
            </>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="hidden md:block py-16 text-center text-text-muted">
            <Package className="mx-auto mb-3 h-10 w-10 opacity-30" />
            <p>لا توجد منتجات مطابقة للبحث</p>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-border bg-white p-4 text-sm">
        <div className="flex flex-wrap items-center gap-6">
          <p>
            إجمالي قيمة المخزن بسعر الشراء: <span className="font-mono font-bold text-text">{formatCurrency(filteredCostValue)}</span>
          </p>
          <p>
            إجمالي قيمة المخزن بسعر البيع: <span className="font-mono font-bold text-text">{formatCurrency(filteredSaleValue)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
