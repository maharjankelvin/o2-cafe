// app.js - Food Order Record Keeping


// --- Shared Data and Utilities ---
const DEFAULT_FOOD_MENU = [
    { name: 'Burger', price: 8.99 },
    { name: 'Pizza', price: 12.99 },
    { name: 'Salad', price: 6.49 },
    { name: 'Fries', price: 3.99 },
    { name: 'Soda', price: 1.99 }
];
const TAX_RATE = 0.07;

function getCurrentMenu() {
    return loadData('menu', DEFAULT_FOOD_MENU);
}

function saveData(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}
function loadData(key, fallback) {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
}

// --- Employee Management Page ---
function renderEmployeeList() {
    const listDiv = document.getElementById('employee-list');
    if (!listDiv) return;
    const employees = loadData('employees', []);
    if (employees.length === 0) {
        listDiv.innerHTML = '<p>No employees found.</p>';
        return;
    }
    listDiv.innerHTML = '<ul>' + employees.map((emp, idx) =>
        `<li>${emp.name} (${emp.email}, ${emp.phone}) <button data-idx="${idx}" class="remove-employee">Remove</button></li>`
    ).join('') + '</ul>';
    listDiv.querySelectorAll('.remove-employee').forEach(btn => {
        btn.addEventListener('click', function() {
            const idx = parseInt(this.getAttribute('data-idx'));
            employees.splice(idx, 1);
            saveData('employees', employees);
            renderEmployeeList();
        });
    });
}

function handleEmployeeForm(e) {
    e.preventDefault();
    const name = document.getElementById('employee-name').value.trim();
    const phone = document.getElementById('employee-phone').value.trim();
    const email = document.getElementById('employee-email').value.trim();
    if (!name || !phone || !email) {
        alert('Please fill all fields.');
        return;
    }
    const employees = loadData('employees', []);
    employees.push({ name, phone, email });
    saveData('employees', employees);
    document.getElementById('employee-form').reset();
    renderEmployeeList();
}

// --- Order Entry Page ---
function renderFoodMenu(filter = '') {
    const menuUl = document.getElementById('food-menu');
    if (!menuUl) return;
    const FOOD_MENU = getCurrentMenu();
    // Track items with qty > 0
    const qtyInputs = Array.from(menuUl.querySelectorAll('.food-qty'));
    const qtyMap = {};
    qtyInputs.forEach(input => {
        const idx = parseInt(input.getAttribute('data-idx'));
        const val = parseInt(input.value) || 0;
        if (val > 0) qtyMap[idx] = val;
    });
    let filtered = [];
    if (filter) {
        filtered = FOOD_MENU.map((item, idx) => ({item, idx}))
            .filter(obj => obj.item.name.toLowerCase().includes(filter.toLowerCase()));
    }
    // Always show items with qty > 0
    const alwaysShow = Object.keys(qtyMap).map(i => ({item: FOOD_MENU[i], idx: parseInt(i)}));
    // Merge, avoiding duplicates
    const merged = [];
    const seen = new Set();
    alwaysShow.concat(filtered).forEach(obj => {
        if (!seen.has(obj.idx)) {
            merged.push(obj);
            seen.add(obj.idx);
        }
    });
    if (!filter && merged.length === 0) {
        menuUl.style.display = 'none';
        menuUl.innerHTML = '';
        return;
    }
    menuUl.style.display = '';
    menuUl.innerHTML = '';
    merged.forEach(({item, idx}) => {
        const value = qtyMap[idx] !== undefined ? qtyMap[idx] : 0;
        const li = document.createElement('li');
        li.innerHTML = `
            <input type="number" min="0" value="${value}" data-idx="${idx}" class="food-qty" style="width:38px;"> ${item.name} (Rs.${item.price.toFixed(2)})
        `;
        menuUl.appendChild(li);
    });
}

function renderEmployeeSelect(filter = '') {
    const select = document.getElementById('employee-select');
    if (!select) return;
    const employees = loadData('employees', []);
    let filtered = employees;
    if (filter) {
        filtered = employees.filter(emp =>
            emp.name.toLowerCase().includes(filter.toLowerCase()) ||
            emp.email.toLowerCase().includes(filter.toLowerCase()) ||
            emp.phone.toLowerCase().includes(filter.toLowerCase())
        );
    }
    select.innerHTML = filtered.length === 0
        ? '<option value="">No employee found</option>'
        : filtered.map((emp, idx) => `<option value="${employees.indexOf(emp)}">${emp.name} (${emp.email})</option>`).join('');
}

