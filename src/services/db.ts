import Dexie, { type Table } from 'dexie';

// --- Interfaces ---
export interface Product {
  id?: number;
  code: string;
  description: string;
  sale_price: number;
  stock_current: number;
  stock_min: number;
}

export interface Sale {
  id?: number;
  date: string;
  seller: string;
  client: string;
  total: number;
  document_type: 'recibo' | 'nota';
  payment_method: string;
}

export interface SaleItem {
  id?: number;
  sale_id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
}

export interface StockHistory {
  id?: number;
  product_id: number;
  type: 'entrada' | 'saida';
  quantity: number;
  reason: string;
  date: string;
}

export interface FinancialTransaction {
  id?: number;
  sale_id: number;
  date: string;
  amount: number;
  payment_method: string;
}

// --- Database Definition ---
export class GestaoProDB extends Dexie {
  products!: Table<Product>;
  sales!: Table<Sale>;
  sale_items!: Table<SaleItem>;
  stock_history!: Table<StockHistory>;
  financial_transactions!: Table<FinancialTransaction>;

  constructor() {
    super('GestaoProDB');
    this.version(1).stores({
      products: '++id, code, description',
      sales: '++id, date, document_type',
      sale_items: '++id, sale_id, product_id',
      stock_history: '++id, product_id, date',
      financial_transactions: '++id, sale_id, date'
    });
  }
}

export const db = new GestaoProDB();

// --- Business Logic Services ---

export const ProductService = {
  async getAll(query = '') {
    if (!query) return await db.products.toArray();
    return await db.products
      .filter(p => 
        p.code.toLowerCase().includes(query.toLowerCase()) || 
        p.description.toLowerCase().includes(query.toLowerCase())
      )
      .toArray();
  },

  async create(product: Product) {
    return await db.products.add(product);
  },

  async updateStock(id: number, quantity: number, type: 'entrada' | 'saida', reason: string) {
    const product = await db.products.get(id);
    if (!product) throw new Error("Produto não encontrado");

    const newStock = type === 'entrada' ? product.stock_current + quantity : product.stock_current - quantity;
    
    await db.transaction('rw', [db.products, db.stock_history], async () => {
      await db.products.update(id, { stock_current: newStock });
      await db.stock_history.add({
        product_id: id,
        type,
        quantity,
        reason,
        date: new Date().toISOString()
      });
    });
    
    return newStock;
  }
};

export const SaleService = {
  async createSale(saleData: any) {
    const { seller, client, items, document_type, payment_method, total } = saleData;
    const date = new Date().toISOString();

    return await db.transaction('rw', [db.sales, db.sale_items, db.products, db.stock_history, db.financial_transactions], async () => {
      const saleId = await db.sales.add({
        date,
        seller,
        client,
        total,
        document_type,
        payment_method
      }) as number;

      for (const item of items) {
        // Registrar item
        await db.sale_items.add({
          sale_id: saleId,
          product_id: item.id,
          quantity: item.quantity,
          unit_price: item.sale_price
        });

        // Baixar estoque
        const product = await db.products.get(item.id);
        if (product) {
          await db.products.update(item.id, { 
            stock_current: product.stock_current - item.quantity 
          });
          
          await db.stock_history.add({
            product_id: item.id,
            type: 'saida',
            quantity: item.quantity,
            reason: `Venda #${saleId}`,
            date
          });
        }
      }

      // Lançamento financeiro
      await db.financial_transactions.add({
        sale_id: saleId,
        date,
        amount: total,
        payment_method
      });

      return saleId;
    });
  },

  async getFinancialReport(start: string, end: string) {
    const sales = await db.sales
      .filter(s => s.date.split('T')[0] >= start && s.date.split('T')[0] <= end)
      .toArray();

    // Agrupar manualmente (como o SQL GROUP BY)
    const groups: Record<string, any> = {};
    
    sales.forEach(s => {
      const key = `${s.document_type}-${s.payment_method}`;
      if (!groups[key]) {
        groups[key] = {
          document_type: s.document_type,
          payment_method: s.payment_method,
          total_faturado: 0,
          total_vendas: 0
        };
      }
      groups[key].total_faturado += s.total;
      groups[key].total_vendas += 1;
    });

    return Object.values(groups);
  },

  async getStockAlerts() {
    return await db.products
      .filter(p => p.stock_current <= p.stock_min)
      .toArray();
  }
};
