export interface PharmacyVendor {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstNumber: string;
  drugLicenseNo: string;
  address: string;
  city: string;
  paymentTerms: string;
  notes?: string;
  createdAt: string;
}

export interface PharmacySaleRecord {
  id: string;
  invoiceNo: string;
  date: string;
  patientName: string;
  patientPhone?: string;
  itemName: string;
  batchNo: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  totalAmount: number;
  paymentMode: 'Cash' | 'UPI' | 'Card' | 'Insurance / Credit';
  remarks?: string;
}

export interface PharmacyPurchaseRecord {
  id: string;
  billNo: string;
  date: string;
  vendorId?: string;
  vendorName: string;
  itemName: string;
  batchNo: string;
  expiryDate: string;
  quantity: number;
  purchaseRate: number;
  totalCost: number;
  paymentStatus: 'Paid' | 'Pending' | 'Partial';
  remarks?: string;
}

const vendorsKey = (tenantId: string) => `hospitalos_pharmacy_vendors__${tenantId || 'default'}`;
const salesKey = (tenantId: string) => `hospitalos_pharmacy_sales__${tenantId || 'default'}`;
const purchasesKey = (tenantId: string) => `hospitalos_pharmacy_purchases__${tenantId || 'default'}`;

export function loadVendors(tenantId: string): PharmacyVendor[] {
  try {
    const raw = localStorage.getItem(vendorsKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveVendors(tenantId: string, list: PharmacyVendor[]): void {
  try {
    localStorage.setItem(vendorsKey(tenantId), JSON.stringify(list));
    window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
  } catch {}
}

export function loadSalesHistory(tenantId: string): PharmacySaleRecord[] {
  try {
    const raw = localStorage.getItem(salesKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveSalesHistory(tenantId: string, list: PharmacySaleRecord[]): void {
  try {
    localStorage.setItem(salesKey(tenantId), JSON.stringify(list));
    window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
  } catch {}
}

export function appendSaleRecord(tenantId: string, sale: PharmacySaleRecord): void {
  const existing = loadSalesHistory(tenantId);
  saveSalesHistory(tenantId, [sale, ...existing]);
}

export function loadPurchaseHistory(tenantId: string): PharmacyPurchaseRecord[] {
  try {
    const raw = localStorage.getItem(purchasesKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function savePurchaseHistory(tenantId: string, list: PharmacyPurchaseRecord[]): void {
  try {
    localStorage.setItem(purchasesKey(tenantId), JSON.stringify(list));
    window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
  } catch {}
}
