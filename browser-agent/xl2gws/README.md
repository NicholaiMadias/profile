# xl2gws — Excel & VBA to Google Workspace AI Migration Agent

`xl2gws` is a Python CLI and Vertex AI / Gemini agent that inspects Excel templates (`.xlsx`, `.xlsm`, `.xls`, or exported `.bas`/`.cls`/`.frm` modules), audits compatibility with Google Sheets and Google Apps Script, and converts macros, formulas, and UserForms into deployable Google Workspace artifacts.

## Features

- **VBA Binary & Source Extraction**: Pure-Python MS-OVBA RLE decompressor extracts modules and UserForms directly from `xl/vbaProject.bin` inside `.xlsm` workbooks (or exported `.bas`/`.cls`/`.frm` folders).
- **Excel Template & Formula Auditor**: Inspects sheets, named ranges, data validations, conditional formatting, PivotTables, external workbook links, and macro-bound buttons (`onAction`), flagging Excel-only functions (`CUBEVALUE`, `RTD`, `WEBSERVICE`, `STOCKHISTORY`, `FILTERXML`, etc.).
- **Compatibility Readiness Score (0–100)**: Detects Win32 `Declare` calls, COM/ActiveX (`FileSystemObject`, `WScript.Shell`, `Outlook.Application`, `ADODB`), local file I/O, `SendKeys`, and `.Select`/`.Activate` anti-patterns.
- **Vertex AI / Gemini AI Converter (+ Offline Fallback)**: Uses `google-genai` (Vertex AI or Gemini API) to transpile VBA into idiomatic V8 Google Apps Script (`.gs`), UserForms into `HtmlService` dialogs (`Form_*.html` + handlers) or Google Forms API specs (`*_google_form.json`), and generates `appsscript.json`, `.clasp.json`, and `migration_report.md`.

## Setup

```bash
pip install -e .
```

For Vertex AI (recommended on GCP):

```bash
gcloud auth application-default login
export GOOGLE_CLOUD_PROJECT="your-gcp-project-id"
```

Or using a Gemini API key:

```bash
export GEMINI_API_KEY="your-api-key"
```

## Usage

### 1. Audit an Excel template
```bash
xl2gws analyze path/to/template.xlsm
```

### 2. Convert with Vertex AI (or `--offline` for deterministic rule-based transpiling)
```bash
xl2gws convert path/to/template.xlsm --out ./migrated_project --vertex-project my-gcp-project --location us-central1
# Or offline:
xl2gws convert path/to/template.xlsm --out ./migrated_project --offline
```

### 3. Batch convert a folder of templates
```bash
xl2gws batch ./excel_templates --out ./migrated_batch --vertex-project my-gcp-project
```

### 4. Deploy to Google Workspace
```bash
xl2gws convert path/to/template.xlsm --out ./migrated_project --upload
cd ./migrated_project
# Paste your bound Apps Script project ID into .clasp.json, then:
clasp push
```
