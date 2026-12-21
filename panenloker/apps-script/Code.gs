/**
 * PanenLoker — Google Apps Script Web App (Code.gs)
 *
 * Panduan Pemasangan:
 * 1. Buka Google Sheets baru, klik menu Extensions > Apps Script.
 * 2. Salin seluruh kode ini ke dalam berkas Code.gs dan simpan (Ctrl+S).
 * 3. Jalankan fungsi setupInitialSheet() sekali lewat tombol "Run" untuk memberikan izin akses.
 * 4. Klik "Deploy" > "New deployment" > pilih jenis "Web app".
 * 5. Atur "Execute as: Me" (Jalankan sebagai saya) dan "Who has access: Anyone" (Siapa saja).
 * 6. Salin URL Web App yang dihasilkan ke halaman Pengaturan PanenLoker.
 */

var DEFAULT_SHEET_NAME = 'Loker-Utama';

var HEADERS = [
  'Tanggal Simpan',
  'Sumber',
  'Kata Kunci',
  'Judul',
  'Perusahaan',
  'Lokasi',
  'Tipe Kerja',
  'Gaji',
  'Tanggal Posting',
  'URL',
  'Deskripsi Ringkas',
  'Status',
  'Keterampilan',
  'Skor Relevansi'
];

function setupInitialSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheetWithHeaders(ss, DEFAULT_SHEET_NAME);
}

function ensureSheetWithHeaders(ss, sheetName) {
  var targetName = sheetName || DEFAULT_SHEET_NAME;
  var sheet = ss.getSheetByName(targetName);
  if (!sheet) {
    sheet = ss.insertSheet(targetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#d1fae5');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets().map(function(s) { return s.getName(); });
  return jsonResponse({
    status: 'success',
    message: 'Web App PanenLoker aktif.',
    sheets: sheets
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);

  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var action = payload.action || 'appendJobs';
    var sheetName = payload.sheetName || DEFAULT_SHEET_NAME;
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'createSheet') {
      ensureSheetWithHeaders(ss, sheetName);
      return jsonResponse({
        status: 'success',
        message: 'Sheet "' + sheetName + '" siap digunakan.',
        sheetName: sheetName
      });
    }

    var sheet = ensureSheetWithHeaders(ss, sheetName);
    var jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
    if (jobs.length === 0) {
      return jsonResponse({
        status: 'success',
        message: 'Tidak ada baris baru untuk ditambahkan.',
        inserted: 0,
        skippedDuplicates: 0
      });
    }

    // Ambil seluruh URL yang sudah ada di kolom 10 (URL) untuk mencegah duplikat
    var existingUrls = {};
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var urlValues = sheet.getRange(2, 10, lastRow - 1, 1).getValues();
      for (var i = 0; i < urlValues.length; i++) {
        var u = String(urlValues[i][0] || '').trim();
        if (u) existingUrls[u] = true;
      }
    }

    var rowsToAppend = [];
    var skippedDuplicates = 0;

    for (var j = 0; j < jobs.length; j++) {
      var item = jobs[j];
      var canonical = String(item.canonicalUrl || item.url || '').trim();
      if (canonical && existingUrls[canonical]) {
        skippedDuplicates++;
        continue;
      }
      if (canonical) {
        existingUrls[canonical] = true;
      }
      rowsToAppend.push([
        item.savedAt || new Date().toISOString(),
        item.source || '',
        item.keyword || '',
        item.title || '',
        item.company || '',
        item.location || '',
        item.employmentType || '',
        item.salary || '',
        item.postedAt || '',
        canonical || item.url || '',
        item.descriptionSnippet || '',
        item.status || 'Baru',
        item.skills || '',
        item.relevanceScore || ''
      ]);
    }

    if (rowsToAppend.length > 0) {
      sheet
        .getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, HEADERS.length)
        .setValues(rowsToAppend);
    }

    return jsonResponse({
      status: 'success',
      message: rowsToAppend.length + ' lowongan baru ditulis ke "' + sheetName + '" (' + skippedDuplicates + ' duplikat dilewati).',
      inserted: rowsToAppend.length,
      skippedDuplicates: skippedDuplicates,
      sheetName: sheetName
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      message: 'Galat Apps Script: ' + String(err)
    });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
