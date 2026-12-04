"""Vertex AI / Gemini converter agent + deterministic offline VBA-to-Apps-Script transpiler."""

from __future__ import annotations

import json
import os
import re
from typing import Any

from .models import ConversionResult, GeneratedFile, UserFormSpec, VbaModule, WorkbookInventory

SYSTEM_PROMPT = """You are an expert Google Workspace Solutions Architect and VBA-to-Google-Apps-Script compiler.
Given an Excel workbook inventory, extracted VBA modules, UserForm definitions, and compatibility audit findings:
1. Convert every VBA module into idiomatic Google Apps Script (V8 runtime, ES6+ syntax).
   - Replace Range/Cells cell-by-cell loops with batch getValues() / setValues() on SpreadsheetApp.
   - Map Workbook_Open -> onOpen(e) with SpreadsheetApp.getUi().createMenu(...) for macro buttons.
   - Map Worksheet_Change -> onEdit(e) with range guards.
   - Map MsgBox / InputBox -> SpreadsheetApp.getUi().alert() / prompt().
   - Map CreateObject("MSXML2.XMLHTTP") -> UrlFetchApp.fetch().
   - Flag any Win32 API, COM/ActiveX, or local filesystem I/O with explicit // TODO(manual-migration): comments.
2. Convert interactive UserForms into clean HtmlService HTML5/CSS/JS dialogs using google.script.run,
   and/or produce a Google Forms API JSON schema for simple data-entry UserForms.
3. Return strict JSON matching this schema:
{
  "apps_script_files": [{"filename": "Code.gs", "content": "...", "description": "..."}],
  "html_files": [{"filename": "Form_Name.html", "content": "...", "description": "..."}],
  "google_form_specs": [{"filename": "Form_Name_gform.json", "content": "...", "description": "..."}],
  "manual_migration_notes": ["..."]
}
"""


def convert_workbook(
    inventory: WorkbookInventory,
    *,
    vertex_project: str | None = None,
    vertex_location: str = "us-central1",
    model: str = "gemini-2.5-flash",
    api_key: str | None = None,
    offline: bool = False,
) -> ConversionResult:
    """Convert extracted VBA, UserForms, and workbook metadata into Google Workspace artifacts."""
    result = ConversionResult(inventory=inventory)

    if not offline:
        ai_payload = _try_gemini_conversion(
            inventory,
            vertex_project=vertex_project,
            vertex_location=vertex_location,
            model=model,
            api_key=api_key,
        )
        if ai_payload is not None:
            result.ai_backend_used = f"vertexai:{model}" if vertex_project else f"gemini-api:{model}"
            for item in ai_payload.get("apps_script_files", []):
                result.generated_files.append(
                    GeneratedFile(item["filename"], item["content"], item.get("description", "AI-converted Apps Script"))
                )
            for item in ai_payload.get("html_files", []):
                result.generated_files.append(
                    GeneratedFile(item["filename"], item["content"], item.get("description", "AI-converted HtmlService UI"))
                )
            for item in ai_payload.get("google_form_specs", []):
                result.generated_files.append(
                    GeneratedFile(item["filename"], item["content"], item.get("description", "Google Forms API spec"))
                )
            result.manual_migration_notes.extend(ai_payload.get("manual_migration_notes", []))

    # Fallback / deterministic baseline if offline or AI call not configured
    if not result.generated_files:
        result.ai_backend_used = "offline-rule-engine"
        _generate_offline_artifacts(inventory, result)

    # Always generate Apps Script manifest, migration report, and audit JSON
    result.generated_files.append(
        GeneratedFile(
            relative_path="appsscript.json",
            content=_build_appsscript_manifest(inventory),
            description="Google Apps Script V8 runtime manifest",
        )
    )
    result.generated_files.append(
        GeneratedFile(
            relative_path="migration_report.md",
            content=_build_migration_report(inventory, result),
            description="Compatibility audit and manual migration guide",
        )
    )
    result.generated_files.append(
        GeneratedFile(
            relative_path="audit.json",
            content=json.dumps(inventory.to_dict(), indent=2),
            description="Machine-readable workbook & VBA audit inventory",
        )
    )
    return result