function calculateTotals() {
    const FOOD_MENU = getCurrentMenu();
    let total = 0;
    document.querySelectorAll('.food-qty').forEach((input, idx) => {
        const qty = parseInt(input.value) || 0;
        const realIdx = parseInt(input.getAttribute('data-idx'));
        if (FOOD_MENU[realIdx]) {
            total += qty * FOOD_MENU[realIdx].price;
        }
    });
    
    if (document.getElementById('total')) document.getElementById('total').textContent = total.toFixed(2);
    return { total };
}

function handleOrderForm(e) {
    e.preventDefault();
    const empIdx = document.getElementById('employee-select').value;
    const employees = loadData('employees', []);
    const FOOD_MENU = getCurrentMenu();
    if (!empIdx || !employees[empIdx]) {
        alert('Please select an employee.');
        return;
    }
    const items = [];
    document.querySelectorAll('.food-qty').forEach((input) => {
        const qty = parseInt(input.value) || 0;
        const realIdx = parseInt(input.getAttribute('data-idx'));
        if (qty > 0 && FOOD_MENU[realIdx]) {
            items.push({ name: FOOD_MENU[realIdx].name, price: FOOD_MENU[realIdx].price, qty });
        }
    });
    if (items.length === 0) {
        alert('Please select at least one item.');
        return;
    }
    const payment = document.getElementById('payment-method').value;
    if (!payment) {
        alert('Please select a payment method.');
        return;
    }
    const { total } = calculateTotals();
    const order = {
        employee: employees[empIdx],
        items,
        total,
        payment,
        timestamp: new Date().toISOString()
    };
    const orders = loadData('orders', []);
    orders.push(order);
    saveData('orders', orders);
    document.getElementById('order-form').reset();
    renderFoodMenu();
    calculateTotals();
    alert('Order submitted!');
}

// --- Order History Page ---
function renderOrderHistory(filter = '') {
    const historyDiv = document.getElementById('order-history');
    if (!historyDiv) return;
    const orders = loadData('orders', []);
    const filtered = orders.filter(order => {
        const str = JSON.stringify(order).toLowerCase();
        return str.includes(filter.toLowerCase());
    });
    if (filtered.length === 0) {
        historyDiv.innerHTML = '<p>No orders found.</p>';
        return;
    }
    historyDiv.innerHTML = '';
    filtered.slice().reverse().forEach(order => {
        const date = new Date(order.timestamp);
        const paymentClass = {
            cash: 'payment-cash',
            credit: 'payment-credit',
            bank: 'payment-bank'
        }[order.payment] || '';
        const itemsList = order.items.map(i => `${i.qty} × ${i.name} (Rs.${i.price.toFixed(2)})`).join('<br>');
        historyDiv.innerHTML += `
            <div class="order-card ${paymentClass}">
                <div><strong>${date.toLocaleString()}</strong></div>
                <div>Employee: ${order.employee.name} (${order.employee.email}, ${order.employee.phone})</div>
                <div>Items:<br>${itemsList}</div>
                <div><strong>Total: Rs.${order.total.toFixed(2)}</strong></div>
                <div>Payment: <span class="${paymentClass}">${order.payment.charAt(0).toUpperCase() + order.payment.slice(1)}</span></div>
            </div>
        `;
    });
}

function clearData() {
    if (confirm('Are you sure you want to clear all order data?')) {
        localStorage.removeItem('orders');
        renderOrderHistory();
    }
}

