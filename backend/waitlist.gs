/**
 * THRUM waitlist + newsletter backend (Google Apps Script web app)
 *
 * The website sends every sign-up here. This script writes it into a Google Sheet
 * in YOUR Google account. Nobody else can see the sheet.
 *
 * Setup (about 5 minutes, once):
 *  1. Go to https://script.google.com, click "New project", name it "THRUM waitlist".
 *  2. Delete the sample code, paste this whole file, click Save.
 *  3. Choose the function "setup" and click Run. Allow the permissions (your account only).
 *     The Execution log shows the link to the new "THRUM Waitlist" sheet.
 *  4. Click Deploy > New deployment > type "Web app".
 *       Execute as: Me    Who has access: Anyone
 *     Click Deploy and copy the "Web app URL" (ends in /exec).
 *  5. Paste that URL into js/config.js as "endpoint" and push.
 * If you change this code later: Deploy > Manage deployments > Edit > Version "New version".
 *
 * Columns: Newsletter is only "yes" when the person ticked the separate newsletter box.
 * Email only those people with the newsletter; everyone else gets waitlist/pilot news only.
 */

var SHEET_NAME = 'Sign-ups';
var HEADERS = ['Time', 'First name', 'Email', 'Goal', 'Newsletter', 'Waitlist consent', 'Source'];

function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('THRUM Waitlist');
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0].setName(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  props.setProperty('SHEET_ID', ss.getId());
  Logger.log('Sheet: ' + ss.getUrl());
}

function getSheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) { setup(); id = PropertiesService.getScriptProperties().getProperty('SHEET_ID'); }
  return SpreadsheetApp.openById(id).getSheetByName(SHEET_NAME);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Strip line breaks and leading formula characters so nothing runs as a formula in the sheet.
function clean_(v, max) {
  return String(v || '').replace(/[\r\n\t]+/g, ' ').replace(/^[=+\-@]+/, '').trim().slice(0, max);
}

// GET -> {"ok":true,"count":N}
function doGet() {
  var sheet = getSheet_();
  return json_({ ok: true, count: Math.max(0, sheet.getLastRow() - 1) });
}

// POST (form fields) -> {"ok":true,"duplicate":false}
function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return json_({ ok: true }); // honeypot: bots fill the hidden field
  var email = clean_(p.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false, error: 'email' });
  if (p.consent !== 'yes') return json_({ ok: false, error: 'consent' });
  var newsletter = p.newsletter === 'yes' ? 'yes' : 'no';

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getSheet_();
    var last = sheet.getLastRow();
    if (last > 1) {
      var emails = sheet.getRange(2, 3, last - 1, 1).getValues().map(function (r) { return String(r[0]).toLowerCase(); });
      var idx = emails.indexOf(email);
      if (idx !== -1) {
        // Same email again: add new optional answers and a newsletter opt-in; never remove an opt-in here.
        var row = idx + 2;
        if (p.name) sheet.getRange(row, 2).setValue(clean_(p.name, 80));
        if (p.moment) sheet.getRange(row, 4).setValue(clean_(p.moment, 80));
        if (newsletter === 'yes') sheet.getRange(row, 5).setValue('yes');
        return json_({ ok: true, duplicate: true });
      }
    }
    sheet.appendRow([new Date(), clean_(p.name, 80), email, clean_(p.moment, 80), newsletter, 'yes', clean_(p.source, 60)]);
    return json_({ ok: true, duplicate: false });
  } finally {
    lock.releaseLock();
  }
}
