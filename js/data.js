// Mock Initial Datasets for VyaparFlow

const INITIAL_PRODUCTS = [
  { id: "P101", name: "Aashirvaad Shudh Chakki Atta", category: "Staples", unit: "5 kg", price: 235, stock: 24 },
  { id: "P102", name: "Fortune Sunlite Refined Oil", category: "Oils", unit: "1 L", price: 145, stock: 18 },
  { id: "P103", name: "Tata Salt Vacuum Evaporated", category: "Staples", unit: "1 kg", price: 28, stock: 45 },
  { id: "P104", name: "Amul Butter Pasteurised", category: "Dairy", unit: "100 g", price: 58, stock: 8 },
  { id: "P105", name: "Madhur Pure Crystal Sugar", category: "Staples", unit: "1 kg", price: 46, stock: 32 },
  { id: "P106", name: "Tata Tea Gold Classic", category: "Beverages", unit: "500 g", price: 290, stock: 15 },
  { id: "P107", name: "Parle-G Gold Glucose Biscuits", category: "Snacks", unit: "Pack of 12", price: 60, stock: 5 },
  { id: "P108", name: "Maggi 2-Minute Masala Noodles", category: "Snacks", unit: "Pack of 4", price: 56, stock: 40 },
  { id: "P109", name: "Dettol Original Bathing Soap", category: "Personal Care", unit: "3 x 75g", price: 110, stock: 12 },
  { id: "P110", name: "Surf Excel Easy Wash Detergent", category: "Household", unit: "1 kg", price: 140, stock: 9 }
];

const INITIAL_CUSTOMERS = [
  {
    id: "CUST-001",
    name: "Ramesh Sharma",
    phone: "9876543210",
    balance: 850, // Positive means customer owes shop (Udhaar)
    ledger: [
      { id: "TX-1", date: "2026-10-18 11:30", type: "DEBIT", desc: "Atta 5kg + Fortune Oil", amount: 380, runningBal: 380 },
      { id: "TX-2", date: "2026-10-20 16:45", type: "DEBIT", desc: "Sugar + Tata Tea", amount: 470, runningBal: 850 }
    ]
  },
  {
    id: "CUST-002",
    name: "Sunil Verma",
    phone: "9123456780",
    balance: 0,
    ledger: [
      { id: "TX-3", date: "2026-10-10 10:15", type: "DEBIT", desc: "Monthly Grocery Udhaar", amount: 1200, runningBal: 1200 },
      { id: "TX-4", date: "2026-10-15 18:20", type: "CREDIT", desc: "UPI Payment Settlement", amount: 1200, runningBal: 0 }
    ]
  },
  {
    id: "CUST-003",
    name: "Pooja Mishra",
    phone: "9988776655",
    balance: 420,
    ledger: [
      { id: "TX-5", date: "2026-10-21 14:10", type: "DEBIT", desc: "Dairy & Snacks items", amount: 420, runningBal: 420 }
    ]
  }
];

const INITIAL_TRANSACTIONS = [
  { id: "INV-1001", date: "2026-10-22 10:15", customerName: "Walk-in", amount: 438, paymentMode: "Cash" },
  { id: "INV-1002", date: "2026-10-22 13:40", customerName: "Walk-in", amount: 290, paymentMode: "UPI" },
  { id: "INV-1003", date: "2026-10-23 09:15", customerName: "Ramesh Sharma", amount: 470, paymentMode: "Credit" },
  { id: "INV-1004", date: "2026-10-23 11:30", customerName: "Sunil Verma", amount: 620, paymentMode: "UPI" }
];
