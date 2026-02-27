import React, { useState, useEffect } from 'react';
import { 
  Search, 
  ShoppingCart, 
  Package, 
  BarChart3, 
  Plus, 
  Printer, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2,
  X,
  User,
  CreditCard,
  Banknote,
  QrCode,
  ArrowRightLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, ProductService, SaleService, type Product } from './services/db';

// --- Types ---
interface CartItem extends Product {
  quantity: number;
}

interface ReportData {
  document_type: string;
  payment_method: string;
  total_faturado: number;
  total_vendas: number;
}

// --- Components ---

export default function App() {
  const [view, setView] = useState<'pdv' | 'inventory' | 'reports'>('pdv');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState('dinheiro');
  const [docType, setDocType] = useState<'recibo' | 'nota'>('recibo');
  const [clientName, setClientName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastSaleId, setLastSaleId] = useState<number | null>(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async (query = '') => {
    const data = await ProductService.getAll(query);
    setProducts(data);
  };

  const addToCart = (product: Product) => {
    if (product.stock_current <= 0) {
      alert("Produto sem estoque!");
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeFromCart = (id: number) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const total = cart.reduce((acc, item) => acc + (item.sale_price * item.quantity), 0);

  const finalizeSale = async () => {
    if (cart.length === 0) return;
    setIsProcessing(true);
    try {
      const saleId = await SaleService.createSale({
        seller: 'Operador Padrão',
        client: clientName || 'Consumidor Final',
        items: cart,
        document_type: docType,
        payment_method: paymentMethod,
        total
      });
      
      setLastSaleId(saleId);
      setTimeout(() => {
        window.print();
        setCart([]);
        setClientName('');
        setLastSaleId(null);
        fetchProducts();
      }, 500);
    } catch (error) {
      console.error(error);
      alert("Erro ao processar venda");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="bg-zinc-900 text-white p-4 flex items-center justify-between no-print">
        <div className="flex items-center gap-2">
          <div className="bg-emerald-500 p-1.5 rounded-lg">
            <ShoppingCart size={20} className="text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight">GestãoPro <span className="text-emerald-400">PDV</span></span>
        </div>
        <div className="flex gap-4">
          <NavButton active={view === 'pdv'} onClick={() => setView('pdv')} icon={<ShoppingCart size={18} />} label="Vendas" />
          <NavButton active={view === 'inventory'} onClick={() => setView('inventory')} icon={<Package size={18} />} label="Estoque" />
          <NavButton active={view === 'reports'} onClick={() => setView('reports')} icon={<BarChart3 size={18} />} label="Relatórios" />
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden no-print">
        {view === 'pdv' && (
          <PDVView 
            products={products} 
            cart={cart} 
            addToCart={addToCart} 
            removeFromCart={removeFromCart}
            total={total}
            onSearch={fetchProducts}
            onFinalize={finalizeSale}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            docType={docType}
            setDocType={setDocType}
            clientName={clientName}
            setClientName={setClientName}
            isProcessing={isProcessing}
          />
        )}
        {view === 'inventory' && <InventoryView onUpdate={fetchProducts} />}
        {view === 'reports' && <ReportsView />}
      </main>

      {/* Print Templates */}
      <div className="print-only">
        {docType === 'recibo' ? (
          <ReciboTemplate id={lastSaleId} client={clientName} items={cart} total={total} payment={paymentMethod} />
        ) : (
          <NotaTemplate id={lastSaleId} client={clientName} items={cart} total={total} payment={paymentMethod} />
        )}
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${active ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
    >
      {icon}
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

// --- Views ---

function PDVView({ 
  products, cart, addToCart, removeFromCart, total, onSearch, onFinalize,
  paymentMethod, setPaymentMethod, docType, setDocType, clientName, setClientName, isProcessing
}: any) {
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(query);
  };

  return (
    <div className="h-full flex">
      {/* Product Selection */}
      <div className="flex-1 p-6 border-r border-zinc-200 overflow-y-auto">
        <form onSubmit={handleSearch} className="mb-6 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input 
            type="text" 
            placeholder="Buscar por código ou descrição (Enter)..." 
            className="w-full pl-10 pr-4 py-3 bg-white border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all shadow-sm"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onSearch(e.target.value);
            }}
          />
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p: Product) => (
            <button 
              key={p.id}
              onClick={() => addToCart(p)}
              className="group bg-white p-4 rounded-xl border border-zinc-200 hover:border-emerald-500 hover:shadow-md transition-all text-left relative overflow-hidden"
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">{p.code}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.stock_current <= p.stock_min ? 'bg-red-100 text-red-600' : 'bg-zinc-100 text-zinc-600'}`}>
                  Estoque: {p.stock_current}
                </span>
              </div>
              <h3 className="font-semibold text-zinc-800 mb-1 group-hover:text-emerald-600 transition-colors">{p.description}</h3>
              <p className="text-lg font-bold text-zinc-900">R$ {p.sale_price.toFixed(2)}</p>
              <div className="absolute right-0 bottom-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Plus size={24} className="text-emerald-500" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Cart & Checkout */}
      <div className="w-96 bg-zinc-50 flex flex-col shadow-inner">
        <div className="p-4 border-b border-zinc-200 bg-white">
          <h2 className="font-bold flex items-center gap-2 text-zinc-800">
            <ShoppingCart size={18} /> Carrinho
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-400 opacity-50">
              <ShoppingCart size={48} className="mb-2" />
              <p>Carrinho vazio</p>
            </div>
          ) : (
            cart.map((item: CartItem) => (
              <div key={item.id} className="bg-white p-3 rounded-lg border border-zinc-200 flex justify-between items-center shadow-sm">
                <div>
                  <h4 className="text-sm font-semibold text-zinc-800">{item.description}</h4>
                  <p className="text-xs text-zinc-500">{item.quantity}x R$ {item.sale_price.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-zinc-900">R$ {(item.quantity * item.sale_price).toFixed(2)}</span>
                  <button onClick={() => removeFromCart(item.id)} className="text-zinc-300 hover:text-red-500 transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 bg-white border-t border-zinc-200 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
              <User size={16} className="text-zinc-400" />
              <input 
                type="text" 
                placeholder="Cliente (opcional)" 
                className="bg-transparent text-sm outline-none w-full"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => setDocType('recibo')}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg border text-xs font-bold transition-all ${docType === 'recibo' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-50'}`}
              >
                <Printer size={14} /> RECIBO (80mm)
              </button>
              <button 
                onClick={() => setDocType('nota')}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg border text-xs font-bold transition-all ${docType === 'nota' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-50'}`}
              >
                <Printer size={14} /> NOTA (A4)
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <PaymentBtn active={paymentMethod === 'dinheiro'} onClick={() => setPaymentMethod('dinheiro')} icon={<Banknote size={14} />} label="Dinheiro" />
              <PaymentBtn active={paymentMethod === 'pix'} onClick={() => setPaymentMethod('pix')} icon={<QrCode size={14} />} label="PIX" />
              <PaymentBtn active={paymentMethod === 'cartao'} onClick={() => setPaymentMethod('cartao')} icon={<CreditCard size={14} />} label="Cartão" />
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100">
            <div className="flex justify-between items-end mb-4">
              <span className="text-zinc-500 font-medium">Total</span>
              <span className="text-3xl font-black text-zinc-900 tracking-tighter">R$ {total.toFixed(2)}</span>
            </div>
            <button 
              onClick={onFinalize}
              disabled={cart.length === 0 || isProcessing}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-zinc-300 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2"
            >
              {isProcessing ? "Processando..." : (
                <>
                  <CheckCircle2 size={20} /> FINALIZAR VENDA
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PaymentBtn({ active, onClick, icon, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1 py-2 rounded-lg border transition-all ${active ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-zinc-200 text-zinc-500 hover:bg-zinc-50'}`}
    >
      {icon}
      <span className="text-[10px] font-bold uppercase tracking-tighter">{label}</span>
    </button>
  );
}

function InventoryView({ onUpdate }: { onUpdate: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ code: '', description: '', sale_price: 0, stock_current: 0, stock_min: 0 });

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    const data = await ProductService.getAll();
    setProducts(data);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await ProductService.create(newProduct);
    setShowModal(false);
    setNewProduct({ code: '', description: '', sale_price: 0, stock_current: 0, stock_min: 0 });
    fetchInventory();
    onUpdate();
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Controle de Estoque</h1>
          <p className="text-zinc-500">Gerencie seus produtos e níveis de estoque</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-zinc-900 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-200"
        >
          <Plus size={20} /> NOVO PRODUTO
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-50 border-b border-zinc-200">
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-widest">Código</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-widest">Descrição</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-widest text-right">Preço</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-widest text-center">Estoque</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-widest text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {products.map(p => (
              <tr key={p.id} className="hover:bg-zinc-50 transition-colors">
                <td className="px-6 py-4 font-mono text-sm text-zinc-500">{p.code}</td>
                <td className="px-6 py-4 font-semibold text-zinc-800">{p.description}</td>
                <td className="px-6 py-4 text-right font-bold text-zinc-900">R$ {p.sale_price.toFixed(2)}</td>
                <td className="px-6 py-4 text-center">
                  <span className={`font-bold ${p.stock_current <= p.stock_min ? 'text-red-600' : 'text-zinc-900'}`}>
                    {p.stock_current}
                  </span>
                  <span className="text-xs text-zinc-400 ml-1">/ {p.stock_min}</span>
                </td>
                <td className="px-6 py-4 text-center">
                  {p.stock_current <= p.stock_min ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold">
                      <AlertTriangle size={12} /> ESTOQUE BAIXO
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 size={12} /> NORMAL
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-zinc-100 flex justify-between items-center bg-zinc-50">
                <h2 className="font-bold text-zinc-800">Cadastrar Novo Produto</h2>
                <button onClick={() => setShowModal(false)} className="text-zinc-400 hover:text-zinc-600"><X size={20} /></button>
              </div>
              <form onSubmit={handleCreate} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase">Código</label>
                    <input required type="text" className="w-full p-2.5 border border-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" value={newProduct.code} onChange={e => setNewProduct({...newProduct, code: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase">Preço Venda</label>
                    <input required type="number" step="0.01" className="w-full p-2.5 border border-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" value={newProduct.sale_price} onChange={e => setNewProduct({...newProduct, sale_price: parseFloat(e.target.value)})} />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-500 uppercase">Descrição</label>
                  <input required type="text" className="w-full p-2.5 border border-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase">Estoque Atual</label>
                    <input required type="number" className="w-full p-2.5 border border-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" value={newProduct.stock_current} onChange={e => setNewProduct({...newProduct, stock_current: parseInt(e.target.value)})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-zinc-500 uppercase">Estoque Mínimo</label>
                    <input required type="number" className="w-full p-2.5 border border-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" value={newProduct.stock_min} onChange={e => setNewProduct({...newProduct, stock_min: parseInt(e.target.value)})} />
                  </div>
                </div>
                <button type="submit" className="w-full bg-zinc-900 text-white py-3 rounded-xl font-bold mt-4 hover:bg-zinc-800 transition-all">SALVAR PRODUTO</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ReportsView() {
  const [reports, setReports] = useState<ReportData[]>([]);
  const [alerts, setAlerts] = useState<Product[]>([]);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    fetchReports(today, today);
    fetchAlerts();
  }, []);

  const fetchReports = async (start: string, end: string) => {
    const data = await SaleService.getFinancialReport(start, end);
    setReports(data as any);
  };

  const fetchAlerts = async () => {
    const data = await SaleService.getStockAlerts();
    setAlerts(data);
  };

  const totalFaturado = reports.reduce((acc, r) => acc + r.total_faturado, 0);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Relatórios e Insights</h1>
        <p className="text-zinc-500">Acompanhe o desempenho do seu negócio hoje</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Total Faturado" value={`R$ ${totalFaturado.toFixed(2)}`} icon={<Banknote className="text-emerald-500" />} />
        <StatCard title="Vendas Realizadas" value={reports.reduce((acc, r) => acc + r.total_vendas, 0).toString()} icon={<ShoppingCart className="text-blue-500" />} />
        <StatCard title="Alertas de Estoque" value={alerts.length.toString()} icon={<AlertTriangle className="text-amber-500" />} color={alerts.length > 0 ? 'text-red-600' : 'text-zinc-900'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <h3 className="font-bold text-zinc-800 mb-4 flex items-center gap-2">
            <ArrowRightLeft size={18} /> Comparativo por Documento
          </h3>
          <div className="space-y-4">
            {['recibo', 'nota'].map(type => {
              const data = reports.filter(r => r.document_type === type);
              const total = data.reduce((acc, r) => acc + r.total_faturado, 0);
              return (
                <div key={type} className="flex justify-between items-center p-4 bg-zinc-50 rounded-xl border border-zinc-100">
                  <span className="font-bold uppercase text-xs text-zinc-500 tracking-widest">{type}</span>
                  <span className="font-black text-zinc-900">R$ {total.toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <h3 className="font-bold text-zinc-800 mb-4 flex items-center gap-2 text-red-600">
            <AlertTriangle size={18} /> Produtos Críticos (Reposição)
          </h3>
          <div className="space-y-2">
            {alerts.length === 0 ? (
              <p className="text-zinc-400 text-sm italic">Nenhum alerta no momento.</p>
            ) : (
              alerts.map(p => (
                <div key={p.id} className="flex justify-between items-center p-3 border-b border-zinc-100 last:border-0">
                  <span className="text-sm font-semibold text-zinc-700">{p.description}</span>
                  <span className="text-xs font-bold px-2 py-1 bg-red-50 text-red-600 rounded-lg">Estoque: {p.stock_current}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color = 'text-zinc-900' }: any) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-4">
      <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100">{icon}</div>
      <div>
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{title}</p>
        <p className={`text-2xl font-black ${color}`}>{value}</p>
      </div>
    </div>
  );
}

// --- Print Templates ---

function ReciboTemplate({ id, client, items, total, payment }: any) {
  return (
    <div className="receipt-80mm">
      <div className="text-center border-b border-dashed border-zinc-400 pb-2 mb-2">
        <h2 className="font-bold text-lg uppercase">GestãoPro PDV</h2>
        <p className="text-[10px]">Rua do Comércio, 123 - Centro</p>
        <p className="text-[10px]">CNPJ: 00.000.000/0001-00</p>
      </div>
      
      <div className="mb-2 text-[10px]">
        <p>VENDA: #{id}</p>
        <p>DATA: {new Date().toLocaleString()}</p>
        <p>CLIENTE: {client || 'CONSUMIDOR FINAL'}</p>
      </div>

      <div className="border-b border-dashed border-zinc-400 mb-2">
        <table className="w-full text-[10px]">
          <thead>
            <tr className="text-left">
              <th>ITEM</th>
              <th className="text-center">QTD</th>
              <th className="text-right">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: any) => (
              <tr key={item.id}>
                <td>{item.description.substring(0, 15)}</td>
                <td className="text-center">{item.quantity}</td>
                <td className="text-right">{(item.quantity * item.sale_price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-right font-bold mb-4">
        <p>TOTAL: R$ {total.toFixed(2)}</p>
        <p className="text-[10px] uppercase">PAGTO: {payment}</p>
      </div>

      <div className="text-center text-[10px] italic">
        <p>Obrigado pela preferência!</p>
        <p>Este documento não possui valor fiscal.</p>
      </div>
    </div>
  );
}

function NotaTemplate({ id, client, items, total, payment }: any) {
  return (
    <div className="danfe-a4">
      <div className="border-2 border-zinc-900 p-6 mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black uppercase">GestãoPro PDV</h1>
          <p className="text-sm">Sistemas de Gestão Integrada</p>
        </div>
        <div className="text-right">
          <h2 className="text-xl font-bold">DANFE SIMPLIFICADO</h2>
          <p className="text-sm">Documento Auxiliar de Nota Fiscal</p>
          <p className="text-lg font-mono font-bold">Nº {id}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8 mb-8">
        <div className="border border-zinc-300 p-4 rounded-lg">
          <h3 className="text-xs font-bold text-zinc-500 uppercase mb-2">Emitente</h3>
          <p className="font-bold">GESTAOPRO SOLUCOES LTDA</p>
          <p className="text-sm">CNPJ: 00.000.000/0001-00</p>
          <p className="text-sm">Rua do Comércio, 123 - Centro</p>
        </div>
        <div className="border border-zinc-300 p-4 rounded-lg">
          <h3 className="text-xs font-bold text-zinc-500 uppercase mb-2">Destinatário</h3>
          <p className="font-bold">{client || 'CONSUMIDOR FINAL'}</p>
          <p className="text-sm">Data de Emissão: {new Date().toLocaleDateString()}</p>
        </div>
      </div>

      <table className="w-full border-collapse mb-8">
        <thead>
          <tr className="bg-zinc-100 border-y border-zinc-300">
            <th className="p-2 text-left text-xs font-bold">CÓDIGO</th>
            <th className="p-2 text-left text-xs font-bold">DESCRIÇÃO</th>
            <th className="p-2 text-center text-xs font-bold">QTD</th>
            <th className="p-2 text-right text-xs font-bold">V. UNIT</th>
            <th className="p-2 text-right text-xs font-bold">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item: any) => (
            <tr key={item.id} className="border-b border-zinc-200">
              <td className="p-2 text-sm font-mono">{item.code}</td>
              <td className="p-2 text-sm">{item.description}</td>
              <td className="p-2 text-center text-sm">{item.quantity}</td>
              <td className="p-2 text-right text-sm">{item.sale_price.toFixed(2)}</td>
              <td className="p-2 text-right text-sm font-bold">{(item.quantity * item.sale_price).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-64 border-2 border-zinc-900 p-4">
          <div className="flex justify-between mb-2">
            <span className="text-sm">Subtotal:</span>
            <span className="text-sm">R$ {total.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-black text-xl border-t border-zinc-900 pt-2">
            <span>TOTAL:</span>
            <span>R$ {total.toFixed(2)}</span>
          </div>
          <p className="text-[10px] mt-4 uppercase text-zinc-500">FORMA DE PAGAMENTO: {payment}</p>
        </div>
      </div>

      <div className="mt-auto pt-16 text-[10px] text-zinc-400 text-center">
        <p>Este documento é uma representação gráfica de uma operação interna.</p>
        <p>Gerado por GestãoPro PDV em {new Date().toLocaleString()}</p>
      </div>
    </div>
  );
}