def _try_gemini_conversion(
    inventory: WorkbookInventory,
    *,
    vertex_project: str | None,
    vertex_location: str,
    model: str,
    api_key: str | None,
) -> dict[str, Any] | None:
    """Invoke Google GenAI SDK (Vertex AI or Gemini API) if credentials are available."""
    resolved_project = vertex_project or os.environ.get("GOOGLE_CLOUD_PROJECT")
    resolved_key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not resolved_project and not resolved_key:
        return None

    try:
        from google import genai
        from google.genai import types
    except ImportError:
        return None

    try:
        if resolved_project:
            client = genai.Client(vertexai=True, project=resolved_project, location=vertex_location)
        else:
            client = genai.Client(api_key=resolved_key)

        prompt_payload = {
            "source_path": inventory.source_path,
            "sheets": [s.__dict__ for s in inventory.sheets],
            "named_ranges": inventory.named_ranges,
            "macro_buttons": inventory.macro_buttons,
            "vba_modules": [m.__dict__ for m in inventory.vba_modules],
            "user_forms": [uf.__dict__ for uf in inventory.user_forms],
            "findings": [f.__dict__ for f in inventory.findings],
        }
        response = client.models.generate_content(
            model=model,
            contents=json.dumps(prompt_payload, indent=2),
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                temperature=0.1,
            ),
        )
        return json.loads(response.text)
    except Exception:
        return None


def _generate_offline_artifacts(inventory: WorkbookInventory, result: ConversionResult) -> None:
    """Deterministic rule-based VBA -> Apps Script & UserForm -> HtmlService/Google Forms generator."""
    for mod in inventory.vba_modules:
        if mod.module_type == "userform":
            continue
        gs_code = transpile_vba_to_apps_script(mod, inventory)
        filename = f"{mod.name}.gs" if mod.name != "ThisWorkbook" else "Triggers.gs"
        result.generated_files.append(
            GeneratedFile(
                relative_path=filename,
                content=gs_code,
                description=f"Transpiled Apps Script from VBA module '{mod.name}'",
            )
        )

    if inventory.macro_buttons and not any(f.relative_path == "Triggers.gs" for f in result.generated_files):
        result.generated_files.append(
            GeneratedFile(
                relative_path="Triggers.gs",
                content=_build_menu_for_macro_buttons(inventory),
                description="Custom Google Sheets menu replacing Excel macro buttons",
            )
        )

    for uf in inventory.user_forms:
        if uf.recommended_target == "google_forms":
            result.generated_files.append(
                GeneratedFile(
                    relative_path=f"{uf.name}_google_form.json",
                    content=_build_google_form_spec(uf),
                    description=f"Google Forms API creation payload for UserForm '{uf.name}'",
                )
            )
        else:
            result.generated_files.append(
                GeneratedFile(
                    relative_path=f"Form_{uf.name}.html",
                    content=_build_html_service_dialog(uf),
                    description=f"Apps Script HtmlService UI for UserForm '{uf.name}'",
                )
            )
            result.generated_files.append(
                GeneratedFile(
                    relative_path=f"Form_{uf.name}_Handler.gs",
                    content=_build_html_form_handler(uf),
                    description=f"Server-side Apps Script handler for Form_{uf.name}.html",
                )
            )


