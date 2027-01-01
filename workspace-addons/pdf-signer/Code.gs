/**
 * Open Doors PDF Signer: Google Drive add-on.
 *
 * Select a PDF in Google Drive, open the signer, draw or type a signature,
 * and save a signed copy next to the original. The PDF is processed in the
 * signer page in your browser with pdf-lib; this script only reads the file
 * you chose and saves the new copy, using the drive.file scope (access to
 * files you pick, not your whole Drive). Nothing is stored anywhere else.
 */

var MAX_BYTES = 25 * 1024 * 1024;
var PDF_MIME = 'application/pdf';
var PRIVACY_URL = 'https://nicholai.online/pdf-signer/privacy';
var SUPPORT_URL = 'https://nicholai.online/pdf-signer/support';
var TERMS_URL = 'https://nicholai.online/pdf-signer/terms';

// ---- Pure helpers (also exercised by the repository's Node tests) --------

function isPdfItem(item) {
  return Boolean(item) && item.mimeType === PDF_MIME;
}

function signedFileName(name) {
  var base = String(name || 'document').replace(/\.pdf$/i, '');
  return base + '-signed.pdf';
}

function isDriveId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{10,200}$/.test(value);
}

function multipartBody(boundary, metadata, base64Pdf) {
  return [
    '--' + boundary,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    '--' + boundary,
    'Content-Type: ' + PDF_MIME,
    'Content-Transfer-Encoding: base64',
    '',
    base64Pdf,
    '--' + boundary + '--',
    ''
  ].join('\r\n');
}

// ---- Add-on cards ----------------------------------------------------------

function onHomepage() {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('Open Doors PDF Signer'))
    .addSection(CardService.newCardSection()
      .addWidget(CardService.newTextParagraph().setText(
        'Select one PDF in Google Drive to sign it. You draw or type your signature, choose the pages ' +
        'and position, and a signed copy is saved next to the original. Your original is not changed.'))
      .addWidget(CardService.newTextParagraph().setText(
        'This adds a visible signature mark. It is not a certificate-based digital signature and does not verify identity.'))
      .addWidget(CardService.newTextButton().setText('Privacy')
        .setOpenLink(CardService.newOpenLink().setUrl(PRIVACY_URL)))
      .addWidget(CardService.newTextButton().setText('Terms')
        .setOpenLink(CardService.newOpenLink().setUrl(TERMS_URL)))
      .addWidget(CardService.newTextButton().setText('Support')
        .setOpenLink(CardService.newOpenLink().setUrl(SUPPORT_URL))))
    .build();
}

function onDriveItemsSelected(event) {
  var items = (event && event.drive && event.drive.selectedItems) || [];
  if (items.length !== 1 || !isPdfItem(items[0])) {
    return messageCard('Select one PDF', 'Choose a single PDF file in Drive to sign it.');
  }
  var item = items[0];
  var cursor = event.drive.activeCursorItem || item;
  if (!cursor.addonHasFileScopePermission) {
    return CardService.newCardBuilder()
      .setHeader(CardService.newCardHeader().setTitle('Sign ' + item.title))
      .addSection(CardService.newCardSection()
        .addWidget(CardService.newTextParagraph().setText(
          'Allow the signer to open this one file. It will not see your other files.'))
        .addWidget(CardService.newTextButton().setText('Allow access to this PDF')
          .setOnClickAction(CardService.newAction().setFunctionName('requestFileAccess')
            .setParameters({ id: item.id }))))
      .build();
  }
  var deployedUrl = ScriptApp.getService().getUrl();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(deployedUrl || '')) {
    return messageCard('Signer is not available', 'The signer web app needs a published deployment before it can open PDFs.');
  }
  var url = deployedUrl + '?fileId=' + encodeURIComponent(item.id);
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('Sign ' + item.title))
    .addSection(CardService.newCardSection()
      .addWidget(CardService.newTextParagraph().setText(
        'The signer opens in a new tab. A signed copy is saved in the same folder.'))
      .addWidget(CardService.newTextButton().setText('Open signer')
        .setOpenLink(CardService.newOpenLink().setUrl(url)
          .setOpenAs(CardService.OpenAs.FULL_SIZE).setOnClose(CardService.OnClose.RELOAD_ADD_ON))))
    .build();
}

