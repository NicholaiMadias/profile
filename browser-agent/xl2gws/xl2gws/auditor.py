"""Audit VBA modules and UserForms for Google Workspace compatibility and readiness scoring."""

from __future__ import annotations

import re

from .models import CompatibilityFinding, Severity, WorkbookInventory

# (regex, severity, pattern_label, message, recommendation)
VBA_COMPATIBILITY_RULES: list[tuple[str, Severity, str, str, str]] = [
    (
        r"\bDeclare\s+(?:PtrSafe\s+)?(?:Function|Sub)\b",
        "blocker",
        "Win32 API Declare",
        "Calls native Windows DLL/Win32 APIs which cannot run in Google Apps Script cloud sandbox.",
        "Replace with Google Apps Script services (UrlFetchApp, Utilities) or a Cloud Run / Cloud Functions microservice.",
    ),
    (
        r'CreateObject\(\s*["\'](?:Scripting\.FileSystemObject|WScript\.Shell|ADODB\.|Outlook\.Application|Word\.Application|Shell\.Application)',
        "blocker",
        "COM / ActiveX Automation",
        "Uses Windows COM/ActiveX automation which has no direct browser/cloud equivalent.",
        "Map FileSystemObject -> DriveApp; Outlook.Application -> GmailApp/MailApp; Word.Application -> DocumentApp; ADODB -> Jdbc or REST API.",
    ),
    (
        r"\bOpen\s+.+\s+For\s+(?:Input|Output|Append|Binary)\b|\bDir\s*\(",
        "high",
        "Local Filesystem I/O",
        "Reads or writes local disk paths (C:\\...). Apps Script runs in Google Cloud without local disk access.",
        "Migrate file storage to Google Drive (DriveApp) and use Blob/text utilities.",
    ),
    (
        r"Application\.FileDialog",
        "high",
        "Local File Dialog",
        "Opens a Windows OS file picker dialog.",
        "Replace with Google Picker API inside an Apps Script HtmlService modal dialog.",
    ),
    (
        r"\bSendKeys\b",
        "blocker",
        "SendKeys UI Automation",
        "Simulates keystrokes against desktop windows; unsupported in Google Workspace.",
        "Replace with direct API calls (SpreadsheetApp, GmailApp, UrlFetchApp).",
    ),
    (
        r"\bDoEvents\b",
        "warning",
        "DoEvents Loop",
        "VBA UI yield loop; Apps Script executes synchronously per server invocation (6-minute execution limit).",
        "Remove DoEvents; batch operations or split long jobs with time-driven triggers.",
    ),
    (
        r"\.Select\b|\.Activate\b|\bSelection\b",
        "warning",
        "UI Cursor Reliance (.Select/.Activate)",
        "Relies on active cursor/selection state, which causes slow and brittle behavior in Google Sheets.",
        "Refactor to explicit Sheet/Range references with batch getValues() / setValues().",
    ),
    (
        r"Worksheet_Change|Worksheet_SelectionChange|Workbook_Open|Workbook_BeforeSave",
        "info",
        "Excel Event Trigger",
        "Uses Excel VBA worksheet/workbook event handlers.",
        "Map Workbook_Open -> onOpen(e); Worksheet_Change -> onEdit(e) or installable onEdit trigger.",
    ),
    (
        r"\bUserForm\b|\.Show\b",
        "high",
        "VBA UserForm",
        "Uses desktop UserForm modal dialogs.",
        "Convert to Apps Script HtmlService sidebar/modal dialog or Google Forms.",
    ),
    (
        r"MSXML2\.XMLHTTP|WinHttp\.WinHttpRequest",
        "info",
        "HTTP Request (MSXML/WinHttp)",
        "Performs outbound HTTP requests via Windows COM HTTP objects.",
        "Convert directly to UrlFetchApp.fetch(url, options).",
    ),
]


def run_compatibility_audit(inventory: WorkbookInventory) -> WorkbookInventory:
    """Scan all extracted VBA modules and UserForms, then compute readiness score."""
    for mod in inventory.vba_modules:
        for pattern, severity, label, msg, rec in VBA_COMPATIBILITY_RULES:
            matches = list(re.finditer(pattern, mod.source_code, re.IGNORECASE))
            if matches:
                inventory.findings.append(
                    CompatibilityFinding(
                        category="vba_api",
                        severity=severity,
                        location=f"VBA:{mod.name}",
                        pattern=f"{label} ({len(matches)}x)",
                        message=msg,
                        recommendation=rec,
                    )
                )

    for uf in inventory.user_forms:
        inventory.findings.append(
            CompatibilityFinding(
                category="userform",
                severity="high",
                location=f"UserForm:{uf.name}",
                pattern=f"{len(uf.controls)} controls -> {uf.recommended_target}",
                message=f"UserForm '{uf.name}' requires UI migration to Google Workspace.",
                recommendation=f"Generate {'Apps Script HtmlService dialog' if uf.recommended_target == 'html_service' else 'Google Forms spec'}.",
            )
        )

    score = 100
    penalty_map = {"info": 1, "warning": 4, "high": 12, "blocker": 25}
    has_blocker = False
    for f in inventory.findings:
        score -= penalty_map.get(f.severity, 2)
        if f.severity == "blocker":
            has_blocker = True

    inventory.readiness_score = max(0, min(100, score))
    if has_blocker or inventory.readiness_score < 40:
        inventory.risk_tier = "Blocker"
    elif inventory.readiness_score < 65:
        inventory.risk_tier = "High"
    elif inventory.readiness_score < 85:
        inventory.risk_tier = "Medium"
    else:
        inventory.risk_tier = "Low"

    return inventory
