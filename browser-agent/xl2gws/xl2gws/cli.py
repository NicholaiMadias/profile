"""Command-line interface for xl2gws."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .ai_converter import convert_workbook
from .auditor import run_compatibility_audit
from .excel_analyzer import analyze_excel_workbook
from .models import WorkbookInventory
from .vba_extractor import extract_vba_from_path
from .workspace_deployer import upload_workbook_to_google_sheets, write_conversion_output


def inspect_target(source_path: Path) -> WorkbookInventory:
    """Run Excel analysis, VBA extraction, and compatibility audit."""
    if source_path.is_dir() or source_path.suffix.lower() in (".bas", ".cls", ".frm"):
        inventory = WorkbookInventory(source_path=str(source_path), file_type="vba_source")
    else:
        inventory = analyze_excel_workbook(source_path)

    modules, user_forms = extract_vba_from_path(source_path)
    inventory.vba_modules.extend(modules)
    inventory.user_forms.extend(user_forms)
    return run_compatibility_audit(inventory)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="xl2gws",
        description="AI-powered Excel & VBA to Google Workspace migration CLI",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # analyze
    p_analyze = sub.add_parser("analyze", help="Audit an Excel workbook or VBA folder")
    p_analyze.add_argument("source", type=Path, help="Path to .xlsx/.xlsm/.xls or VBA folder")
    p_analyze.add_argument("--json", action="store_true", help="Print JSON inventory")

    # convert
    p_convert = sub.add_parser("convert", help="Convert Excel/VBA to Apps Script + Workspace artifacts")
    p_convert.add_argument("source", type=Path, help="Path to .xlsx/.xlsm/.xls or VBA folder")
    p_convert.add_argument("--out", type=Path, default=Path("gws_migration_out"), help="Output directory")
    p_convert.add_argument("--vertex-project", type=str, default=None, help="GCP Project ID for Vertex AI")
    p_convert.add_argument("--location", type=str, default="us-central1", help="Vertex AI region")
    p_convert.add_argument("--model", type=str, default="gemini-2.5-flash", help="Gemini model name")
    p_convert.add_argument("--offline", action="store_true", help="Use deterministic offline transpiler only")
    p_convert.add_argument("--upload", action="store_true", help="Upload workbook to Google Sheets via Drive API")

    # batch
    p_batch = sub.add_parser("batch", help="Audit and convert all Excel files in a directory")
    p_batch.add_argument("directory", type=Path, help="Directory containing .xlsx/.xlsm templates")
    p_batch.add_argument("--out", type=Path, default=Path("gws_batch_out"), help="Output root directory")
    p_batch.add_argument("--vertex-project", type=str, default=None, help="GCP Project ID for Vertex AI")
    p_batch.add_argument("--location", type=str, default="us-central1", help="Vertex AI region")
    p_batch.add_argument("--model", type=str, default="gemini-2.5-flash", help="Gemini model name")
    p_batch.add_argument("--offline", action="store_true", help="Use deterministic offline transpiler only")

    args = parser.parse_args(argv)

    if args.command == "analyze":
        inv = inspect_target(args.source)
        if args.json:
            print(json.dumps(inv.to_dict(), indent=2))
        else:
            print(f"Source: {inv.source_path}")
            print(f"Readiness Score: {inv.readiness_score}/100 ({inv.risk_tier} Risk)")
            print(f"Sheets: {len(inv.sheets)} | VBA Modules: {len(inv.vba_modules)} | UserForms: {len(inv.user_forms)} | Findings: {len(inv.findings)}")
            for f in inv.findings:
                print(f"  [{f.severity.upper()}] {f.location}: {f.message}")
        return 0

    if args.command == "convert":
        inv = inspect_target(args.source)
        res = convert_workbook(
            inv,
            vertex_project=args.vertex_project,
            vertex_location=args.location,
            model=args.model,
            offline=args.offline,
        )
        written = write_conversion_output(res, args.out)
        print(f"Converted {args.source} using {res.ai_backend_used} -> {args.out} ({len(written)} files)")
        print(f"Readiness Score: {inv.readiness_score}/100 ({inv.risk_tier} Risk)")
        if args.upload and args.source.is_file() and args.source.suffix.lower() in (".xlsx", ".xlsm"):
            uploaded = upload_workbook_to_google_sheets(args.source)
            print(f"Uploaded to Google Sheets: {uploaded['webViewLink']}")
        return 0

    if args.command == "batch":
        targets = sorted(p for p in args.directory.iterdir() if p.is_file() and p.suffix.lower() in (".xlsx", ".xlsm"))
        for t in targets:
            inv = inspect_target(t)
            res = convert_workbook(
                inv,
                vertex_project=args.vertex_project,
                vertex_location=args.location,
                model=args.model,
                offline=args.offline,
            )
            out_sub = args.out / t.stem
            write_conversion_output(res, out_sub)
            print(f"[OK] {t.name}: {inv.readiness_score}/100 ({inv.risk_tier}) -> {out_sub}")
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
