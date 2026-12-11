"""Google Workspace deployment helpers (clasp config + Drive/Sheets upload)."""

from __future__ import annotations

import json
from pathlib import Path

from .models import ConversionResult


def write_conversion_output(result: ConversionResult, output_dir: Path) -> list[Path]:
    """Write all generated files and clasp configuration to output_dir."""
    output_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for gf in result.generated_files:
        target = output_dir / gf.relative_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(gf.content, encoding="utf-8")
        written.append(target)

    clasp_config = {
        "scriptId": "<PASTE_BOUND_APPS_SCRIPT_ID>",
        "rootDir": ".",
    }
    clasp_path = output_dir / ".clasp.json"
    clasp_path.write_text(json.dumps(clasp_config, indent=2), encoding="utf-8")
    written.append(clasp_path)
    return written


def upload_workbook_to_google_sheets(excel_path: Path, title: str | None = None) -> dict[str, str]:
    """Upload an Excel file to Google Drive and convert it to a native Google Sheet."""
    try:
        import google.auth
        from googleapiclient.discovery import build
        from googleapiclient.http import MediaFileUpload
    except ImportError as exc:
        raise RuntimeError(
            "Install google-api-python-client and google-auth to upload directly to Google Drive."
        ) from exc

    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/drive.file"])
    drive = build("drive", "v3", credentials=creds)

    file_metadata = {
        "name": title or excel_path.stem,
        "mimeType": "application/vnd.google-apps.spreadsheet",
    }
    media = MediaFileUpload(
        str(excel_path),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        resumable=True,
    )
    created = drive.files().create(body=file_metadata, media_body=media, fields="id,name,webViewLink").execute()
    return {
        "id": created["id"],
        "name": created["name"],
        "webViewLink": created.get("webViewLink", ""),
    }
