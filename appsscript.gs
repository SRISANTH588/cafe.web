// =============================================
// AYYAN CAFE - Google Apps Script
// Paste this ENTIRE file into Google Apps Script
// Then: Deploy > New Deployment > Web App
// Execute as: Me | Who has access: Anyone
// =============================================

var SHEET_NAME = 'Orders';

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Token', 'Date', 'Time', 'Items', 'Total', 'Payment', 'Status', 'Note', 'OrderType', 'Timestamp']);
  }
  return sheet;
}

function doGet(e) {
  var props = PropertiesService.getScriptProperties();
  var output = {};

  // payment.html sends paid notification via GET image pixel
  if (e.parameter.paid) {
    try {
      var paidData = JSON.parse(decodeURIComponent(e.parameter.paid));
      props.setProperty('paidNotification', JSON.stringify(paidData));
      // Remove from pending orders
      var pendingRaw = props.getProperty('pendingOrders');
      var pending = pendingRaw ? JSON.parse(pendingRaw) : [];
      pending = pending.filter(function(o) { return o.token !== paidData.paidToken; });
      props.setProperty('pendingOrders', JSON.stringify(pending));
    } catch(err) {}
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // payment.html polls this to get pending orders
  if (e.parameter.getpaid) {
    var paidRaw = props.getProperty('paidNotification');
    if (paidRaw) {
      output = JSON.parse(paidRaw);
    } else {
      output = {};
    }
    return ContentService.createTextOutput(JSON.stringify(output))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // cafe.html clears paid notification after receiving it
  if (e.parameter.clearpaid) {
    props.deleteProperty('paidNotification');
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Save cafe name
  if (e.parameter.setname) {
    props.setProperty('cafeName', e.parameter.setname);
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Save order via GET ?data= (fallback)
  if (e.parameter.data) {
    try {
      var orderData = JSON.parse(decodeURIComponent(e.parameter.data));
      var pendingRaw = props.getProperty('pendingOrders');
      var pending = pendingRaw ? JSON.parse(pendingRaw) : [];
      // Remove duplicate token if exists
      pending = pending.filter(function(o) { return o.token !== orderData.token; });
      pending.unshift(orderData);
      if (pending.length > 20) pending = pending.slice(0, 20);
      props.setProperty('pendingOrders', JSON.stringify(pending));
    } catch(err) {}
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // payment.html polls ?t=... — return pending orders + cafeName
  var pendingRaw = props.getProperty('pendingOrders');
  var pending = pendingRaw ? JSON.parse(pendingRaw) : [];
  var cafeName = props.getProperty('cafeName') || '';

  output = {
    orders: pending,
    cafeName: cafeName
  };

  return ContentService.createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var props = PropertiesService.getScriptProperties();

  try {
    var data = JSON.parse(e.postData.contents);

    // payment.html sends ?paid= via GET image pixel, but handle POST paid too
    if (data.paid) {
      props.setProperty('paidNotification', JSON.stringify(data.paid));
      // Remove from pending orders
      var pendingRaw = props.getProperty('pendingOrders');
      var pending = pendingRaw ? JSON.parse(pendingRaw) : [];
      pending = pending.filter(function(o) { return o.token !== data.paid.paidToken; });
      props.setProperty('pendingOrders', JSON.stringify(pending));
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // cafe.html sends currentPayment via POST
    if (data.currentPayment) {
      var orderData = data.currentPayment;
      var pendingRaw2 = props.getProperty('pendingOrders');
      var pending2 = pendingRaw2 ? JSON.parse(pendingRaw2) : [];
      // Remove duplicate token
      pending2 = pending2.filter(function(o) { return o.token !== orderData.token; });
      pending2.unshift(orderData);
      if (pending2.length > 20) pending2 = pending2.slice(0, 20);
      props.setProperty('pendingOrders', JSON.stringify(pending2));

      // Also save to sheet
      try {
        var sheet = getSheet();
        sheet.appendRow([
          orderData.token,
          new Date().toLocaleDateString('en-IN'),
          new Date().toLocaleTimeString('en-IN'),
          JSON.stringify(orderData.items),
          orderData.total,
          'online',
          'pending',
          '',
          '',
          Date.now()
        ]);
      } catch(sheetErr) {}

      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Legacy: cafe.html sends { order: {...} }
    if (data.order) {
      try {
        var sheet2 = getSheet();
        var order = data.order;
        sheet2.appendRow([
          order.token,
          order.date,
          order.time,
          JSON.stringify(order.items),
          order.total,
          order.payment,
          order.status,
          order.note || '',
          order.orderType || '',
          data.timestamp || Date.now()
        ]);
      } catch(sheetErr2) {}
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
