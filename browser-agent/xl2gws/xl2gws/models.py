"""Data models for Excel/VBA to Google Workspace migration."""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Any, Literal


Severity = Literal["info", "warning", "high", "blocker"]


@dataclass
class CompatibilityFinding:
    category: str  # "formula", "vba_api", "userform", "workbook_feature"
    severity: Severity
    location: str
    pattern: str
    message: str
    recommendation: str


@dataclass
class VbaModule:
    name: str
    module_type: Literal["standard", "class", "document", "userform", "unknown"]
    source_code: str
    line_count: int = 0

    def __post_init__(self) -> None:
        if not self.line_count:
            self.line_count = len(self.source_code.splitlines())


@dataclass
class UserFormSpec:
    name: str
    caption: str = ""
    controls: list[dict[str, str]] = field(default_factory=list)
    raw_definition: str = ""
    code_behind: str = ""
    recommended_target: Literal["html_service", "google_forms"] = "html_service"


@dataclass
class FormulaIssue:
    sheet: str
    cell: str
    formula: str
    severity: Severity
    reason: str
    suggested_rewrite: str = ""


@dataclass
class SheetSummary:
    name: str
    rows: int
    cols: int
    hidden: bool
    formula_count: int
    merged_cells_count: int
    data_validations_count: int
    conditional_formats_count: int
    charts_count: int
    pivot_tables_count: int


@dataclass
class WorkbookInventory:
    source_path: str
    file_type: str
    sheets: list[SheetSummary] = field(default_factory=list)
    named_ranges: list[str] = field(default_factory=list)
    external_links: list[str] = field(default_factory=list)
    macro_buttons: list[dict[str, str]] = field(default_factory=list)
    vba_modules: list[VbaModule] = field(default_factory=list)
    user_forms: list[UserFormSpec] = field(default_factory=list)
    formula_issues: list[FormulaIssue] = field(default_factory=list)
    findings: list[CompatibilityFinding] = field(default_factory=list)
    readiness_score: int = 100
    risk_tier: Literal["Low", "Medium", "High", "Blocker"] = "Low"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class GeneratedFile:
    relative_path: str
    content: str
    description: str


@dataclass
class ConversionResult:
    inventory: WorkbookInventory
    generated_files: list[GeneratedFile] = field(default_factory=list)
    ai_backend_used: str = "offline-rule-engine"
    manual_migration_notes: list[str] = field(default_factory=list)
