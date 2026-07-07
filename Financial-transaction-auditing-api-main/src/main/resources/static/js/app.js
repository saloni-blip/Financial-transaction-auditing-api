// ==================== GLOBAL APP STATE & CONSTANTS ====================
const API_URL = window.location.origin;
let jwtToken = localStorage.getItem('jwt_token') || null;
let currentTransactionsList = [];

// ==================== DOM ELEMENTS ====================
const loginContainer = document.getElementById('login-container');
const dashboardContainer = document.getElementById('dashboard-container');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');

// Navigation
const navItems = document.querySelectorAll('.nav-item');
const viewSections = document.querySelectorAll('.view-section');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');
const userDisplayName = document.getElementById('user-display-name');
const btnLogout = document.getElementById('btn-logout');

// Forms
const quickIngestForm = document.getElementById('quick-ingest-form');
const ingestFormFull = document.getElementById('ingest-form-full');

// Stats Elements
const statTotalTx = document.getElementById('stat-total-tx');
const statFlaggedTx = document.getElementById('stat-flagged-tx');
const statAvgRisk = document.getElementById('stat-avg-risk');

// Tables
const dashboardTableBody = document.getElementById('dashboard-recent-table-body');
const ledgerTableBody = document.getElementById('ledger-table-body');
const ledgerSearch = document.getElementById('ledger-search');
const btnRefreshDashboard = document.getElementById('btn-refresh-dashboard');
const btnRefreshLedger = document.getElementById('btn-refresh-ledger');

// Modal Elements
const inspectorModal = document.getElementById('inspector-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const modalTxId = document.getElementById('modal-tx-id');
const modalTimestamp = document.getElementById('modal-timestamp');
const modalAuditedBy = document.getElementById('modal-audited-by');
const modalDecision = document.getElementById('modal-decision');
const modalFlaggedReason = document.getElementById('modal-flagged-reason');

// Toast Element
const toast = document.getElementById('toast');
const toastIcon = document.getElementById('toast-icon');
const toastText = document.getElementById('toast-text');

// ==================== APP INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
    if (jwtToken) {
        showDashboard();
    } else {
        showLogin();
    }
});

// ==================== UI STATE SWITCHERS ====================
function showLogin() {
    loginContainer.classList.add('active-flex');
    loginContainer.classList.remove('hidden');
    dashboardContainer.classList.add('hidden');
    dashboardContainer.classList.remove('active-flex');
    loginForm.reset();
}

function showDashboard() {
    loginContainer.classList.add('hidden');
    loginContainer.classList.remove('active-flex');
    dashboardContainer.classList.remove('hidden');
    
    // Set username
    const username = localStorage.getItem('username') || 'Auditor';
    userDisplayName.textContent = username;
    
    // Load fresh data
    loadAllData();
}

// Navigation Handling
navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Remove active class from all items
        navItems.forEach(nav => nav.classList.remove('active'));
        // Add active class to clicked item
        item.classList.add('active');
        
        // Hide all view sections
        viewSections.forEach(section => section.classList.add('hidden'));
        
        // Show target section
        const targetId = item.getAttribute('data-target');
        const targetSection = document.getElementById(targetId);
        targetSection.classList.remove('hidden');
        
        // Update headers based on active tab
        updateHeaders(targetId);
    });
});

function updateHeaders(targetId) {
    if (targetId === 'dashboard-content') {
        pageTitle.textContent = 'Real-Time Surveillance';
        pageSubtitle.textContent = 'Continuous anomaly heuristics and transaction auditing stream.';
    } else if (targetId === 'ingest-content') {
        pageTitle.textContent = 'Ingest Logs';
        pageSubtitle.textContent = 'Manually feed a financial log into the surveillance stream.';
    } else if (targetId === 'ledger-content') {
        pageTitle.textContent = 'Audit Ledger';
        pageSubtitle.textContent = 'Complete database registry of all processed financial transfers.';
    }
}