def transpile_vba_to_apps_script(mod: VbaModule, inventory: WorkbookInventory) -> str:
    """Rule-based VBA to Google Apps Script (V8) transpiler with explicit TODO annotations."""
    lines = [
        "/**",
        f" * Converted from VBA module: {mod.name} ({mod.module_type})",
        " * Target runtime: Google Apps Script (V8)",
        " * Review TODO(manual-migration) markers before production deployment.",
        " */",
        "",
    ]

    body = mod.source_code
    # Remove Option Explicit
    body = re.sub(r"(?im)^\s*Option\s+Explicit\s*$", "", body)

    # Convert Sub / Function signatures
    body = re.sub(
        r"(?im)^\s*(?:Public\s+|Private\s+)?Sub\s+([A-Za-z_]\w*)\s*\(([^)]*)\)",
        lambda m: _convert_proc_header(m.group(1), m.group(2)),
        body,
    )
    body = re.sub(
        r"(?im)^\s*(?:Public\s+|Private\s+)?Function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s+As\s+\w+)?",
        lambda m: _convert_proc_header(m.group(1), m.group(2)),
        body,
    )
    body = re.sub(r"(?im)^\s*End\s+(?:Sub|Function)\s*$", "}", body)

    # Control flow
    body = re.sub(r"(?im)^\s*If\s+(.+?)\s+Then\s*$", r"  if (\1) {", body)
    body = re.sub(r"(?im)^\s*ElseIf\s+(.+?)\s+Then\s*$", r"  } else if (\1) {", body)
    body = re.sub(r"(?im)^\s*Else\s*$", r"  } else {", body)
    body = re.sub(r"(?im)^\s*End\s+If\s*$", r"  }", body)
    body = re.sub(r"(?im)^\s*For\s+(\w+)\s*=\s*(.+?)\s+To\s+(.+?)\s*$", r"  for (let \1 = \2; \1 <= \3; \1++) {", body)
    body = re.sub(r"(?im)^\s*Next(?:\s+\w+)?\s*$", r"  }", body)

    # Variable declarations
    body = re.sub(r"(?im)^\s*Dim\s+(\w+)(?:\s+As\s+\w+)?\s*$", r"  let \1;", body)
    body = re.sub(r"(?im)^\s*Set\s+(\w+)\s*=\s*(.+)$", r"  \1 = \2;", body)

    # Common Excel -> Apps Script API mappings
    body = body.replace("ThisWorkbook", "SpreadsheetApp.getActiveSpreadsheet()")
    body = body.replace("ActiveWorkbook", "SpreadsheetApp.getActiveSpreadsheet()")
    body = body.replace("ActiveSheet", "SpreadsheetApp.getActiveSheet()")
    body = re.sub(r'Sheets\(\s*"([^"]+)"\s*\)', r'SpreadsheetApp.getActiveSpreadsheet().getSheetByName("\1")', body)
    body = re.sub(r'Worksheets\(\s*"([^"]+)"\s*\)', r'SpreadsheetApp.getActiveSpreadsheet().getSheetByName("\1")', body)
    body = re.sub(r'Range\(\s*"([^"]+)"\s*\)\.Value\s*=\s*(.+)', r'SpreadsheetApp.getActiveSheet().getRange("\1").setValue(\2);', body)
    body = re.sub(r'Range\(\s*"([^"]+)"\s*\)', r'SpreadsheetApp.getActiveSheet().getRange("\1")', body)
    body = re.sub(r'MsgBox\s+"([^"]+)"', r'SpreadsheetApp.getUi().alert("\1");', body)

    # Comments
    body = re.sub(r"(?m)^\s*'", "  //", body)

    # Flag blockers inline
    out_lines: list[str] = []
    for line in body.splitlines():
        if re.search(r"CreateObject|Declare\s+(?:PtrSafe\s+)?Function|FileDialog|SendKeys|Open\s+.+\s+For\s+", line, re.IGNORECASE):
            out_lines.append(f"  // TODO(manual-migration): Unsupported desktop/COM API -> {line.strip()}")
        else:
            out_lines.append(line)

    lines.extend(out_lines)

    if mod.name == "ThisWorkbook" and inventory.macro_buttons:
        lines.append("")
        lines.append(_build_menu_for_macro_buttons(inventory))

    return "\n".join(lines).strip() + "\n"


def _convert_proc_header(name: str, raw_params: str) -> str:
    if name.lower() == "workbook_open":
        return "function onOpen(e) {"
    if name.lower() == "worksheet_change":
        return "function onEdit(e) {"
    params = []
    for p in raw_params.split(","):
        p = p.strip()
        if not p:
            continue
        p = re.sub(r"^(?:ByVal|ByRef|Optional)\s+", "", p, flags=re.IGNORECASE)
        p = re.sub(r"\s+As\s+.+$", "", p, flags=re.IGNORECASE)
        params.append(p.strip())
    return f"function {name}({', '.join(params)}) {{"


def _build_menu_for_macro_buttons(inventory: WorkbookInventory) -> str:
    items = []
    seen: set[str] = set()
    for btn in inventory.macro_buttons:
        fn = btn["macro"].split("!")[-1].strip()
        if fn and fn not in seen:
            seen.add(fn)
            items.append(f'    .addItem("Run {fn}", "{fn}")')
    if not items:
        items.append('    .addItem("Run Main Macro", "main")')
    return (
        "function onOpen(e) {\n"
        "  SpreadsheetApp.getUi()\n"
        '    .createMenu("Migrated Macros")\n'
        + "\n".join(items)
        + "\n    .addToUi();\n"
        "}\n"
    )


def _build_html_service_dialog(uf: UserFormSpec) -> str:
    fields_html = []
    for ctrl in uf.controls:
        cname = ctrl.get("name", "field")
        ctype = ctrl.get("type", "TextBox")
        if ctype in ("CommandButton",):
            continue
        if ctype == "CheckBox":
            fields_html.append(
                f'      <label class="row"><input type="checkbox" id="{cname}" name="{cname}"> {cname}</label>'
            )
        elif ctype in ("ComboBox", "ListBox"):
            fields_html.append(
                f'      <label>{cname}<select id="{cname}" name="{cname}"><option value="">Select...</option></select></label>'
            )
        else:
            fields_html.append(
                f'      <label>{cname}<input type="text" id="{cname}" name="{cname}"></label>'
            )

    if not fields_html:
        fields_html.append('      <label>Input Value<input type="text" id="value" name="value"></label>')

    return f"""<!DOCTYPE html>
<html>
<head>
  <base target="_top">
  <style>
    body {{ font-family: Arial, sans-serif; padding: 16px; color: #202124; }}
    h2 {{ margin-top: 0; font-size: 16px; }}
    label {{ display: block; margin-bottom: 10px; font-size: 13px; }}
    input[type="text"], select {{ width: 100%; padding: 6px 8px; margin-top: 4px; box-sizing: border-box; }}
    .actions {{ margin-top: 16px; display: flex; gap: 8px; justify-content: flex-end; }}
    button {{ padding: 8px 14px; border: none; border-radius: 4px; cursor: pointer; }}
    .primary {{ background: #1a73e8; color: #fff; }}
  </style>
</head>
<body>
  <h2>{uf.caption or uf.name}</h2>
  <form id="migratedForm">
{chr(10).join(fields_html)}
    <div class="actions">
      <button type="button" onclick="google.script.host.close()">Cancel</button>
      <button type="submit" class="primary">Submit</button>
    </div>
  </form>
  <script>
    document.getElementById('migratedForm').addEventListener('submit', function(e) {{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      google.script.run
        .withSuccessHandler(() => google.script.host.close())
        .handle_{uf.name}_Submit(data);
    }});
  </script>
</body>
</html>
"""


