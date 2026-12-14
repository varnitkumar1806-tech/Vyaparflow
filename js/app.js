// VyaparFlow Application Core Logic

// State management loaded from LocalStorage or Data defaults
let products = JSON.parse(localStorage.getItem('vyapar_products')) || INITIAL_PRODUCTS;
let customers = JSON.parse(localStorage.getItem('vyapar_customers')) || INITIAL_CUSTOMERS;
let transactions = JSON.parse(localStorage.getItem('vyapar_transactions')) || INITIAL_TRANSACTIONS;
let barcodeMap = JSON.parse(localStorage.getItem('vyapar_barcode_map')) || {};
let lastInvoiceData = null;
// Firebase Configuration (Paste your keys from Firebase Console)
const firebaseConfig = {
  apiKey: "AIzaSyCfUR6OXxgLRw3V1Dpb_yaCx51Ioj8is9Y",
  authDomain: "vyaparflow-cc816.firebaseapp.com",
  projectId: "vyaparflow-cc816",
  storageBucket: "vyaparflow-cc816.firebasestorage.app",
  messagingSenderId: "32895913272",
  appId: "1:32895913272:web:e5358efb6255abcc5d85cd",
  measurementId: "G-FVMXJJVLHV"
};

if (!firebase.apps.length && firebaseConfig.apiKey !== "YOUR_API_KEY") {
  firebase.initializeApp(firebaseConfig);
}
const auth = firebase.apps.length ? firebase.auth() : null;
const db = firebase.apps.length ? firebase.firestore() : null;

let currentUser = null;
let shopProfile = JSON.parse(localStorage.getItem('vyapar_shop_profile')) || {
  shopName: "VYAPARFLOW MART",
  address: "Azamgarh, UP - 276001",
  phone: "",
  upiId: "vyaparflow@okaxis"
};
let cart = [];
let selectedCategoryId = 'All';
let selectedCustomerId = customers[0]?.id || null;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  renderCategoryPills();
  renderCatalog();
  renderCart();
  populateCartCustomerDropdown();
  renderKhataCustomers();
  renderSelectedCustomerLedger();
  renderInventoryTable();
  updateAnalytics();
  initAnalyticsCharts();
});
if (typeof initRemoteScannerCheck === 'function') initRemoteScannerCheck();

// Save State
// Save State (LocalStorage + Cloud Firestore Sync when logged in)
function saveState() {
  localStorage.setItem('vyapar_products', JSON.stringify(products));
  localStorage.setItem('vyapar_customers', JSON.stringify(customers));
  localStorage.setItem('vyapar_transactions', JSON.stringify(transactions));
  localStorage.setItem('vyapar_barcode_map', JSON.stringify(barcodeMap));
  localStorage.setItem('vyapar_shop_profile', JSON.stringify(shopProfile));

  if (db && currentUser) {
    db.collection('shops').doc(currentUser.uid).set({
      shopProfile,
      products,
      customers,
      transactions,
      barcodeMap,
      updatedAt: new Date().toISOString()
    }, { merge: true }).catch(err => console.error("Cloud sync error:", err));
  }
}