// ==================== AUTHENTICATION FLOW ====================
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    
    const usernameInput = document.getElementById('username').value;
    const passwordInput = document.getElementById('password').value;
    
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameInput, password: passwordInput })
        });
        
        if (!response.ok) {
            throw new Error('Authentication failed');
        }
        
        const data = await response.json();
        jwtToken = data.token;
        
        // Store in localStorage
        localStorage.setItem('jwt_token', jwtToken);
        localStorage.setItem('username', usernameInput);
        
        showToast('Login Successful!', 'success');
        showDashboard();
    } catch (err) {
        console.error('Authentication Error:', err);
        loginError.classList.remove('hidden');
    }
});

// Logout Action
btnLogout.addEventListener('click', () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('username');
    jwtToken = null;
    showToast('Logged Out Successfully', 'info');
    showLogin();
});

// ==================== DATA FETCHING & RENDERING ====================
async function loadAllData() {
    if (!jwtToken) return;
    
    try {
        const response = await fetch(`${API_URL}/api/transactions`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${jwtToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.status === 403) {
            // Token expired or invalid
            handleSessionExpiry();
            return;
        }
        
        if (!response.ok) {
            throw new Error('Failed to retrieve transactions');
        }
        
        const data = await response.json();
        currentTransactionsList = data.sort((a, b) => b.id - a.id); // Sort descending by ID
        
        // Process metrics and tables
        calculateMetrics(currentTransactionsList);
        renderRecentTable(currentTransactionsList);
        renderLedgerTable(currentTransactionsList);
        
    } catch (err) {
        console.error('Data loading error:', err);
        showToast('Error fetching transaction logs', 'error');
    }
}

// Calculate dashboard cards values
function calculateMetrics(txs) {
    const total = txs.length;
    const flagged = txs.filter(tx => tx.status === 'FLAGGED_FOR_REVIEW').length;
    
    let avgRisk = 0;
    if (total > 0) {
        const sumRisk = txs.reduce((sum, tx) => sum + (tx.riskScore || 0), 0);
        avgRisk = sumRisk / total;
    }
    
    statTotalTx.textContent = total;
    statFlaggedTx.textContent = flagged;
    statAvgRisk.textContent = avgRisk.toFixed(2);
}

// Render Dashboard View table (Recent 5)
function renderRecentTable(txs) {
    dashboardTableBody.innerHTML = '';
    const recent = txs.slice(0, 5);
    
    if (recent.length === 0) {
        dashboardTableBody.innerHTML = `<tr><td colspan="7" class="text-center subtitle">No transactions processed in this session yet.</td></tr>`;
        return;
    }
    
    recent.forEach(tx => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="font-bold">${tx.transactionId}</td>
            <td>${tx.sender}</td>
            <td>${tx.receiver}</td>
            <td>${formatCurrency(tx.amount, tx.currency)}</td>
            <td>${renderRiskBadge(tx.riskScore)}</td>
            <td>${renderStatusBadge(tx.status)}</td>
            <td>
                <button class="btn-action" onclick="inspectAuditLog('${tx.transactionId}')">
                    <i class="fa-solid fa-file-invoice"></i> Inspect
                </button>
            </td>
        `;
        dashboardTableBody.appendChild(row);
    });
}

// Render Ledger View table
function renderLedgerTable(txs) {
    ledgerTableBody.innerHTML = '';
    
    if (txs.length === 0) {
        ledgerTableBody.innerHTML = `<tr><td colspan="8" class="text-center subtitle">No transaction records found.</td></tr>`;
        return;
    }
    
    txs.forEach(tx => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="font-bold">${tx.transactionId}</td>
            <td class="subtitle">${formatDate(tx.timestamp)}</td>
            <td>${tx.sender}</td>
            <td>${tx.receiver}</td>
            <td>${formatCurrency(tx.amount, tx.currency)}</td>
            <td>${renderRiskBadge(tx.riskScore)}</td>
            <td>${renderStatusBadge(tx.status)}</td>
            <td>
                <button class="btn-action" onclick="inspectAuditLog('${tx.transactionId}')">
                    <i class="fa-solid fa-file-invoice"></i> Inspect
                </button>
            </td>
        `;
        ledgerTableBody.appendChild(row);
    });
}

