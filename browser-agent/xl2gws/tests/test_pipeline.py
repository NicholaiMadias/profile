"""End-to-end tests for xl2gws analyzer, auditor, VBA/UserForm extractor, and offline converter."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

import openpyxl

from xl2gws.ai_converter import convert_workbook
from xl2gws.cli import inspect_target, main
from xl2gws.workspace_deployer import write_conversion_output


SAMPLE_BAS = """Attribute VB_Name = "ReportMacros"
Option Explicit

Sub UpdateSummary(ByVal sheetTitle As String)
    ' Write status to summary
    Dim ws As Worksheet
    Set ws = Sheets("Summary")
    Range("A1").Value = "Updated"
    If ws.Name = "Summary" Then
        MsgBox "Done!"
    End If
End Sub

Sub LegacyExport()
    Dim fso As Object
    Set fso = CreateObject("Scripting.FileSystemObject")
    Range("B2").Select
End Sub
"""

SAMPLE_FRM = """VERSION 5.00
Begin {C62A69F0-16DC-11CE-9E98-00AA00574A4F} IntakeForm
   Caption         =   "Client Intake"
   Begin MSForms.TextBox txtClientName
   End
   Begin MSForms.ComboBox cmbRegion
   End
   Begin MSForms.CommandButton btnSubmit
   End
End
Attribute VB_Name = "IntakeForm"
Private Sub btnSubmit_Click()
    Range("A2").Value = txtClientName.Text
End Sub
Private Sub UserForm_Initialize()
    cmbRegion.AddItem "West"
End Sub
"""


class TestXl2GwsPipeline(unittest.TestCase):
    def test_excel_formula_audit_and_conversion(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            xlsx_path = tmp_path / "template.xlsx"

            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Summary"
            ws["A1"] = "Ticker"
            ws["B1"] = '=STOCKHISTORY("GOOG", TODAY()-30, TODAY())'
            ws["C1"] = "=SUM(A2:A10)"
            wb.save(xlsx_path)

            inv = inspect_target(xlsx_path)
            self.assertEqual(len(inv.sheets), 1)
            self.assertEqual(inv.sheets[0].formula_count, 2)
            self.assertTrue(any("STOCKHISTORY" in f.formula for f in inv.formula_issues))

            res = convert_workbook(inv, offline=True)
            out_dir = tmp_path / "out"
            written = write_conversion_output(res, out_dir)
            names = {p.name for p in written}
            self.assertIn("appsscript.json", names)
            self.assertIn("migration_report.md", names)
            self.assertIn("audit.json", names)
            self.assertIn(".clasp.json", names)

    def test_vba_and_userform_conversion(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            vba_dir = tmp_path / "vba_src"
            vba_dir.mkdir()
            (vba_dir / "ReportMacros.bas").write_text(SAMPLE_BAS, encoding="utf-8")
            (vba_dir / "IntakeForm.frm").write_text(SAMPLE_FRM, encoding="utf-8")

            out_dir = tmp_path / "gws_out"
            rc = main(["convert", str(vba_dir), "--out", str(out_dir), "--offline"])
            self.assertEqual(rc, 0)

            gs_file = out_dir / "ReportMacros.gs"
            self.assertTrue(gs_file.exists())
            gs_text = gs_file.read_text(encoding="utf-8")
            self.assertIn("function UpdateSummary(sheetTitle)", gs_text)
            self.assertIn('SpreadsheetApp.getUi().alert("Done!")', gs_text)
            self.assertIn("TODO(manual-migration)", gs_text)

            html_file = out_dir / "Form_IntakeForm.html"
            handler_file = out_dir / "Form_IntakeForm_Handler.gs"
            self.assertTrue(html_file.exists())
            self.assertTrue(handler_file.exists())
            self.assertIn("google.script.run", html_file.read_text(encoding="utf-8"))

            audit = json.loads((out_dir / "audit.json").read_text(encoding="utf-8"))
            self.assertLess(audit["readiness_score"], 100)


if __name__ == "__main__":
    unittest.main()
