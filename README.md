# VyaparFlow - Smart Retail POS & Digital Khata Ledger System
### Web Development Internship Project Prototype

## 1. Overview
VyaparFlow is a responsive, full-featured retail management web application built with **HTML5, Modern CSS3, and Vanilla JavaScript**. Designed specifically for local retail and Kirana grocery stores, it seamlessly bridges fast Point of Sale (POS) billing with a double-entry customer credit ledger (Digital Khata).

---

## 2. Key Modules & Features
- **Point of Sale (POS) Billing Terminal:**
  - Real-time product search and category filtering.
  - Cart with dynamic quantity adjustments and stock validation.
  - Automated GST / Tax calculations and customizable bill discounts.
  - Dynamic payment modes: Cash, Credit (Khata), and dynamic UPI QR code generator.
  - Instant thermal printable receipt generation (`window.print()`).
- **Digital Khata (Customer Ledger & Udhaar Tracker):**
  - Searchable customer directory with live balance tags (Due vs. Clear).
  - Complete transaction audit timeline (Jama vs. Udhaar).
  - 1-Click WhatsApp payment reminder generator with pre-filled message text.
- **Inventory & Stock Manager:**
  - Stock levels with visual status alerts (In Stock, Low Stock, Out of Stock).
  - Quick "+10 Restock" counter actions.
  - Custom "Add New Product" modal with real-time catalog syncing.
- **Voice & NLP Assistant:**
  - Integrated with the browser's Web Speech API.
  - Natural language parser that executes commands like *"Add 2 kg Sugar to cart"* or *"Record 500 Udhaar for Ramesh"*.
- **Analytics & Financial Reports:**
  - High-impact KPI tiles: Total Revenue, Total Bills, Pending Udhaar, and Low Stock.
  - Visual charts rendered with Chart.js (Sales Trends & Payment Mode Breakdown).
  - Instant CSV export for sales logs.

---

## 3. Project Structure
```text
vyaparflow_pos_ledger/
├── index.html         # Main application markup and modal dialogs
├── css/
│   └── style.css      # Custom responsive styling and theme variables
├── js/
│   ├── data.js        # Initial data models (Products, Customers, Transactions)
│   └── app.js         # Core application logic, DOM rendering, and event handlers
└── README.md          # Project documentation and faculty viva guidelines
```

---

## 4. How to Run
1. Unzip `vyaparflow_pos_ledger.zip`.
2. Double-click `index.html` to open it in any modern browser (Google Chrome, Edge, Brave, Firefox).
3. No external servers or build tools (like npm or Node.js) are strictly required—it works directly out of the box!
4. Data is stored in your browser's `localStorage` so your modifications persist across page refreshes.

---

## 5. Faculty Presentation & Viva Guide
- **Problem Statement:** Explain how traditional Kirana stores struggle with disconnected paper diaries (Khata) and computerized POS systems. VyaparFlow combines both into a zero-latency, single-dashboard workflow.
- **Technical Architecture:** Explain the separation of concerns:
  - `data.js` simulates backend database entities.
  - `app.js` manages state synchronization with `localStorage` and dynamic DOM manipulation.
  - `style.css` uses CSS Grid, Flexbox, and CSS custom variables for a consistent theme.
