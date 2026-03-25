const defaultMenu = [
  // Hot Drinks
  { id: 1, name: "Latte", price: 2.00, cost: 0.80, category: "Hot Drinks", stock: 50 },
  { id: 2, name: "Café Latte", price: 2.20, cost: 0.90, category: "Hot Drinks", stock: 50 },
  { id: 3, name: "Mocha", price: 2.50, cost: 1.00, category: "Hot Drinks", stock: 50 },
  { id: 4, name: "Americano", price: 1.80, cost: 0.70, category: "Hot Drinks", stock: 50 },
  { id: 5, name: "Green Tea Latte", price: 2.30, cost: 0.90, category: "Hot Drinks", stock: 50 },
  { id: 6, name: "Cappuccino", price: 2.40, cost: 1.00, category: "Hot Drinks", stock: 50 },

  // Ice Drinks
  { id: 7, name: "Iced Caramel Latte", price: 2.80, cost: 1.10, category: "Iced Drinks", stock: 50 },
  { id: 8, name: "Iced Latte", price: 2.50, cost: 1.00, category: "Iced Drinks", stock: 50 },
  { id: 9, name: "Iced Strawberry Drink", price: 2.70, cost: 1.10, category: "Iced Drinks", stock: 50 },
  { id: 10, name: "Iced Matcha Latte", price: 2.80, cost: 1.10, category: "Iced Drinks", stock: 50 },
  { id: 11, name: "Iced Chocolate", price: 2.60, cost: 1.00, category: "Iced Drinks", stock: 50 },

  // Frappe
  { id: 12, name: "Caramel Frappe", price: 3.00, cost: 1.20, category: "Frappes", stock: 50 },
  { id: 13, name: "Vanilla Frappe", price: 3.00, cost: 1.20, category: "Frappes", stock: 50 },
  { id: 14, name: "Strawberry Frappe", price: 3.20, cost: 1.30, category: "Frappes", stock: 50 },
  { id: 15, name: "Chocolate Frappe", price: 3.20, cost: 1.30, category: "Frappes", stock: 50 },
  { id: 16, name: "Mocha Frappe", price: 3.20, cost: 1.30, category: "Frappes", stock: 50 },
  { id: 17, name: "Coffee Frappe", price: 3.00, cost: 1.20, category: "Frappes", stock: 50 },

  // Italian Soda
  { id: 18, name: "Passion Soda", price: 2.00, cost: 0.80, category: "Italian Soda", stock: 50 },
  { id: 19, name: "Strawberry Soda", price: 2.00, cost: 0.80, category: "Italian Soda", stock: 50 },
  { id: 20, name: "Blue Curacao Soda", price: 2.20, cost: 0.90, category: "Italian Soda", stock: 50 },
  { id: 21, name: "Blueberry Soda", price: 2.20, cost: 0.90, category: "Italian Soda", stock: 50 },
  { id: 22, name: "Kiwi Soda", price: 2.20, cost: 0.90, category: "Italian Soda", stock: 50 },

  // Bubble Tea
  { id: 23, name: "Matcha Tea", price: 2.50, cost: 1.00, category: "Bubble Tea", stock: 50 },
  { id: 24, name: "Brown Sugar Tea", price: 2.70, cost: 1.10, category: "Bubble Tea", stock: 50 },
  { id: 25, name: "Taro Milk Tea", price: 2.80, cost: 1.10, category: "Bubble Tea", stock: 50 },
  { id: 26, name: "Chocolate Bubble Tea", price: 2.80, cost: 1.10, category: "Bubble Tea", stock: 50 },
  { id: 27, name: "Taro Bubble Tea", price: 2.80, cost: 1.10, category: "Bubble Tea", stock: 50 }
];

let menu = JSON.parse(localStorage.getItem('coffee_menu')) || defaultMenu;
if (localStorage.getItem('coffee_menu_version') !== '4') {
  menu = defaultMenu;
  localStorage.setItem('coffee_menu', JSON.stringify(menu));
  localStorage.setItem('coffee_menu_version', '4');
}
let sales = JSON.parse(localStorage.getItem('coffee_sales')) || [];

let users = JSON.parse(localStorage.getItem('coffee_users')) || [];

