"""Analyze Excel (.xlsx/.xlsm) structure, formulas, named ranges, and macro bindings."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import openpyxl

from .models import CompatibilityFinding, FormulaIssue, SheetSummary, WorkbookInventory

# Excel functions that are unsupported or behave differently in Google Sheets
UNSUPPORTED_EXCEL_FUNCTIONS: dict[str, tuple[str, str]] = {
    "CUBEVALUE": ("blocker", "OLAP/Cube functions are not supported in Google Sheets; replace with connected BigQuery or Apps Script data sync."),
    "CUBEMEMBER": ("blocker", "OLAP/Cube functions are not supported in Google Sheets."),
    "CUBESET": ("blocker", "OLAP/Cube functions are not supported in Google Sheets."),
    "RTD": ("blocker", "Real-Time Data (COM RTD) is not supported in Google Sheets; use Apps Script UrlFetchApp or Sheets API."),
    "WEBSERVICE": ("high", "WEBSERVICE is not in Google Sheets; replace with IMPORTDATA/IMPORTXML or Apps Script UrlFetchApp."),
    "FILTERXML": ("high", "FILTERXML is not in Google Sheets; use IMPORTXML or Apps Script XmlService."),
    "STOCKHISTORY": ("high", "STOCKHISTORY is Excel-only; replace with GOOGLEFINANCE()."),
    "CALL": ("blocker", "Excel DLL CALL() is not supported in Google Sheets."),
    "REGISTER.ID": ("blocker", "Excel XLL/DLL registration is not supported in Google Sheets."),
    "AGGREGATE": ("warning", "AGGREGATE is not supported natively in Google Sheets; rewrite using SUBTOTAL or FILTER + aggregation."),
    "NUMBERVALUE": ("warning", "Check locale separator arguments; Google Sheets uses VALUE() or REGEXREPLACE()."),
    "PHONETIC": ("warning", "PHONETIC is not supported in Google Sheets."),
}

VOLATILE_FUNCTIONS = ("INDIRECT(", "OFFSET(")


def analyze_excel_workbook(path: Path) -> WorkbookInventory:
    """Inspect an Excel workbook (.xlsx/.xlsm/.xltx/.xltm) and audit Sheets compatibility."""
    inventory = WorkbookInventory(
        source_path=str(path),
        file_type=path.suffix.lower().lstrip("."),
    )

    wb = openpyxl.load_workbook(path, data_only=False, keep_vba=path.suffix.lower() in (".xlsm", ".xltm"))
    try:
        # Named ranges
        for name in wb.defined_names:
            inventory.named_ranges.append(name)

        for ws in wb.worksheets:
            formula_count = 0
            for row in ws.iter_rows(values_only=False):
                for cell in row:
                    val = cell.value
                    if isinstance(val, str) and val.startswith("="):
                        formula_count += 1
                        issue = _audit_formula(ws.title, cell.coordinate, val)
                        if issue is not None:
                            inventory.formula_issues.append(issue)

            charts_count = len(getattr(ws, "_charts", []))
            pivots_count = len(getattr(ws, "_pivots", []))

            summary = SheetSummary(
                name=ws.title,
                rows=ws.max_row or 0,
                cols=ws.max_column or 0,
                hidden=(ws.sheet_state != "visible"),
                formula_count=formula_count,
                merged_cells_count=len(ws.merged_cells.ranges),
                data_validations_count=len(ws.data_validations.dataValidation),
                conditional_formats_count=len(ws.conditional_formatting),
                charts_count=charts_count,
                pivot_tables_count=pivots_count,
            )
            inventory.sheets.append(summary)

            if pivots_count > 0:
                inventory.findings.append(
                    CompatibilityFinding(
                        category="workbook_feature",
                        severity="warning",
                        location=ws.title,
                        pattern="PivotTable",
                        message=f"Sheet '{ws.title}' contains {pivots_count} PivotTable(s). Google Sheets imports basic pivots, but calculated fields/slicers often need manual verification.",
                        recommendation="Verify PivotTable grouping, slicers, and calculated fields after importing into Google Sheets.",
                    )
                )
    finally:
        wb.close()

    # Inspect ZIP internals for external links and macro button bindings (onAction)
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path, "r") as zf:
            for name in zf.namelist():
                if name.startswith("xl/externalLinks/externalLink") and name.endswith(".xml"):
                    inventory.external_links.append(name)
                elif name.startswith("xl/drawings/") and name.endswith(".xml"):
                    _extract_macro_buttons(zf.read(name), name, inventory)

    if inventory.external_links:
        inventory.findings.append(
            CompatibilityFinding(
                category="workbook_feature",
                severity="high",
                location="Workbook",
                pattern="externalLinks",
                message=f"Found {len(inventory.external_links)} external workbook link(s). External Excel file references break in Google Sheets.",
                recommendation="Replace external workbook links with IMPORTRANGE(spreadsheet_url, range_string).",
            )
        )

    for fi in inventory.formula_issues:
        inventory.findings.append(
            CompatibilityFinding(
                category="formula",
                severity=fi.severity,
                location=f"{fi.sheet}!{fi.cell}",
                pattern=fi.formula[:60],
                message=fi.reason,
                recommendation=fi.suggested_rewrite or "Review and rewrite formula for Google Sheets.",
            )
        )

    return inventory


def _audit_formula(sheet: str, cell: str, formula: str) -> FormulaIssue | None:
    upper = formula.upper()

    # External workbook reference e.g. [OtherBook.xlsx]Sheet1!A1
    if re.search(r"\[[^\]]+\.xls[xm]?\]", formula, re.IGNORECASE):
        return FormulaIssue(
            sheet=sheet,
            cell=cell,
            formula=formula,
            severity="high",
            reason="External workbook reference detected; Excel file paths do not resolve in Google Sheets.",
            suggested_rewrite='=IMPORTRANGE("<spreadsheet_url>", "Sheet1!A1:Z100")',
        )

    # Unsupported functions
    for func, (sev, msg) in UNSUPPORTED_EXCEL_FUNCTIONS.items():
        if re.search(rf"\b{re.escape(func)}\s*\(", upper):
            rewrite = ""
            if func == "STOCKHISTORY":
                rewrite = '=GOOGLEFINANCE("TICKER", "price", start_date, end_date)'
            elif func == "WEBSERVICE":
                rewrite = '=IMPORTDATA("<url>") // or Apps Script UrlFetchApp'
            return FormulaIssue(
                sheet=sheet,
                cell=cell,
                formula=formula,
                severity=sev,  # type: ignore[arg-type]
                reason=msg,
                suggested_rewrite=rewrite,
            )

    # Legacy CSE array formula hint or _xlfn. prefix
    if "_XLFN." in upper:
        clean = re.sub(r"_xlfn\.", "", formula, flags=re.IGNORECASE)
        return FormulaIssue(
            sheet=sheet,
            cell=cell,
            formula=formula,
            severity="warning",
            reason="Excel _xlfn. namespace prefix found; verify function availability in Google Sheets.",
            suggested_rewrite=clean,
        )

    for vol in VOLATILE_FUNCTIONS:
        if vol in upper:
            return FormulaIssue(
                sheet=sheet,
                cell=cell,
                formula=formula,
                severity="info",
                reason=f"Volatile function {vol.rstrip('(')} can slow large Google Sheets recalculations.",
                suggested_rewrite="Consider INDEX() or direct range references where possible.",
            )

    return None


def _extract_macro_buttons(xml_bytes: bytes, source_name: str, inventory: WorkbookInventory) -> None:
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        return
    for elem in root.iter():
        macro = elem.attrib.get("macro") or elem.attrib.get("onAction")
        if macro:
            inventory.macro_buttons.append({"drawing": source_name, "macro": macro})
            inventory.findings.append(
                CompatibilityFinding(
                    category="workbook_feature",
                    severity="warning",
                    location=source_name,
                    pattern=macro,
                    message=f"Shape/button bound to macro '{macro}'.",
                    recommendation=f"Re-assign drawing in Google Sheets or add a custom menu item in onOpen() calling '{macro.split('!')[-1]}'.",
                )
            )
