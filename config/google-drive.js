const { google } = require('googleapis');

let driveClient = null;
let sheetsClient = null;

function getAuth() {
  if (!process.env.GDRIVE_CLIENT_EMAIL || !process.env.GDRIVE_PRIVATE_KEY) {
    console.warn('Google Drive service account credentials not configured');
    return null;
  }

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GDRIVE_CLIENT_EMAIL,
      private_key: process.env.GDRIVE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    },
    scopes: [
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/spreadsheets.readonly',
    ],
  });
}

function getDriveClient() {
  if (!driveClient) {
    const auth = getAuth();
    if (!auth) return null;
    driveClient = google.drive({ version: 'v3', auth });
  }
  return driveClient;
}

function getSheetsClient() {
  if (!sheetsClient) {
    const auth = getAuth();
    if (!auth) return null;
    sheetsClient = google.sheets({ version: 'v4', auth });
  }
  return sheetsClient;
}

async function fetchExpensesFromSheet() {
  const sheets = getSheetsClient();
  if (!sheets) {
    console.warn('Sheets client not available');
    return [];
  }

  const sheetId = process.env.GSHEET_EXPENSES_SHEET_ID;
  if (!sheetId) {
    console.warn('Sheet ID not configured');
    return [];
  }

  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: 'A:H',
    });

    const rows = response.data.values || [];
    if (rows.length < 2) return [];

    const headers = rows[0].map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const expenses = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const expense = {};
      headers.forEach((header, index) => {
        expense[header] = row[index] || '';
      });

      expenses.push({
        date: expense.date || '',
        billRefNo: expense.bill_ref_no || expense.billrefno || expense['bill_ref#'] || '',
        category: expense.category || '',
        vendor: expense.vendor || '',
        description: expense.description || '',
        amount: parseFloat(expense.amount) || 0,
        paymentMode: expense.payment_mode || expense.paymentmode || '',
        receiptLink: expense.receipt_link || expense.receiptlink || '',
        raw: expense,
      });
    }

    return expenses;
  } catch (error) {
    console.error('Error fetching expenses from sheet:', error.message);
    return [];
  }
}

async function listDriveFiles(folderId) {
  const drive = getDriveClient();
  if (!drive) return [];

  try {
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType, webViewLink, webContentLink, createdTime, size)',
      pageSize: 1000,
    });

    return response.data.files || [];
  } catch (error) {
    console.error('Error listing Drive files:', error.message);
    return [];
  }
}

async function matchExpensesWithReceipts(expenses) {
  const folderId = process.env.GDRIVE_EXPENSES_FOLDER_ID;
  if (!folderId) return { expenses, unmatched: [] };

  const files = await listDriveFiles(folderId);
  const fileMap = new Map();

  files.forEach(file => {
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    fileMap.set(baseName.toLowerCase(), file);
  });

  const matched = [];
  const unmatched = [];

  expenses.forEach(expense => {
    const billRef = (expense.billRefNo || '').toLowerCase().trim();
    const file = fileMap.get(billRef);

    if (file) {
      matched.push({
        ...expense,
        receiptFile: file,
        receiptUrl: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
        hasReceipt: true
      });
    } else {
      unmatched.push(expense);
      matched.push({
        ...expense,
        receiptFile: null,
        receiptUrl: null,
        hasReceipt: false
      });
    }
  });

  return { expenses: matched, unmatched };
}

function getExpenseSummary(expenses) {
  const summary = {};
  let total = 0;

  expenses.forEach(exp => {
    const cat = exp.category || 'Uncategorized';
    const amt = parseFloat(exp.amount) || 0;
    summary[cat] = (summary[cat] || 0) + amt;
    total += amt;
  });

  return { categories: summary, total };
}

function getExpenseTrends(expenses) {
  const trends = {};

  expenses.forEach(exp => {
    if (!exp.date) return;
    const date = new Date(exp.date);
    if (isNaN(date)) return;

    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    trends[monthKey] = (trends[monthKey] || 0) + (parseFloat(exp.amount) || 0);
  });

  return Object.entries(trends)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => ({ month, amount }));
}

module.exports = {
  getDriveClient,
  getSheetsClient,
  fetchExpensesFromSheet,
  listDriveFiles,
  matchExpensesWithReceipts,
  getExpenseSummary,
  getExpenseTrends,
};