function requestFileAccess(event) {
  return CardService.newDriveItemsSelectedActionResponseBuilder()
    .requestFileScope(event.parameters.id)
    .build();
}

function messageCard(title, text) {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle(title))
    .addSection(CardService.newCardSection().addWidget(CardService.newTextParagraph().setText(text)))
    .build();
}

// ---- Signer web page -----------------------------------------------------

function doGet(event) {
  var fileId = event && event.parameter && event.parameter.fileId;
  var template = HtmlService.createTemplateFromFile('Sign');
  template.fileId = isDriveId(fileId) ? fileId : '';
  return template.evaluate()
    .setTitle('Open Doors PDF Signer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function driveRequest_(url, options) {
  options = options || {};
  options.headers = Object.assign({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, options.headers || {});
  options.muteHttpExceptions = true;
  var response = UrlFetchApp.fetch(url, options);
  var code = response.getResponseCode();
  if (options.method === 'post' && (code < 200 || code >= 300)) {
    var reason;
    try {
      var detail = JSON.parse(response.getContentText()).error;
      reason = detail && detail.errors && detail.errors[0] && detail.errors[0].reason;
    } catch (ignored) {}
    var writeError = new Error('Google Drive refused the save (HTTP ' + code + ').');
    writeError.folderUnavailable = (code === 403 && reason === 'insufficientFilePermissions') ||
      (code === 404 && reason === 'notFound');
    writeError.definitiveFailure = code >= 400 && code < 500 && code !== 408;
    throw writeError;
  }
  if (code === 404 || code === 403) {
    throw new Error('The signer cannot open this file. Select it in Drive and choose Allow access first.');
  }
  if (code < 200 || code >= 300) throw new Error('Google Drive returned an error (' + code + ').');
  return response;
}

/** Called from the signer page: returns the chosen PDF as base64. */
function getPdf(fileId) {
  if (!isDriveId(fileId)) throw new Error('No file was chosen.');
  var meta = JSON.parse(driveRequest_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) +
    '?fields=id,name,mimeType,size,parents&supportsAllDrives=true').getContentText());
  if (meta.mimeType !== PDF_MIME) throw new Error('This file is not a PDF.');
  if (Number(meta.size) > MAX_BYTES) throw new Error('This PDF is larger than 25 MB.');
  var bytes = driveRequest_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) +
    '?alt=media&supportsAllDrives=true').getContent();
  return { name: meta.name, data: Utilities.base64Encode(bytes) };
}

/** Called from the signer page: saves the signed copy next to the original. */
function saveSigned(fileId, base64Pdf) {
  if (!isDriveId(fileId)) throw new Error('No file was chosen.');
  if (typeof base64Pdf !== 'string' || base64Pdf.length > MAX_BYTES * 1.5) throw new Error('The signed PDF is too large.');
  var meta = JSON.parse(driveRequest_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) +
    '?fields=name,parents&supportsAllDrives=true').getContentText());
  var metadata = { name: signedFileName(meta.name), mimeType: PDF_MIME };
  var parent = meta.parents && meta.parents.length ? meta.parents[0] : null;
  try {
    return upload_(parent ? Object.assign({ parents: [parent] }, metadata) : metadata, base64Pdf, true);
  } catch (error) {
    // Only fall back after Drive explicitly refuses the parent. A timeout can follow a successful write.
    if (!parent || !error.folderUnavailable) throw error;
    var saved = upload_(metadata, base64Pdf, false);
    saved.note = 'Saved in My Drive because the signer cannot write to the original folder.';
    return saved;
  }
}

function upload_(metadata, base64Pdf, sameFolder) {
  var boundary = 'opendoors-' + Utilities.getUuid();
  var created;
  try {
    created = JSON.parse(driveRequest_(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink', {
      method: 'post',
      contentType: 'multipart/related; boundary=' + boundary,
      payload: multipartBody(boundary, metadata, base64Pdf)
    }).getContentText());
    if (!created || !isDriveId(created.id)) throw new Error('Missing saved file ID.');
  } catch (error) {
    if (error.definitiveFailure) throw error;
    throw new Error('Drive did not confirm the save. Check the original folder and My Drive for a signed copy before trying again.');
  }
  return { name: created.name, url: created.webViewLink, sameFolder: sameFolder };
}