def _build_html_form_handler(uf: UserFormSpec) -> str:
    return f"""/**
 * Server-side handler for UserForm '{uf.name}' (HtmlService).
 */
function show_{uf.name}() {{
  const html = HtmlService.createHtmlOutputFromFile("Form_{uf.name}")
    .setWidth(420)
    .setHeight(480);
  SpreadsheetApp.getUi().showModalDialog(html, "{uf.caption or uf.name}");
}}

function handle_{uf.name}_Submit(formData) {{
  const sheet = SpreadsheetApp.getActiveSheet();
  const values = Object.values(formData);
  if (values.length > 0) {{
    sheet.appendRow(values);
  }}
  return {{ status: "ok" }};
}}
"""


def _build_google_form_spec(uf: UserFormSpec) -> str:
    items = []
    for ctrl in uf.controls:
        ctype = ctrl.get("type", "TextBox")
        if ctype in ("CommandButton", "Label"):
            continue
        items.append({
            "title": ctrl.get("name", "Question"),
            "questionItem": {
                "question": {
                    "required": False,
                    "textQuestion": {"paragraph": False},
                }
            },
        })
    spec = {
        "info": {
            "title": uf.caption or uf.name,
            "documentTitle": uf.name,
        },
        "items": items,
    }
    return json.dumps(spec, indent=2)


def _build_appsscript_manifest(inventory: WorkbookInventory) -> str:
    manifest = {
        "timeZone": "America/Los_Angeles",
        "dependencies": {},
        "exceptionLogging": "STACKDRIVER",
        "runtimeVersion": "V8",
    }
    return json.dumps(manifest, indent=2)


def _build_migration_report(inventory: WorkbookInventory, result: ConversionResult) -> str:
    lines = [
        f"# Google Workspace Migration Report: `{inventory.source_path}`",
        "",
        f"- **Readiness Score**: {inventory.readiness_score}/100 (**{inventory.risk_tier}** Risk)",
        f"- **Converter Backend**: `{result.ai_backend_used}`",
        f"- **Sheets**: {len(inventory.sheets)} | **Named Ranges**: {len(inventory.named_ranges)} | **VBA Modules**: {len(inventory.vba_modules)} | **UserForms**: {len(inventory.user_forms)}",
        "",
        "## Sheet Inventory",
        "",
        "| Sheet | Rows x Cols | Formulas | Data Validations | Conditional Formats | Charts | Pivots |",
        "| :--- | :--- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for s in inventory.sheets:
        lines.append(
            f"| {s.name} | {s.rows} x {s.cols} | {s.formula_count} | {s.data_validations_count} | {s.conditional_formats_count} | {s.charts_count} | {s.pivot_tables_count} |"
        )

    lines.extend(["", "## Compatibility Findings & Manual Migration Flags", ""])
    if not inventory.findings:
        lines.append("No compatibility blockers or warnings detected.")
    else:
        for f in inventory.findings:
            lines.append(f"- **[{f.severity.upper()}]** `{f.location}` ({f.pattern}): {f.message}  \n  *Recommendation:* {f.recommendation}")

    if result.manual_migration_notes:
        lines.extend(["", "## AI Agent Migration Notes", ""])
        for note in result.manual_migration_notes:
            lines.append(f"- {note}")

    lines.extend([
        "",
        "## Next Steps to Deploy",
        "",
        "1. Upload the Excel template to Google Drive and convert to Google Sheets (or run `xl2gws deploy`).",
        "2. Push the generated `.gs`, `.html`, and `appsscript.json` files using `clasp push`.",
        "3. Resolve any `// TODO(manual-migration):` comments and test triggers (`onOpen`, `onEdit`).",
    ])
    return "\n".join(lines) + "\n"