const defaultUsers = [
  { id: 1, username: 'admin', role: 'admin', email: 'admin@drsb.coffee', passwordHash: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', branchId: 0, status: 'Active' }, // admin123
  { id: 2, username: 'cashier', role: 'cashier', email: 'staff@drsb.coffee', passwordHash: '8a1dae18bb39bbd41abf71b131cedc29d33fd49a71db305ec74cdef551ed9a44', branchId: 1, status: 'Active' } // cashier123
];

// Migration: Branch Objects
let branches = JSON.parse(localStorage.getItem('coffee_branches')) || [
  { id: 1, name: 'Main Branch', location: '123 Coffee St, City Center', contact: '012-345-678', status: 'Active' }
];

// If branches are strings, migrate to objects
if (Array.isArray(branches) && typeof branches[0] === 'string') {
  branches = branches.map((name, i) => ({ id: i + 1, name, location: 'TBD', contact: 'TBD', status: 'Active' }));
  localStorage.setItem('coffee_branches', JSON.stringify(branches));
}

// User Migration: Ensure status and branchId exist
const adminIdx = users.findIndex(u => u.username === 'admin');
const cashierIdx = users.findIndex(u => u.username === 'cashier');

if (adminIdx === -1) users.push(defaultUsers[0]);
else {
    if (!users[adminIdx].email) users[adminIdx].email = defaultUsers[0].email;
    if (users[adminIdx].branchId === undefined) users[adminIdx].branchId = 0; // Admin (All)
    if (!users[adminIdx].status) users[adminIdx].status = 'Active';
}

if (cashierIdx === -1) users.push(defaultUsers[1]);
else {
    if (!users[cashierIdx].email) users[cashierIdx].email = defaultUsers[1].email;
    if (users[cashierIdx].branchId === undefined) users[cashierIdx].branchId = 1;
    if (!users[cashierIdx].status) users[cashierIdx].status = 'Active';
    if (!users[cashierIdx].passwordHash || users[cashierIdx].passwordHash.length < 10) {
         users[cashierIdx].passwordHash = defaultUsers[1].passwordHash;
    }
}

localStorage.setItem('coffee_users', JSON.stringify(users));

let resetTokens = JSON.parse(localStorage.getItem('coffee_resetTokens')) || [];
let passwordLogs = JSON.parse(localStorage.getItem('coffee_passwordLogs')) || [];

// EMERGENCY CLEAR: If user is stuck, clear lockout once on this update
if (localStorage.getItem('coffee_fix_lockout_v2') !== 'done') {
    localStorage.removeItem('coffee_lockoutUntil');
    localStorage.setItem('coffee_loginAttempts', '0');
    localStorage.setItem('coffee_fix_lockout_v2', 'done');
}

let stockLogs = JSON.parse(localStorage.getItem('coffee_stockLogs')) || [];
let loginHistory = JSON.parse(localStorage.getItem('coffee_loginHistory')) || [];

let currentUser = JSON.parse(localStorage.getItem('coffee_currentUser')) || null;
const firstBranchName = (branches && branches[0] && branches[0].name) ? branches[0].name : 'Main Branch';
let currentBranch = localStorage.getItem('coffee_currentBranch') || firstBranchName;
let taxRate = parseFloat(localStorage.getItem('coffee_taxRate')) || 0.10; // 10%

let currentTab = "dashboard";
let filterCategory = "";
let deleteTarget = null;
let editingSaleId = null;
let editingMenuId = null;

function saveState() {
  localStorage.setItem('coffee_menu', JSON.stringify(menu));
  localStorage.setItem('coffee_sales', JSON.stringify(sales));
  localStorage.setItem('coffee_users', JSON.stringify(users));
  localStorage.setItem('coffee_branches', JSON.stringify(branches));
  localStorage.setItem('coffee_stockLogs', JSON.stringify(stockLogs));
  localStorage.setItem('coffee_loginHistory', JSON.stringify(loginHistory));
  localStorage.setItem('coffee_resetTokens', JSON.stringify(resetTokens));
  localStorage.setItem('coffee_passwordLogs', JSON.stringify(passwordLogs));
  localStorage.setItem('coffee_currentUser', JSON.stringify(currentUser));
  localStorage.setItem('coffee_currentBranch', currentBranch);
  localStorage.setItem('coffee_taxRate', taxRate);
}

function backupState() {
  const data = { menu, sales, users, branches, stockLogs, taxRate };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `backup_coffeesys_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function restoreState(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    if(data.menu) menu = data.menu;
    if(data.sales) sales = data.sales;
    if(data.users) users = data.users;
    if(data.branches) branches = data.branches;
    if(data.stockLogs) stockLogs = data.stockLogs;
    if(data.taxRate !== undefined) taxRate = data.taxRate;
    saveState();
    alert("Backup restored successfully. Page will reload.");
    location.reload();
  } catch (e) {
    alert("Invalid backup file!");
  }
}