// Refresh Actions
btnRefreshDashboard.addEventListener('click', loadAllData);
btnRefreshLedger.addEventListener('click', loadAllData);

// ==================== SEARCH / FILTERING ====================
ledgerSearch.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    if (!query) {
        renderLedgerTable(currentTransactionsList);
        return;
    }
    
    const filtered = currentTransactionsList.filter(tx => 
        tx.transactionId.toLowerCase().includes(query) ||
        tx.sender.toLowerCase().includes(query) ||
        tx.receiver.toLowerCase().includes(query) ||
        (tx.status && tx.status.toLowerCase().includes(query))
    );
    
    renderLedgerTable(filtered);
});

// ==================== TRANSACTION INGESTION ====================
async function submitTransaction(txData, formToReset) {
    if (!jwtToken) return;
    
    try {
        const response = await fetch(`${API_URL}/api/transactions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${jwtToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(txData)
        });
        
        if (response.status === 403) {
            handleSessionExpiry();
            return;
        }
        
        if (!response.ok) {
            throw new Error('Failed to submit transaction');
        }
        
        const result = await response.json();
        showToast(`Log ${result.transactionId} Ingested successfully!`, 'success');
        
        if (formToReset) {
            formToReset.reset();
            // Pre-fill default currency
            const currencyField = formToReset.querySelector('#tx-currency') || formToReset.querySelector('#ingest-tx-currency');
            if (currencyField) currencyField.value = 'USD';
        }
        
        // Reload all metrics & lists
        loadAllData();
        
    } catch (err) {
        console.error('Ingestion error:', err);
        showToast('Error ingesting transaction log', 'error');
    }
}

// Form Handlers
quickIngestForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txData = {
        transactionId: document.getElementById('tx-id').value,
        type: document.getElementById('tx-type').value,
        sender: document.getElementById('tx-sender').value,
        receiver: document.getElementById('tx-receiver').value,
        amount: parseFloat(document.getElementById('tx-amount').value),
        currency: document.getElementById('tx-currency').value
    };
    submitTransaction(txData, quickIngestForm);
});

ingestFormFull.addEventListener('submit', (e) => {
    e.preventDefault();
    const txData = {
        transactionId: document.getElementById('ingest-tx-id').value,
        type: document.getElementById('ingest-tx-type').value,
        sender: document.getElementById('ingest-tx-sender').value,
        receiver: document.getElementById('ingest-tx-receiver').value,
        amount: parseFloat(document.getElementById('ingest-tx-amount').value),
        currency: document.getElementById('ingest-ingest-tx-currency') ? document.getElementById('ingest-ingest-tx-currency').value : 'USD'
    };
    submitTransaction(txData, ingestFormFull);
});

// ==================== SPARK AUDIT LOG INSPECTOR ====================
window.inspectAuditLog = async function(transactionId) {
    if (!jwtToken) return;
    
    try {
        const response = await fetch(`${API_URL}/api/transactions/${transactionId}/audit-logs`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${jwtToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.status === 403) {
            handleSessionExpiry();
            return;
        }
        
        if (!response.ok) {
            throw new Error('Failed to retrieve audit log');
        }
        
        const logs = await response.json();
        
        // Render Modal details
        modalTxId.textContent = transactionId;
        
        if (logs && logs.length > 0) {
            const audit = logs[0];
            modalTimestamp.textContent = formatDate(audit.auditTimestamp);
            modalAuditedBy.textContent = audit.auditedBy || 'SparkAutomatedSurveillance';
            modalDecision.textContent = audit.status;
            
            // Stylize Decision badge
            if (audit.status === 'PASSED') {
                modalDecision.className = 'detail-value font-bold badge badge-green';
                modalFlaggedReason.className = 'anomaly-report-box';
                modalFlaggedReason.textContent = audit.flaggedReason || 'Transaction verified. Risk score analysis returned low probability anomaly heuristics.';
            } else {
                modalDecision.className = 'detail-value font-bold badge badge-red';
                modalFlaggedReason.className = 'anomaly-report-box highlight-anomaly';
                modalFlaggedReason.textContent = audit.flaggedReason || 'Warning: Transaction flagged due to multiple high-risk anomalies calculated by Apache Spark.';
            }
        } else {
            // Default placeholder in case H2 memory gets cleared or delay in async logging
            modalTimestamp.textContent = 'Awaiting async logging...';
            modalAuditedBy.textContent = 'SparkAutomatedSurveillance';
            modalDecision.textContent = 'PROCESSING';
            modalDecision.className = 'detail-value font-bold badge badge-yellow';
            modalFlaggedReason.className = 'anomaly-report-box';
            modalFlaggedReason.textContent = 'Spark is running background statistics evaluation. Please refresh the log details in a few seconds.';
        }
        
        // Open Modal
        inspectorModal.classList.remove('hidden');
        inspectorModal.classList.add('active-flex');
        
    } catch (err) {
        console.error('Audit inspect error:', err);
        showToast('Error fetching Spark audit details', 'error');
    }
};

// Close modal handlers
btnCloseModal.addEventListener('click', () => {
    inspectorModal.classList.add('hidden');
    inspectorModal.classList.remove('active-flex');
});

inspectorModal.addEventListener('click', (e) => {
    if (e.target === inspectorModal) {
        inspectorModal.classList.add('hidden');
        inspectorModal.classList.remove('active-flex');
    }
});

// ==================== FORMATTERS & UTILITIES ====================
function formatCurrency(amount, currency) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD'
    }).format(amount);
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    try {
        const date = new Date(dateString);
        return date.toLocaleString();
    } catch (e) {
        return dateString;
    }
}

function renderRiskBadge(riskScore) {
    const val = riskScore || 0;
    if (val < 0.3) {
        return `<span class="badge badge-green"><i class="fa-solid fa-circle-check"></i> ${val.toFixed(2)}</span>`;
    } else if (val < 0.6) {
        return `<span class="badge badge-yellow"><i class="fa-solid fa-circle-minus"></i> ${val.toFixed(2)}</span>`;
    } else {
        return `<span class="badge badge-red"><i class="fa-solid fa-triangle-exclamation"></i> ${val.toFixed(2)}</span>`;
    }
}

function renderStatusBadge(status) {
    if (status === 'PASSED') {
        return `<span class="badge badge-green">PASSED</span>`;
    } else if (status === 'FLAGGED_FOR_REVIEW') {
        return `<span class="badge badge-red">FLAGGED</span>`;
    } else {
        return `<span class="badge badge-yellow">${status || 'UNKNOWN'}</span>`;
    }
}

// Notification Toasts
function showToast(message, type = 'success') {
    toastText.textContent = message;
    
    // Set icons and classes
    toast.className = 'toast'; // reset class list
    if (type === 'success') {
        toastIcon.className = 'fa-solid fa-circle-check';
    } else if (type === 'error') {
        toastIcon.className = 'fa-solid fa-circle-exclamation';
        toast.classList.add('toast-error');
    } else {
        toastIcon.className = 'fa-solid fa-circle-info';
    }
    
    toast.classList.remove('hidden');
    
    // Hide toast after 3.5s
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3500);
}

function handleSessionExpiry() {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('username');
    jwtToken = null;
    showToast('Session Expired. Please log in again.', 'error');
    showLogin();
}
