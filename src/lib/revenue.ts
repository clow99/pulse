export type CurrencyTotal = {
  currency: string;
  totalRevenue: number;
  orders: number;
  averageOrderValue: number;
};

export class RevenueTotals {
  private groups = new Map<string, { cents: number; orders: Set<string> }>();

  add(value: number, currency: string | null, order: string) {
    if (!Number.isFinite(value) || value <= 0) return;
    const code = currency?.trim().toUpperCase() || 'USD';
    const group = this.groups.get(code) ?? { cents: 0, orders: new Set<string>() };
    group.cents += Math.round(value * 100);
    group.orders.add(order);
    this.groups.set(code, group);
  }

  summary() {
    const byCurrency: CurrencyTotal[] = Array.from(this.groups, ([currency, group]) => ({
      currency,
      totalRevenue: group.cents / 100,
      orders: group.orders.size,
      averageOrderValue: Math.round(group.cents / group.orders.size) / 100,
    })).sort((a, b) => a.currency.localeCompare(b.currency));
    const mixed = byCurrency.length > 1;
    return {
      byCurrency,
      orders: byCurrency.reduce((sum, row) => sum + row.orders, 0),
      currency: mixed ? 'MIXED' : byCurrency[0]?.currency ?? null,
      totalRevenue: mixed ? null : byCurrency[0]?.totalRevenue ?? 0,
      averageOrderValue: mixed ? null : byCurrency[0]?.averageOrderValue ?? 0,
    };
  }
}

export function revenueByCurrency(rows: { currency: string | null; amount: number }[]) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const code = row.currency?.trim().toUpperCase() || 'USD';
    totals.set(code, (totals.get(code) ?? 0) + Math.round(row.amount * 100));
  }
  return Array.from(totals, ([currency, cents]) => ({ currency, amount: cents / 100 }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

export function formatAmount(currency: string, amount: number) {
  return `${currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
