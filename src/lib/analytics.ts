import type { AnalyticsSummary, Order } from '../types/cms';

const MONTH_LABELS_ID: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mei',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Agu',
  '09': 'Sep',
  '10': 'Okt',
  '11': 'Nov',
  '12': 'Des',
};

const VALID_REVENUE_STATUSES = new Set(['paid', 'completed']);

export interface AnalyticsOrderInput {
  orderCode?: string;
  category?: string;
  totalAmount?: number;
  monthKey?: string;
  status?: string;
}

export function computeAnalyticsSummary(
  orders: Array<Order | AnalyticsOrderInput>
): AnalyticsSummary {
  const now = new Date();
  const fallbackMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let totalRevenue = 0;
  let completedCount = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let cancelledCount = 0;
  let paidRevenueOrdersCount = 0;

  const monthlyMap = new Map<
    string,
    { monthKey: string; label: string; revenue: number; orders: number; target: number }
  >();
  const categoryMap = new Map<string, { category: string; revenue: number; orders: number }>();

  for (const order of orders) {
    const amount = Math.max(0, Number(order?.totalAmount) || 0);
    const status = String(order?.status || 'pending');
    const monthKey =
      typeof order?.monthKey === 'string' && /^\d{4}-\d{2}$/.test(order.monthKey)
        ? order.monthKey
        : fallbackMonthKey;
    const category =
      typeof order?.category === 'string' && order.category.trim()
        ? order.category.trim()
        : 'Lainnya';

    if (status === 'completed') completedCount += 1;
    else if (status === 'paid') paidCount += 1;
    else if (status === 'cancelled') cancelledCount += 1;
    else pendingCount += 1;

    const isCountedRevenue = VALID_REVENUE_STATUSES.has(status);
    if (isCountedRevenue) {
      totalRevenue += amount;
      if (amount > 0) paidRevenueOrdersCount += 1;
    }

    const existingMonth = monthlyMap.get(monthKey);
    const [yy, mm] = monthKey.split('-');
    const shortYear = yy ? yy.slice(-2) : '';
    const label = `${MONTH_LABELS_ID[mm] || mm}${shortYear ? ` '${shortYear}` : ''}`;
    if (existingMonth) {
      existingMonth.orders += 1;
      if (isCountedRevenue) existingMonth.revenue += amount;
    } else {
      monthlyMap.set(monthKey, {
        monthKey,
        label,
        revenue: isCountedRevenue ? amount : 0,
        orders: 1,
        target: 0,
      });
    }

    if (status !== 'cancelled') {
      const existingCat = categoryMap.get(category);
      if (existingCat) {
        existingCat.orders += 1;
        if (isCountedRevenue) existingCat.revenue += amount;
      } else {
        categoryMap.set(category, {
          category,
          revenue: isCountedRevenue ? amount : 0,
          orders: 1,
        });
      }
    }
  }

  const rawMonths = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
  const avgRev =
    rawMonths.reduce((acc, item) => acc + item.revenue, 0) / Math.max(1, rawMonths.length);
  const monthlySeries = rawMonths.map((m, idx) => ({
    ...m,
    target:
      avgRev > 0 && avgRev < 1_000_000
        ? Math.max(100_000, Math.round((avgRev * (1 + idx * 0.04)) / 50_000) * 50_000)
        : Math.max(5_000_000, Math.round((avgRev * (1 + idx * 0.04)) / 500_000) * 500_000),
  }));

  const lastRev = monthlySeries.length >= 1 ? monthlySeries[monthlySeries.length - 1].revenue : 0;
  const prevRev = monthlySeries.length >= 2 ? monthlySeries[monthlySeries.length - 2].revenue : 0;
  const growthPercent =
    prevRev > 0
      ? Math.round(((lastRev - prevRev) / prevRev) * 1000) / 10
      : lastRev > 0
        ? 100
        : 0;

  const averageOrderValue =
    paidRevenueOrdersCount > 0 ? Math.round(totalRevenue / paidRevenueOrdersCount) : 0;

  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => {
    if (b.revenue !== a.revenue) return b.revenue - a.revenue;
    return b.orders - a.orders;
  });

  const statusBreakdown = [
    { name: 'Selesai', value: completedCount, color: '#1D4ED8' },
    { name: 'Dibayar', value: paidCount, color: '#EAB308' },
    { name: 'Menunggu', value: pendingCount, color: '#B91C1C' },
    { name: 'Dibatalkan', value: cancelledCount, color: '#94A3B8' },
  ].filter((item) => item.value > 0);

  return {
    totalRevenue,
    totalOrders: orders.length,
    completedCount,
    paidCount,
    pendingCount,
    cancelledCount,
    averageOrderValue,
    growthPercent,
    monthlySeries,
    categoryBreakdown,
    statusBreakdown,
  };
}