function exportData() {
    const orders = loadData('orders', []);
    const blob = new Blob([JSON.stringify(orders, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orders_export.json';
    a.click();
    URL.revokeObjectURL(url);
}

// --- Reports Page (placeholder) ---
function renderReports() {
    const reportsDiv = document.getElementById('reports-content');
    if (!reportsDiv) return;
    // Placeholder: show total orders and most popular item
    const orders = loadData('orders', []);
    if (orders.length === 0) {
        reportsDiv.innerHTML = '<p>No orders to report.</p>';
        return;
    }
    // Popular item
    const itemCounts = {};
    orders.forEach(order => {
        order.items.forEach(item => {
            itemCounts[item.name] = (itemCounts[item.name] || 0) + item.qty;
        });
    });
    const popular = Object.entries(itemCounts).sort((a,b) => b[1]-a[1])[0];
    reportsDiv.innerHTML = `<p>Total Orders: <b>${orders.length}</b></p>` +
        (popular ? `<p>Most Popular Item: <b>${popular[0]}</b> (${popular[1]} sold)</p>` : '');
}

// --- Page Routing ---
window.addEventListener('DOMContentLoaded', () => {
    // Employees page
    if (document.getElementById('employee-form')) {
        renderEmployeeList();
        document.getElementById('employee-form').addEventListener('submit', handleEmployeeForm);
    }
    // Orders page
    if (document.getElementById('order-form') && document.getElementById('employee-select')) {
        renderEmployeeSelect();
        renderFoodMenu();
        calculateTotals();
        // Show employee details
        function showEmployeeDetails() {
            const select = document.getElementById('employee-select');
            const detailsDiv = document.getElementById('employee-details');
            const employees = loadData('employees', []);
            const idx = select.value;
            if (employees[idx]) {
                detailsDiv.textContent = `${employees[idx].name} | ${employees[idx].email} | ${employees[idx].phone}`;
            } else {
                detailsDiv.textContent = '';
            }
        }
        document.getElementById('employee-select').addEventListener('change', showEmployeeDetails);
        // Show order summary
        function showOrderSummary() {
            const summaryDiv = document.getElementById('order-summary');
            const FOOD_MENU = getCurrentMenu();
            const items = [];
            document.querySelectorAll('.food-qty').forEach((input) => {
                const qty = parseInt(input.value) || 0;
                const realIdx = parseInt(input.getAttribute('data-idx'));
                if (qty > 0 && FOOD_MENU[realIdx]) {
                    items.push(`${qty} × ${FOOD_MENU[realIdx].name}`);
                }
            });
            if (items.length > 0) {
                summaryDiv.style.display = '';
                summaryDiv.innerHTML = '<b>Order Summary:</b> ' + items.join(', ');
            } else {
                summaryDiv.style.display = 'none';
                summaryDiv.innerHTML = '';
            }
        }
        document.getElementById('order-form').addEventListener('input', showOrderSummary);
        // Clear all button
        document.getElementById('clear-all').onclick = function() {
            document.getElementById('order-form').reset();
            renderFoodMenu();
            calculateTotals();
            showOrderSummary();
            document.getElementById('employee-details').textContent = '';
        };
        // Highlight required fields if empty
        document.getElementById('order-form').addEventListener('submit', function(e) {
            let valid = true;
            this.querySelectorAll('[required]').forEach(field => {
                if (!field.value) {
                    field.style.borderColor = '#e53935';
                    valid = false;
                } else {
                    field.style.borderColor = '';
                }
            });
            if (!valid) {
                e.preventDefault();
                alert('Please fill all required fields.');
                return false;
            }
        }, true);
        // Confirmation dialog before submit
        document.getElementById('order-form').addEventListener('submit', function(e) {
            if (!confirm('Submit this order?')) {
                e.preventDefault();
                return false;
            }
        }, false);
        document.getElementById('order-form').addEventListener('input', calculateTotals);
        document.getElementById('order-form').addEventListener('submit', handleOrderForm);
        // Employee search
        const empSearch = document.getElementById('employee-search');
        if (empSearch) {
            empSearch.addEventListener('input', e => renderEmployeeSelect(e.target.value));
        }
        // Food search
        const foodSearch = document.getElementById('food-search');
        if (foodSearch) {
            foodSearch.addEventListener('input', e => renderFoodMenu(e.target.value));
        }
    }
    // Order history page
    if (document.getElementById('order-history')) {
        renderOrderHistory();
        const search = document.getElementById('search-orders');
        if (search) search.addEventListener('input', e => renderOrderHistory(e.target.value));
        const clearBtn = document.getElementById('clear-data');
        if (clearBtn) clearBtn.addEventListener('click', clearData);
        const exportBtn = document.getElementById('export-data');
        if (exportBtn) exportBtn.addEventListener('click', exportData);
    }
    // Reports page
    if (document.getElementById('reports-content')) {
        renderReports();
    }
});