// Tab Switching
function switchTab(tabId, el) {
  document.querySelectorAll('.tab-pane').forEach(tab => tab.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  
  document.getElementById(tabId).classList.add('active');
  if (el) el.classList.add('active');

  if (tabId === 'analyticsTab') {
    updateAnalytics();
  }
}

// Toast Helper
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.innerText = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// ----------------------------------------------------
// POS & CATALOG FUNCTIONS
// ----------------------------------------------------
function renderCategoryPills() {
  const categories = ['All', ...new Set(products.map(p => p.category))];
  const pillsContainer = document.getElementById('categoryPills');
  pillsContainer.innerHTML = categories.map(cat => `
    <button class="pill-btn ${selectedCategoryId === cat ? 'active' : ''}" onclick="filterCategory('${cat}', this)">
      ${cat}
    </button>
  `).join('');
}

function filterCategory(cat, btn) {
  selectedCategoryId = cat;
  document.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderCatalog();
}

function renderCatalog() {
  const query = document.getElementById('posSearchInput').value.toLowerCase();
  const catalogGrid = document.getElementById('catalogGrid');

  const filtered = products.filter(p => {
    const matchesCat = selectedCategoryId === 'All' || p.category === selectedCategoryId;
    const matchesSearch = p.name.toLowerCase().includes(query) || p.id.toLowerCase().includes(query);
    return matchesCat && matchesSearch;
  });

  if (filtered.length === 0) {
    catalogGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;">No items match your query</div>`;
    return;
  }

  catalogGrid.innerHTML = filtered.map(item => {
    let stockClass = 'in-stock';
    let stockLabel = `${item.stock} in stock`;
    if (item.stock <= 0) {
      stockClass = 'out-of-stock';
      stockLabel = 'Out of Stock';
    } else if (item.stock <= 10) {
      stockClass = 'low-stock';
      stockLabel = `Low (${item.stock})`;
    }

    return `
      <div class="product-card" onclick="addToCart('${item.id}')">
        <div>
          <span class="prod-category">${item.category}</span>
          <h4 class="prod-title">${item.name}</h4>
          <span class="text-muted" style="font-size:0.8rem;">${item.unit}</span>
        </div>
        <div class="prod-footer">
          <span class="prod-price">₹${item.price}</span>
          <span class="prod-stock ${stockClass}">${stockLabel}</span>
        </div>
      </div>
    `;
  }).join('');
}

function addToCart(productId) {
  const product = products.find(p => p.id === productId);
  if (!product) return;

  if (product.stock <= 0) {
    showToast("Product is out of stock!");
    return;
  }

  const existing = cart.find(c => c.id === productId);
  if (existing) {
    if (existing.qty + 1 > product.stock) {
      showToast("Cannot add more than available inventory!");
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }

  renderCart();
}

function updateCartQty(productId, delta) {
  const cartItem = cart.find(c => c.id === productId);
  const product = products.find(p => p.id === productId);
  if (!cartItem) return;

  const newQty = cartItem.qty + delta;
  if (newQty <= 0) {
    cart = cart.filter(c => c.id !== productId);
  } else if (newQty > product.stock) {
    showToast("Stock limit reached!");
    return;
  } else {
    cartItem.qty = newQty;
  }

  renderCart();
}

function clearCart() {
  cart = [];
  renderCart();
}

function renderCart() {
  const cartContainer = document.getElementById('cartItemsList');
  if (cart.length === 0) {
    cartContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); margin: auto;">Cart is empty. Click items to bill.</div>`;
    calculateCartTotal();
    return;
  }

  cartContainer.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${item.name}</h4>
        <span>₹${item.price} x ${item.qty} = ₹${item.price * item.qty}</span>
      </div>
      <div class="cart-qty-ctrls">
        <button class="qty-btn" onclick="updateCartQty('${item.id}', -1)">-</button>
        <span style="font-weight: 600; min-width: 20px; text-align: center;">${item.qty}</span>
        <button class="qty-btn" onclick="updateCartQty('${item.id}', 1)">+</button>
      </div>
    </div>
  `).join('');

  calculateCartTotal();
}

function calculateCartTotal() {
  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const tax = subtotal * 0.05; // 5% GST
  const discount = Number(document.getElementById('discountInput')?.value) || 0;
  const grandTotal = Math.max(0, (subtotal + tax) - discount);

  document.getElementById('summarySubtotal').innerText = `₹${subtotal.toFixed(2)}`;
  document.getElementById('summaryTax').innerText = `₹${tax.toFixed(2)}`;
  document.getElementById('summaryTotal').innerText = `₹${grandTotal.toFixed(2)}`;
  if (typeof calculateCashChange === 'function') calculateCashChange(grandTotal);

  return { subtotal, tax, discount, grandTotal };
}

function populateCartCustomerDropdown() {
  const select = document.getElementById('cartCustomerSelect');
  select.innerHTML = `<option value="">Walk-in Customer (Cash/UPI)</option>` +
    customers.map(c => `<option value="${c.id}">${c.name} (${c.phone})</option>`).join('');
}

// Checkout Processing
function processCheckout(mode) {
  if (cart.length === 0) {
    showToast("Cart is empty!");
    return;
  }

  const { subtotal, tax, discount, grandTotal } = calculateCartTotal();
  const customerId = document.getElementById('cartCustomerSelect').value;
  const customer = customers.find(c => c.id === customerId);

  if (mode === 'Credit' && !customer) {
    showToast("Please select a registered customer to add to Khata / Udhaar!");
    return;
  }

  // Deduct inventory
  cart.forEach(item => {
    const prod = products.find(p => p.id === item.id);
    if (prod) prod.stock -= item.qty;
  });

  const invoiceId = `INV-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toLocaleString();

  // Record transaction
  transactions.unshift({
    id: invoiceId,
    date: now,
    customerName: customer ? customer.name : 'Walk-in',
    amount: Math.round(grandTotal),
    paymentMode: mode
  });

  // If Credit / Khata, update ledger
  if (mode === 'Credit' && customer) {
    customer.balance += Math.round(grandTotal);
    customer.ledger.push({
      id: `TX-${Date.now()}`,
      date: now,
      type: "DEBIT",
      desc: `Bill ${invoiceId} (${cart.map(c => c.name).join(', ')})`,
      amount: Math.round(grandTotal),
      runningBal: customer.balance
    });
  }

  saveState();
  renderCatalog();
  renderInventoryTable();
  renderKhataCustomers();
  if (selectedCustomerId === customerId) renderSelectedCustomerLedger();

  generatePrintableInvoice(invoiceId, now, customer ? customer.name : 'Walk-in', cart, subtotal, tax, discount, grandTotal, mode);
  
  cart = [];
  renderCart();
  openModal('invoiceModal');
  showToast(`Bill ${invoiceId} processed successfully!`);
}

function generatePrintableInvoice(id, date, custName, items, sub, tax, disc, total, mode) {
  lastInvoiceData = { id, date, custName, items: [...items], sub, tax, disc, total, mode };
  const container = document.getElementById('printableInvoiceArea');
  container.innerHTML = `
    <div class="receipt-title">
      <h2>${shopProfile.shopName || 'VYAPARFLOW MART'}</h2>
      <p>${shopProfile.address || 'Azamgarh, UP - 276001'}</p>
      ${shopProfile.phone ? `<p>Ph: ${shopProfile.phone}</p>` : ''}
    </div>
    <div style="margin: 10px 0; font-size: 0.85rem;">
      <div><strong>Invoice:</strong> ${id}</div>
      <div><strong>Date:</strong> ${date}</div>
      <div><strong>Customer:</strong> ${custName}</div>
      <div><strong>Payment Mode:</strong> ${mode}</div>
    </div>
    <div class="receipt-divider"></div>
    <table class="receipt-items-table">
      <thead>
        <tr><th>Item</th><th>Qty</th><th>Rate</th><th style="text-align:right;">Amt</th></tr>
      </thead>
      <tbody>
        ${items.map(i => `
          <tr>
            <td>${i.name}</td>
            <td>${i.qty}</td>
            <td>₹${i.price}</td>
            <td style="text-align:right;">₹${i.qty * i.price}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div class="receipt-divider"></div>
    <div style="font-size:0.85rem; line-height: 1.6;">
      <div class="flex-between"><span>Subtotal:</span><span>₹${sub.toFixed(2)}</span></div>
      <div class="flex-between"><span>GST (5%):</span><span>₹${tax.toFixed(2)}</span></div>
      <div class="flex-between"><span>Discount:</span><span>-₹${disc.toFixed(2)}</span></div>
      <div class="flex-between" style="font-size: 1.1rem; font-weight:bold; margin-top: 6px;">
        <span>Grand Total:</span><span>₹${total.toFixed(2)}</span>
      </div>
    </div>
    <div class="receipt-divider"></div>
    <p style="text-align:center; font-size:0.8rem; margin-top: 10px;">Thank you for shopping with us!</p>
  `;
}

// UPI Modal
function openUpiModal() {
  if (cart.length === 0) {
    showToast("Cart is empty!");
    return;
  }
  const { grandTotal } = calculateCartTotal();
  const upiId = shopProfile.upiId || "vyaparflow@okaxis";
  const payeeName = shopProfile.shopName || "VyaparFlowMart";
  const upiPayUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${grandTotal.toFixed(2)}&cu=INR`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiPayUrl)}`;

  document.getElementById('upiQrImage').src = qrUrl;
  document.getElementById('upiPayableAmount').innerText = `₹${grandTotal.toFixed(2)}`;
  openModal('upiModal');
}

function confirmUpiPayment() {
  closeModal('upiModal');
  processCheckout('UPI');
}

// ----------------------------------------------------
// DIGITAL KHATA LEDGER
// ----------------------------------------------------
function renderKhataCustomers() {
  const query = document.getElementById('khataSearchInput')?.value.toLowerCase() || '';
  const container = document.getElementById('customerListContainer');
  
  const filtered = customers.filter(c => 
    c.name.toLowerCase().includes(query) || c.phone.includes(query)
  );

  container.innerHTML = filtered.map(c => `
    <div class="customer-item ${selectedCustomerId === c.id ? 'active' : ''}" onclick="selectKhataCustomer('${c.id}')">
      <div>
        <div class="customer-name">${c.name}</div>
        <div class="customer-phone">${c.phone}</div>
      </div>
      <div class="cust-balance ${c.balance > 0 ? 'balance-due' : 'balance-cleared'}">
        ₹${c.balance}
        <div style="font-size:0.7rem; font-weight: normal;">${c.balance > 0 ? 'Due' : 'Clear'}</div>
      </div>
    </div>
  `).join('');
}

function selectKhataCustomer(custId) {
  selectedCustomerId = custId;
  renderKhataCustomers();
  renderSelectedCustomerLedger();
}

function renderSelectedCustomerLedger() {
  const panel = document.getElementById('khataDetailsPanel');
  const cust = customers.find(c => c.id === selectedCustomerId);

  if (!cust) {
    panel.innerHTML = `<div style="text-align:center; color: var(--text-muted); margin: auto;">Select a customer to view ledger history</div>`;
    return;
  }

  panel.innerHTML = `
    <div class="khata-header-card">
      <div>
        <h2>${cust.name}</h2>
        <span class="text-muted"><i class="fa-solid fa-phone"></i> ${cust.phone}</span>
      </div>
      <div class="text-center">
        <span class="text-muted" style="font-size:0.85rem;">Current Pending Udhaar</span>
        <h1 class="${cust.balance > 0 ? 'text-red' : 'text-green'}">₹${cust.balance}</h1>
      </div>
      <div class="khata-quick-actions">
        <button class="btn btn-danger btn-sm" onclick="openKhataEntryModal('${cust.id}', 'DEBIT')">
          <i class="fa-solid fa-plus"></i> Give Udhaar (-)
        </button>
        <button class="btn btn-success btn-sm" onclick="openKhataEntryModal('${cust.id}', 'CREDIT')">
          <i class="fa-solid fa-check"></i> Receive Jama (+)
        </button>
        <button class="btn btn-secondary btn-sm" onclick="sendWhatsAppReminder('${cust.id}')">
          <i class="fa-brands fa-whatsapp text-green"></i> Reminder
        </button>
      </div>
    </div>

    <div>
      <h3>Transaction Timeline</h3>
      <div class="table-responsive mt-3">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Details / Note</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            ${cust.ledger.slice().reverse().map(l => `
              <tr>
                <td>${l.date}</td>
                <td>${l.desc}</td>
                <td>
                  <span class="prod-stock ${l.type === 'DEBIT' ? 'out-of-stock' : 'in-stock'}">
                    ${l.type === 'DEBIT' ? 'Given (Udhaar)' : 'Received (Jama)'}
                  </span>
                </td>
                <td style="font-weight: 600;">₹${l.amount}</td>
                <td style="font-weight: 700;">₹${l.runningBal}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openKhataEntryModal(custId, type) {
  document.getElementById('entryCustomerId').value = custId;
  document.getElementById('entryType').value = type;
  document.getElementById('khataEntryTitle').innerText = type === 'DEBIT' ? 'Give Credit / Udhaar Entry' : 'Receive Payment / Jama Entry';
  document.getElementById('entryAmount').value = '';
  document.getElementById('entryDescription').value = '';
  openModal('khataEntryModal');
}

function handleSaveKhataEntry(e) {
  e.preventDefault();
  const custId = document.getElementById('entryCustomerId').value;
  const type = document.getElementById('entryType').value;
  const amount = Number(document.getElementById('entryAmount').value);
  const desc = document.getElementById('entryDescription').value;

  const customer = customers.find(c => c.id === custId);
  if (!customer) return;

  if (type === 'DEBIT') {
    customer.balance += amount;
  } else {
    customer.balance = Math.max(0, customer.balance - amount);
  }

  customer.ledger.push({
    id: `TX-${Date.now()}`,
    date: new Date().toLocaleString(),
    type: type,
    desc: desc,
    amount: amount,
    runningBal: customer.balance
  });

  saveState();
  closeModal('khataEntryModal');
  renderKhataCustomers();
  renderSelectedCustomerLedger();
  updateAnalytics();
  showToast("Ledger entry saved!");
}

function sendWhatsAppReminder(custId) {
  const cust = customers.find(c => c.id === custId);
  if (!cust) return;

  if (cust.balance <= 0) {
    showToast("Customer has no pending balance!");
    return;
  }

  const message = `Namaste ${cust.name} ji, this is a reminder from VyaparFlow Mart. Your pending grocery store balance is Rs. ${cust.balance}. Please clear it at your convenience. Thank you!`;
  const url = `https://wa.me/91${cust.phone}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

function openAddCustomerModal() {
  document.getElementById('addCustomerForm').reset();
  openModal('addCustomerModal');
}

function handleCreateCustomer(e) {
  e.preventDefault();
  const name = document.getElementById('newCustName').value.trim();
  const phone = document.getElementById('newCustPhone').value.trim();
  const balance = Number(document.getElementById('newCustBalance').value) || 0;

  const newCust = {
    id: `CUST-${Date.now().toString().slice(-4)}`,
    name,
    phone,
    balance,
    ledger: balance > 0 ? [{
      id: `TX-${Date.now()}`,
      date: new Date().toLocaleString(),
      type: "DEBIT",
      desc: "Opening Balance",
      amount: balance,
      runningBal: balance
    }] : []
  };

  customers.push(newCust);
  saveState();
  closeModal('addCustomerModal');
  populateCartCustomerDropdown();
  renderKhataCustomers();
  selectKhataCustomer(newCust.id);
  showToast(`Customer ${name} registered!`);
}

// ----------------------------------------------------
// INVENTORY FUNCTIONS
// ----------------------------------------------------
function renderInventoryTable() {
  const query = document.getElementById('inventorySearchInput')?.value.toLowerCase() || '';
  const tbody = document.getElementById('inventoryTableBody');

  const filtered = products.filter(p => 
    p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query) || p.id.toLowerCase().includes(query)
  );

  tbody.innerHTML = filtered.map(p => {
    let statusBadge = `<span class="prod-stock in-stock">Good</span>`;
    if (p.stock <= 0) statusBadge = `<span class="prod-stock out-of-stock">Out of Stock</span>`;
    else if (p.stock <= 10) statusBadge = `<span class="prod-stock low-stock">Low Stock</span>`;

    return `
      <tr>
        <td><strong>${p.id}</strong></td>
        <td>${p.name}</td>
        <td>${p.category}</td>
        <td>${p.unit}</td>
        <td>₹${p.price}</td>
        <td><strong>${p.stock}</strong></td>
        <td>${statusBadge}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="quickRestock('${p.id}', 10)">+10 Restock</button>
        </td>
      </tr>
    `;
  }).join('');
}

function quickRestock(prodId, count) {
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;
  prod.stock += count;
  saveState();
  renderInventoryTable();
  renderCatalog();
  updateAnalytics();
  showToast(`Added ${count} units to ${prod.name}`);
}

function openAddProductModal() {
  document.getElementById('addProductForm').reset();
  openModal('addProductModal');
}

function handleCreateProduct(e) {
  e.preventDefault();
  const name = document.getElementById('newProdName').value.trim();
  const category = document.getElementById('newProdCategory').value.trim();
  const unit = document.getElementById('newProdUnit').value.trim();
  const price = Number(document.getElementById('newProdPrice').value);
  const stock = Number(document.getElementById('newProdStock').value);

  const newProd = {
    id: `P${Math.floor(100 + Math.random() * 900)}`,
    name,
    category,
    unit,
    price,
    stock
  };

  products.push(newProd);
  saveState();
  closeModal('addProductModal');
  renderCategoryPills();
  renderCatalog();
  renderInventoryTable();
  updateAnalytics();
  showToast(`Product ${name} created!`);
}

// ----------------------------------------------------
// ANALYTICS & CHARTS
// ----------------------------------------------------
let salesChartInstance = null;
let paymentModeChartInstance = null;

function updateAnalytics() {
  const totalRev = transactions.reduce((acc, t) => acc + t.amount, 0);
  const totalUdhaar = customers.reduce((acc, c) => acc + c.balance, 0);
  const lowStock = products.filter(p => p.stock <= 10).length;

  document.getElementById('metricTotalRevenue').innerText = `₹${totalRev.toLocaleString()}`;
  document.getElementById('metricTotalSales').innerText = transactions.length;
  document.getElementById('metricTotalPending').innerText = `₹${totalUdhaar.toLocaleString()}`;
  document.getElementById('metricLowStockCount').innerText = lowStock;

  // Render recent transactions table
  const tbody = document.getElementById('recentTransactionsTableBody');
  tbody.innerHTML = transactions.slice(0, 10).map(t => `
    <tr>
      <td><strong>${t.id}</strong></td>
      <td>${t.date}</td>
      <td>${t.customerName}</td>
      <td><span class="prod-stock ${t.paymentMode === 'Cash' ? 'in-stock' : t.paymentMode === 'UPI' ? 'low-stock' : 'out-of-stock'}">${t.paymentMode}</span></td>
      <td><strong>₹${t.amount}</strong></td>
      <td><button class="btn btn-secondary btn-sm" onclick="showToast('Invoice loaded')"><i class="fa-solid fa-print"></i></button></td>
    </tr>
  `).join('');

  if (salesChartInstance && paymentModeChartInstance) {
    updateChartData();
  }
}

function initAnalyticsCharts() {
  const ctx1 = document.getElementById('salesChart').getContext('2d');
  const ctx2 = document.getElementById('paymentModeChart').getContext('2d');

  salesChartInstance = new Chart(ctx1, {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'],
      datasets: [{
        label: 'Daily Sales (₹)',
        data: [2400, 3100, 1850, 4200, 3900, 5100, transactions.reduce((a, b) => a + b.amount, 0)],
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        tension: 0.3,
        fill: true
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });

  const modes = { Cash: 0, UPI: 0, Credit: 0 };
  transactions.forEach(t => {
    if (modes[t.paymentMode] !== undefined) modes[t.paymentMode] += t.amount;
  });

  paymentModeChartInstance = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: ['Cash', 'UPI', 'Khata / Credit'],
      datasets: [{
        data: [modes.Cash || 1, modes.UPI || 1, modes.Credit || 1],
        backgroundColor: ['#16a34a', '#7c3aed', '#ea580c']
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
}

function updateChartData() {
  const modes = { Cash: 0, UPI: 0, Credit: 0 };
  transactions.forEach(t => {
    if (modes[t.paymentMode] !== undefined) modes[t.paymentMode] += t.amount;
  });

  paymentModeChartInstance.data.datasets[0].data = [modes.Cash, modes.UPI, modes.Credit];
  paymentModeChartInstance.update();
}

function exportTransactionsCSV() {
  let csv = "Invoice ID,Date,Customer,Payment Mode,Amount\n";
  transactions.forEach(t => {
    csv += `"${t.id}","${t.date}","${t.customerName}","${t.paymentMode}",${t.amount}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', `vyaparflow_sales_${Date.now()}.csv`);
  a.click();
}

// ----------------------------------------------------
// VOICE & SPEECH ASSISTANT
// ----------------------------------------------------
let recognition = null;
let isRecording = false;

function openVoiceModal() {
  openModal('voiceModal');
}

function toggleSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const micBtn = document.getElementById('micStatusBtn');
  const statusText = document.getElementById('voiceStatusText');

  if (!SpeechRecognition) {
    statusText.innerText = "Speech API not supported in this browser. Please type command below.";
    return;
  }

  if (isRecording) {
    recognition.stop();
    isRecording = false;
    micBtn.classList.remove('recording');
    statusText.innerText = "Tap microphone and speak...";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;

  recognition.onstart = () => {
    isRecording = true;
    micBtn.classList.add('recording');
    statusText.innerText = "Listening... Speak now!";
  };

  recognition.onresult = (event) => {
    const text = event.results[0][0].transcript;
    document.getElementById('voiceTranscriptionInput').value = text;
    statusText.innerText = "Speech recognized!";
  };

  recognition.onerror = () => {
    isRecording = false;
    micBtn.classList.remove('recording');
    statusText.innerText = "Error recognizing voice. Please retry or type.";
  };

  recognition.onend = () => {
    isRecording = false;
    micBtn.classList.remove('recording');
  };

  recognition.start();
}

function insertSampleVoice(phrase) {
  document.getElementById('voiceTranscriptionInput').value = phrase;
}

function processVoiceCommand() {
  const cmd = document.getElementById('voiceTranscriptionInput').value.toLowerCase().trim();
  if (!cmd) {
    showToast("Please speak or type a command");
    return;
  }

  // NLP rule matching for adding to cart
  if (cmd.includes('add') || cmd.includes('cart') || cmd.includes('bill')) {
    let matchedProduct = null;
    for (const prod of products) {
      const prodTokens = prod.name.toLowerCase().split(' ');
      if (prodTokens.some(token => token.length > 3 && cmd.includes(token))) {
        matchedProduct = prod;
        break;
      }
    }

    if (matchedProduct) {
      addToCart(matchedProduct.id);
      closeModal('voiceModal');
      switchTab('posTab', document.querySelectorAll('.nav-item')[0]);
      showToast(`Added ${matchedProduct.name} to bill via Voice!`);
      return;
    }
  }

  // NLP rule for Khata
  if (cmd.includes('udhaar') || cmd.includes('record') || cmd.includes('khata')) {
    const amtMatch = cmd.match(/\d+/);
    const amount = amtMatch ? parseInt(amtMatch[0]) : 0;
    
    let matchedCustomer = null;
    for (const cust of customers) {
      if (cmd.includes(cust.name.toLowerCase().split(' ')[0])) {
        matchedCustomer = cust;
        break;
      }
    }

    if (matchedCustomer && amount > 0) {
      matchedCustomer.balance += amount;
      matchedCustomer.ledger.push({
        id: `TX-${Date.now()}`,
        date: new Date().toLocaleString(),
        type: "DEBIT",
        desc: "Voice Logged Udhaar",
        amount: amount,
        runningBal: matchedCustomer.balance
      });
      saveState();
      renderKhataCustomers();
      if (selectedCustomerId === matchedCustomer.id) renderSelectedCustomerLedger();
      closeModal('voiceModal');
      switchTab('khataTab', document.querySelectorAll('.nav-item')[1]);
      showToast(`Recorded ₹${amount} Udhaar for ${matchedCustomer.name}!`);
      return;
    }
  }

  showToast("Could not recognize specific product or customer. Try: 'Add Sugar to cart'");
}

// ----------------------------------------------------
// MODAL CONTROLS
// ----------------------------------------------------
function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}
// ----------------------------------------------------
// BARCODE SCANNER, LOOSE WEIGHT & WHATSAPP RECEIPT
// ----------------------------------------------------
let html5QrScanner = null;
let lastScannedCode = "";
let lastScanTime = 0;

function playScanBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1050, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (e) {}
}

function openScannerModal() {
  lastScannedCode = ""; // Reset so the same barcode can be scanned again immediately
  lastScanTime = 0;
  openModal('scannerModal');

  // Ensure any previous instance is cleared before starting
  const readerEl = document.getElementById("barcodeReader");
  if (readerEl) readerEl.innerHTML = "";

  html5QrScanner = new Html5Qrcode("barcodeReader");
  html5QrScanner.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: { width: 250, height: 150 } },
    onBarcodeScanned
  ).catch(err => {
    showToast("Camera access requires HTTPS or localhost.");
    console.error(err);
  });
}

function closeScannerModal() {
  lastScannedCode = "";
  if (html5QrScanner) {
    const scannerRef = html5QrScanner;
    html5QrScanner = null;
    scannerRef.stop().then(() => scannerRef.clear()).catch(() => {});
  }
  closeModal('scannerModal');
}

function onBarcodeScanned(decodedText) {
  const cleanCode = String(decodedText).trim();
  const now = Date.now();
  if (!cleanCode || (cleanCode === lastScannedCode && now - lastScanTime < 2000)) return;
  lastScannedCode = cleanCode;
  lastScanTime = now;

  playScanBeep();

  // Reload latest map & products so newly saved items are always found
  barcodeMap = JSON.parse(localStorage.getItem('vyapar_barcode_map')) || barcodeMap;
  const mappedProdId = barcodeMap[cleanCode] || cleanCode;
  const existingProduct = products.find(p => p.id === mappedProdId || p.barcode === cleanCode);

  if (existingProduct) {
    addToCart(existingProduct.id);
    closeScannerModal(); // Close camera so you immediately see the item in the bill
    showToast(`Added to bill: ${existingProduct.name}`);
    return;
  }

  closeScannerModal();
  setTimeout(() => {
    const prodName = prompt(`New Barcode (${cleanCode}) detected!\nEnter Product Name:`);
    if (!prodName || !prodName.trim()) return;

    const prodPrice = parseFloat(prompt(`Enter Selling Price (₹) for ${prodName.trim()}:`));
    if (isNaN(prodPrice) || prodPrice <= 0) {
      showToast("Invalid price. Item not saved.");
      return;
    }

    const newProd = {
      id: `P${Math.floor(100 + Math.random() * 900)}`,
      barcode: cleanCode,
      name: prodName.trim(),
      category: "Scanned Items",
      unit: "1 pc",
      price: prodPrice,
      stock: 50
    };

    products.push(newProd);
    barcodeMap[cleanCode] = newProd.id;
    localStorage.setItem('vyapar_barcode_map', JSON.stringify(barcodeMap));
    saveState();
    renderCategoryPills();
    renderCatalog();
    renderInventoryTable();
    addToCart(newProd.id);
    showToast(`Saved & added ${newProd.name} to bill!`);
  }, 150);
}
function handleLooseWeightSelect() {
  const selectVal = document.getElementById('looseWeightGrams').value;
  const customBox = document.getElementById('customLooseWeightBox');
  const kgInput = document.getElementById('customLooseKgInput');
  const gramsInput = document.getElementById('customLooseGramsInput');

  if (selectVal === 'custom') {
    customBox.style.display = 'grid';
    kgInput.focus();
  } else {
    customBox.style.display = 'none';
    kgInput.value = '';
    gramsInput.value = '';
  }
  previewLoosePrice();
}

function getSelectedLooseGrams() {
  const selectVal = document.getElementById('looseWeightGrams').value;
  if (selectVal === 'custom') {
    const kg = parseFloat(document.getElementById('customLooseKgInput')?.value) || 0;
    const g = parseFloat(document.getElementById('customLooseGramsInput')?.value) || 0;
    return (kg * 1000) + g;
  }
  return parseFloat(selectVal) || 0;
}

function previewLoosePrice() {
  const rate = parseFloat(document.getElementById('looseRatePerKg').value) || 0;
  const grams = getSelectedLooseGrams();
  const total = (rate / 1000) * grams;
  document.getElementById('looseCalculatedPrice').innerText = `₹${total.toFixed(2)}`;
  return total;
}

function addLooseItemToCart() {
  const name = document.getElementById('looseItemName').value.trim();
  const grams = getSelectedLooseGrams();
  const price = Math.round(previewLoosePrice() * 100) / 100;

  if (!name || grams <= 0 || price <= 0) {
    showToast("Please enter item name, rate per kg, and valid weight.");
    return;
  }

  // Format clean readable label like "1 kg 125 g" or "350 g"
  const wholeKg = Math.floor(grams / 1000);
  const remGrams = Math.round(grams % 1000);
  let weightLabel = "";
  if (wholeKg > 0 && remGrams > 0) {
    weightLabel = `${wholeKg} kg ${remGrams} g`;
  } else if (wholeKg > 0) {
    weightLabel = `${wholeKg} kg`;
  } else {
    weightLabel = `${remGrams} g`;
  }

  cart.push({
    id: `LOOSE-${Date.now()}`,
    name: `${name} (${weightLabel})`,
    category: "Loose Staples",
    unit: weightLabel,
    price: price,
    stock: 999,
    qty: 1
  });

  renderCart();
  closeModal('looseItemModal');

  // Reset modal fields
  document.getElementById('looseItemName').value = '';
  document.getElementById('looseRatePerKg').value = '';
  document.getElementById('looseWeightGrams').value = '500';
  document.getElementById('customLooseWeightBox').style.display = 'none';
  document.getElementById('customLooseKgInput').value = '';
  document.getElementById('customLooseGramsInput').value = '';
  document.getElementById('looseCalculatedPrice').innerText = '₹0.00';

  showToast(`Added ${name} (${weightLabel}) to bill!`);
}



function calculateCashChange(overrideTotal) {
  const total = typeof overrideTotal === 'number'
    ? overrideTotal
    : parseFloat(document.getElementById('summaryTotal').innerText.replace('₹', '')) || 0;
  const cashGiven = parseFloat(document.getElementById('cashGivenInput')?.value) || 0;
  const changeEl = document.getElementById('cashChangeDisplay');
  if (!changeEl) return;

  if (cashGiven <= 0) {
    changeEl.innerText = '₹0.00';
    return;
  }
  const change = cashGiven - total;
  changeEl.innerText = change >= 0 ? `₹${change.toFixed(2)}` : `Short ₹${Math.abs(change).toFixed(2)}`;
  changeEl.style.color = change >= 0 ? 'var(--success)' : 'var(--danger)';
}

function shareInvoiceWhatsApp() {
  if (!lastInvoiceData) {
    showToast("No invoice data found.");
    return;
  }
  const { id, date, custName, items, sub, tax, disc, total, mode } = lastInvoiceData;
  const selectedCustId = document.getElementById('cartCustomerSelect').value;
  const custObj = customers.find(c => c.id === selectedCustId);

  let phone = custObj ? custObj.phone : prompt("Enter Customer WhatsApp Number (10 digits):", "");
  if (!phone) return;
  phone = phone.replace(/\D/g, '').slice(-10);

  const itemLines = items.map(i => `• ${i.name} (${i.qty} x ₹${i.price}) = ₹${(i.qty * i.price).toFixed(2)}`).join('\n');
  const receiptText =
`*VYAPARFLOW MART - DIGITAL RECEIPT*
Invoice: ${id} | ${date}
Customer: ${custName} (${mode})
--------------------------------
${itemLines}
--------------------------------
Subtotal: ₹${sub.toFixed(2)}
GST (5%): ₹${tax.toFixed(2)}
Discount: -₹${disc.toFixed(2)}
*Grand Total: ₹${total.toFixed(2)}*

Thank you for shopping with us!`;

  window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(receiptText)}`, '_blank');
}
// ----------------------------------------------------
// WIRELESS PHONE / TABLET REMOTE BARCODE SCANNER
// ----------------------------------------------------
let hostPeer = null;
let hostPeerId = null;
let remoteConn = null;
let mobileQrScanner = null;
let mobileCameraFacing = "environment";
let lastMobileCode = "";
let lastMobileTime = 0;

// 1. Check on page load if this device opened a ?remote=SESSION_ID link
function initRemoteScannerCheck() {
  const params = new URLSearchParams(window.location.search);
  const targetHostId = params.get('remote');
  if (targetHostId) {
    startMobileRemoteClient(targetHostId);
  }
}

// 2. LAPTOP (HOST): Generate QR Code & Listen for Phone Scans
function openRemoteConnectModal() {
  if (window.location.protocol === 'file:') {
    showToast("Upload folder to Netlify Drop / GitHub Pages (HTTPS) first!");
    return;
  }

  openModal('remoteConnectModal');
  
  if (hostPeer && hostPeerId) return;

  const randomCode = 'VF-' + Math.floor(100000 + Math.random() * 900000);
  hostPeer = new Peer(randomCode);

  hostPeer.on('open', (id) => {
    hostPeerId = id;
    const baseUrl = window.location.origin + window.location.pathname;
    const connectUrl = `${baseUrl}?remote=${encodeURIComponent(id)}`;
    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(connectUrl)}`;
    document.getElementById('remotePairQrImg').src = qrImgUrl;
  });

  hostPeer.on('connection', (conn) => {
    document.getElementById('remoteConnectionStatus').innerHTML =
      `<span style="color: var(--success);"><i class="fa-solid fa-circle-check"></i> Phone Connected! Scan items freely.</span>`;
    document.getElementById('remoteBtnLabel').innerText = "Phone Connected";
    showToast("Mobile scanner connected wirelessly!");

    conn.on('data', (payload) => {
      if (payload && payload.type === 'SCAN_BARCODE') {
        handleRemoteBarcodeFromPhone(payload.code, conn);
      }
    });

    conn.on('close', () => {
      document.getElementById('remoteConnectionStatus').innerHTML =
        `<span style="color: var(--danger);">Phone disconnected. Scan QR again to reconnect.</span>`;
      document.getElementById('remoteBtnLabel').innerText = "Connect Phone";
    });
  });

  hostPeer.on('error', (err) => {
    console.error(err);
    document.getElementById('remoteConnectionStatus').innerText = "Connection error. Refresh and retry.";
  });
}

// Process barcode sent wirelessly from the phone and add to laptop's bill
function handleRemoteBarcodeFromPhone(rawCode, conn) {
  const cleanCode = String(rawCode).trim();
  if (!cleanCode) return;

  playScanBeep();
  barcodeMap = JSON.parse(localStorage.getItem('vyapar_barcode_map')) || barcodeMap;
  const mappedProdId = barcodeMap[cleanCode] || cleanCode;
  const existingProduct = products.find(p => p.id === mappedProdId || p.barcode === cleanCode);

  if (existingProduct) {
    addToCart(existingProduct.id);
    showToast(`Phone Scan Added: ${existingProduct.name}`);
    if (conn && conn.open) {
      conn.send({ type: 'ACK', status: 'ADDED', name: existingProduct.name, price: existingProduct.price });
    }
    return;
  }

  // New barcode: prompt on laptop for Name, Selling Price, and Opening Stock
  const prodName = prompt(`New Barcode (${cleanCode}) scanned from Phone!\n1/3. Enter Product Name:`);
  if (!prodName || !prodName.trim()) {
    if (conn && conn.open) conn.send({ type: 'ACK', status: 'CANCELLED', code: cleanCode });
    return;
  }

  const prodPrice = parseFloat(prompt(`2/3. Enter Selling Price (₹) for ${prodName.trim()}:`));
  if (isNaN(prodPrice) || prodPrice <= 0) {
    showToast("Invalid price. Item not added.");
    if (conn && conn.open) conn.send({ type: 'ACK', status: 'CANCELLED', code: cleanCode });
    return;
  }

  const stockInput = prompt(`3/3. Enter Available Stock Quantity for ${prodName.trim()}:`, "50");
  const prodStock = parseInt(stockInput, 10);
  const finalStock = (!isNaN(prodStock) && prodStock >= 1) ? prodStock : 50;

  const newProd = {
    id: `P${Math.floor(100 + Math.random() * 900)}`,
    barcode: cleanCode,
    name: prodName.trim(),
    category: "Scanned Items",
    unit: "1 pc",
    price: prodPrice,
    stock: finalStock
  };

  products.push(newProd);
  barcodeMap[cleanCode] = newProd.id;
  localStorage.setItem('vyapar_barcode_map', JSON.stringify(barcodeMap));
  saveState();
  renderCategoryPills();
  renderCatalog();
  renderInventoryTable();
  addToCart(newProd.id);
  showToast(`Saved (${finalStock} in stock) & Added: ${newProd.name}`);

  if (conn && conn.open) {
    conn.send({ type: 'ACK', status: 'ADDED', name: newProd.name, price: newProd.price });
  }
}

// 3. PHONE / TABLET (CLIENT): Connect Peer & Enable Auto-Send Camera Scanner
function startMobileRemoteClient(targetHostId) {
  const authOverlay = document.getElementById('authScreenOverlay');
  if (authOverlay) authOverlay.style.display = 'none';

  const overlay = document.getElementById('mobileRemoteOverlay');
  const badge = document.getElementById('mobileSyncBadge');
  if (overlay) {
    overlay.style.display = 'flex';
    overlay.style.zIndex = '99999';
  }

  const clientPeer = new Peer();
  clientPeer.on('open', () => {
    remoteConn = clientPeer.connect(targetHostId);

    remoteConn.on('open', () => {
      badge.innerText = "Connected to Laptop POS";
      badge.style.color = "#4ade80";
    });

    remoteConn.on('data', (reply) => {
      if (reply && reply.type === 'ACK') {
        if (reply.status === 'ADDED') {
          document.getElementById('mobileSentLog').innerHTML =
            `Added to Bill: <strong>${reply.name}</strong> (₹${reply.price})<br><small style="color:#94a3b8;">Ready to scan next item...</small>`;
        } else if (reply.status === 'CANCELLED') {
          document.getElementById('mobileSentLog').innerHTML =
            `<span style="color:#facc15;">New item entry cancelled on laptop (${reply.code}).</span>`;
        }
      }
    });

    remoteConn.on('close', () => {
      badge.innerText = "Disconnected from Laptop";
      badge.style.color = "#f87171";
    });
 
  });
}

function startMobileCameraScanner() {
 
  const camBtn = document.getElementById('startMobileCamBtn');
  const readerEl = document.getElementById("mobileBarcodeReader");

  if (typeof Html5Qrcode === "undefined") {
    alert("Scanner library still loading. Check internet and tap again.");
    return;
  }

  const launchCamera = () => {
    readerEl.innerHTML = "";
    mobileQrScanner = new Html5Qrcode("mobileBarcodeReader");
    mobileQrScanner.start(
      { facingMode: mobileCameraFacing },
      {
        fps: 12,
        qrbox: { width: 250, height: 150 },
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE
        ]
      },
      (decodedText) => {
        const code = String(decodedText).trim();
        const now = Date.now();
        // Prevent duplicate trigger for 2.2 seconds on the same barcode
        if (!code || (code === lastMobileCode && now - lastMobileTime < 2200)) return;
        lastMobileCode = code;
        lastMobileTime = now;

        playScanBeep();

        // 1. Autofill the barcode input box on the phone so user sees the scanned number
        const manualInput = document.getElementById('mobileManualCodeInput');
        if (manualInput) {
          manualInput.value = code;
        }

        // 2. Auto-send immediately to the connected laptop POS
        if (remoteConn && remoteConn.open) {
          remoteConn.send({ type: 'SCAN_BARCODE', code });
          document.getElementById('mobileSentLog').innerHTML =
            `Auto-sent barcode: <strong>${code}</strong>...`;
        } else {
          document.getElementById('mobileSentLog').innerHTML =
            `<span style="color:#f87171;">Scanned ${code}, but laptop is disconnected.</span>`;
        }
      }
    ).then(() => {
      if (camBtn) {
        camBtn.innerHTML = `<i class="fa-solid fa-circle-dot"></i> Camera Active (Auto-Sending Scans)`;
        camBtn.className = "btn btn-success";
      }
    }).catch((err) => {
      alert("Camera error: " + err + "\nMake sure you opened an HTTPS link and allowed Camera permission.");
    });
  };

  if (mobileQrScanner) {
    mobileQrScanner.stop().then(() => {
      mobileQrScanner.clear();
      mobileQrScanner = null;
      launchCamera();
    }).catch(() => {
      mobileQrScanner = null;
      launchCamera();
    });
  } else {
    launchCamera();
  }
}

function switchMobileCamera() {
  mobileCameraFacing = mobileCameraFacing === "environment" ? "user" : "environment";
  startMobileCameraScanner();
}

function sendManualRemoteBarcode() {
  const input = document.getElementById('mobileManualCodeInput');
  const code = input.value.trim();
  if (!code) {
    alert("Please type a barcode or item ID (like P101) first.");
    return;
  }
  if (remoteConn && remoteConn.open) {
    playScanBeep();
    remoteConn.send({ type: 'SCAN_BARCODE', code });
    document.getElementById('mobileSentLog').innerText = `Sent: ${code}...`;
    input.value = '';
  } else {
    alert("Not connected to laptop! Re-scan the QR code on your laptop.");
  }
}

function exitMobileRemoteMode() {
  if (mobileQrScanner) {
    mobileQrScanner.stop().catch(() => {});
  }
  window.location.href = window.location.origin + window.location.pathname;
}
function exitMobileRemoteMode() {
  if (mobileQrScanner) {
    mobileQrScanner.stop().catch(() => {});
  }
  window.location.href = window.location.origin + window.location.pathname;
}

// ----------------------------------------------------
// AUTHENTICATION & DEMO GUEST MODE HANDLERS
// ----------------------------------------------------
function switchAuthMode(mode) {
  const loginForm = document.getElementById('firebaseLoginForm');
  const signupForm = document.getElementById('firebaseSignupForm');
  const loginTab = document.getElementById('tabLoginBtn');
  const signupTab = document.getElementById('tabSignupBtn');

  if (mode === 'login') {
    loginForm.style.display = 'block';
    signupForm.style.display = 'none';
    loginTab.className = 'btn btn-primary';
    signupTab.className = 'btn btn-secondary';
    signupTab.style.background = 'transparent';
  } else {
    loginForm.style.display = 'none';
    signupForm.style.display = 'block';
    signupTab.className = 'btn btn-primary';
    signupTab.style.background = '';
    loginTab.className = 'btn btn-secondary';
    loginTab.style.background = 'transparent';
  }
}

function enterDemoGuestMode() {
  const overlay = document.getElementById('authScreenOverlay');
  if (overlay) overlay.style.display = 'none';
  document.getElementById('authUserBadge').innerHTML =
    '<i class="fa-solid fa-circle-check text-green"></i> Offline Demo Mode';
  document.getElementById('logoutBtn').style.display = 'inline-flex';
  showToast('Entered Offline Demo Mode');
}

function handleFirebaseLogin(e) {
  e.preventDefault();
  if (!auth) {
    document.getElementById('authErrorMsg').innerText =
      'Firebase keys not configured yet. Use "Try Offline Demo Mode" below.';
    return;
  }
  const email = document.getElementById('loginEmail').value;
  const pass = document.getElementById('loginPassword').value;
  auth.signInWithEmailAndPassword(email, pass)
    .then(() => {
      document.getElementById('authScreenOverlay').style.display = 'none';
      document.getElementById('logoutBtn').style.display = 'inline-flex';
    })
    .catch(err => {
      document.getElementById('authErrorMsg').innerText = err.message;
    });
}

function handleFirebaseSignup(e) {
  e.preventDefault();
  if (!auth) {
    document.getElementById('authErrorMsg').innerText =
      'Firebase keys not configured yet. Use "Try Offline Demo Mode" below.';
    return;
  }
  const email = document.getElementById('signupEmail').value;
  const pass = document.getElementById('signupPassword').value;
  shopProfile = {
    shopName: document.getElementById('signupShopName').value.trim(),
    address: document.getElementById('signupShopAddress').value.trim(),
    phone: document.getElementById('signupShopPhone').value.trim(),
    upiId: document.getElementById('signupShopUpi').value.trim() || 'vyaparflow@okaxis'
  };
  auth.createUserWithEmailAndPassword(email, pass)
    .then(() => {
      saveState();
      document.getElementById('authScreenOverlay').style.display = 'none';
      document.getElementById('logoutBtn').style.display = 'inline-flex';
    })
    .catch(err => {
      document.getElementById('authErrorMsg').innerText = err.message;
    });
}

function handleGoogleSignIn() {
  if (!auth) {
    document.getElementById('authErrorMsg').innerText =
      'Firebase keys not configured yet. Use "Try Offline Demo Mode" below.';
    return;
  }
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider)
    .then(() => {
      document.getElementById('authScreenOverlay').style.display = 'none';
      document.getElementById('logoutBtn').style.display = 'inline-flex';
    })
    .catch(err => {
      document.getElementById('authErrorMsg').innerText = err.message;
    });
}

function handleFirebaseLogout() {
  if (auth && auth.currentUser) auth.signOut();
  document.getElementById('authScreenOverlay').style.display = 'flex';
  document.getElementById('logoutBtn').style.display = 'none';
}


function updateSyncIconStatus() {
  const badge = document.getElementById('authUserBadge');
  const icon = document.getElementById('syncStatusIcon');
  if (!badge || !icon) return;

  if (navigator.onLine) {
    icon.style.color = '#16a34a'; // Green tick
    badge.title = 'Cloud Sync Active';
  } else {
    icon.style.color = '#dc2626'; // Red tick
    badge.title = 'Offline Mode (No Internet)';
  }
}

window.addEventListener('online', updateSyncIconStatus);
window.addEventListener('offline', updateSyncIconStatus);
document.addEventListener('DOMContentLoaded', updateSyncIconStatus);

// ==========================================
// DYNAMIC USER PROFILE & PHOTO HANDLER
// ==========================================
function getProfileStorageKey() {
  const user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
  const uid = user ? (user.uid || user.email) : 'guest_demo';
  return `vyaparflow_profile_${uid}`;
}

function getActiveUserProfile() {
  const user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
  const saved = JSON.parse(localStorage.getItem(getProfileStorageKey()) || '{}');
  const legacy = JSON.parse(localStorage.getItem('vyaparflow_shop_profile') || '{}');

  const fallbackName = user
    ? (user.displayName || (user.email ? user.email.split('@')[0] : 'Shop Owner'))
    : 'Guest User';

  return {
    userName: saved.userName || fallbackName,
    email: saved.email || (user && user.email) || 'Offline Demo Mode',
    address: saved.address || legacy.address || legacy.shopAddress || 'Local Store',
    phone: saved.phone || legacy.phone || legacy.shopPhone || 'Not Provided',
    upi: saved.upi || legacy.upi || legacy.shopUpi || 'Not Configured',
    photoDataUrl: saved.photoDataUrl || (user && user.photoURL) || ''
  };
}

function applyProfileToUI() {
  const data = getActiveUserProfile();
  const user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;

  // Update Modal Avatar (Photo vs Initials)
  const avatarImg = document.getElementById('profileAvatarImg');
  const avatarFallback = document.getElementById('profileAvatarFallback');
  const navbarBtn = document.getElementById('profileMenuBtn');

  const initials = data.userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || 'U';

  if (data.photoDataUrl) {
    if (avatarImg) {
      avatarImg.src = data.photoDataUrl;
      avatarImg.style.display = 'block';
    }
    if (avatarFallback) avatarFallback.style.display = 'none';
    if (navbarBtn) {
      navbarBtn.innerHTML = `<img src="${data.photoDataUrl}" alt="Profile" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
      navbarBtn.style.padding = '0';
      navbarBtn.style.overflow = 'hidden';
    }
  } else {
    if (avatarImg) avatarImg.style.display = 'none';
    if (avatarFallback) {
      avatarFallback.textContent = initials;
      avatarFallback.style.display = 'flex';
    }
    if (navbarBtn) {
      navbarBtn.innerHTML = `<i class="fa-solid fa-user"></i>`;
    }
  }

  // Update User Name & Account Status Badge
  const nameDisplay = document.getElementById('profileUserNameDisplay');
  if (nameDisplay) nameDisplay.textContent = data.userName;

  const badgeEl = document.getElementById('profileAccountBadge');
  if (badgeEl) {
    if (user) {
      badgeEl.textContent = 'Cloud Account Active';
      badgeEl.style.background = '#dcfce7';
      badgeEl.style.color = '#166534';
    } else {
      badgeEl.textContent = 'Local Guest Session';
      badgeEl.style.background = '#fef3c7';
      badgeEl.style.color = '#92400e';
    }
  }

  // Update View Fields
  document.getElementById('profileEmailDisplay').textContent = data.email;
  document.getElementById('profileAddressDisplay').textContent = data.address;
  document.getElementById('profilePhoneDisplay').textContent = data.phone;
  document.getElementById('profileUpiDisplay').textContent = data.upi;
}

function openShopProfileModal() {
  toggleProfileEditMode(false);
  applyProfileToUI();
  if (typeof openModal === 'function') {
    openModal('shopProfileModal');
  } else {
    document.getElementById('shopProfileModal').style.display = 'flex';
  }
}

function toggleProfileEditMode(isEditing) {
  const data = getActiveUserProfile();
  const viewFields = document.getElementById('profileViewFields');
  const editFields = document.getElementById('profileEditFields');
  const nameDisplay = document.getElementById('profileUserNameDisplay');
  const nameInput = document.getElementById('profileUserNameInput');
  const editBtn = document.getElementById('toggleEditProfileBtn');
  const saveBtn = document.getElementById('saveProfileBtn');

  if (isEditing) {
    nameInput.value = data.userName;
    document.getElementById('profileEmailInput').value = data.email === 'Offline Demo Mode' ? '' : data.email;
    document.getElementById('profileAddressInput').value = data.address === 'Local Store' ? '' : data.address;
    document.getElementById('profilePhoneInput').value = data.phone === 'Not Provided' ? '' : data.phone;
    document.getElementById('profileUpiInput').value = data.upi === 'Not Configured' ? '' : data.upi;

    nameDisplay.style.display = 'none';
    nameInput.style.display = 'block';
    viewFields.style.display = 'none';
    editFields.style.display = 'flex';
    editBtn.style.display = 'none';
    saveBtn.style.display = 'inline-flex';
  } else {
    nameDisplay.style.display = 'block';
    nameInput.style.display = 'none';
    viewFields.style.display = 'flex';
    editFields.style.display = 'none';
    editBtn.style.display = 'inline-flex';
    saveBtn.style.display = 'none';
  }
}

function saveShopProfileChanges() {
  const current = getActiveUserProfile();
  const updated = {
    ...current,
    userName: document.getElementById('profileUserNameInput').value.trim() || current.userName,
    email: document.getElementById('profileEmailInput').value.trim() || current.email,
    address: document.getElementById('profileAddressInput').value.trim() || 'Local Store',
    phone: document.getElementById('profilePhoneInput').value.trim() || 'Not Provided',
    upi: document.getElementById('profileUpiInput').value.trim() || 'Not Configured'
  };

  localStorage.setItem(getProfileStorageKey(), JSON.stringify(updated));

  // Sync to Firestore user document if logged in
  const user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
  if (user && typeof firebase.firestore === 'function') {
    firebase.firestore().collection('users').doc(user.uid).set({
      ownerName: updated.userName,
      contactEmail: updated.email,
      shopAddress: updated.address,
      shopPhone: updated.phone,
      shopUpi: updated.upi
    }, { merge: true }).catch(() => {});
  }

  toggleProfileEditMode(false);
  applyProfileToUI();
  if (typeof showToast === 'function') showToast('Profile updated successfully!');
}

function handleProfilePhotoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    // Resize image to 200x200 so it saves cleanly in localStorage & syncs fast
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const size = 200;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const current = getActiveUserProfile();
      current.photoDataUrl = compressedDataUrl;
      localStorage.setItem(getProfileStorageKey(), JSON.stringify(current));

      applyProfileToUI();
      if (typeof showToast === 'function') showToast('Profile picture updated!');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Load saved profile avatar into top-right navbar button on page load
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(applyProfileToUI, 600);
});