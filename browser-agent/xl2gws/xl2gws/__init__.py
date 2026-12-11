"""xl2gws: AI-powered Excel & VBA to Google Workspace migration toolkit."""

from .models import (
    CompatibilityFinding,
    ConversionResult,
    FormulaIssue,
    GeneratedFile,
    SheetSummary,
    UserFormSpec,
    VbaModule,
    WorkbookInventory,
)

__version__ = "0.1.0"

__all__ = [
    "CompatibilityFinding",
    "ConversionResult",
    "FormulaIssue",
    "GeneratedFile",
    "SheetSummary",
    "UserFormSpec",
    "VbaModule",
    "WorkbookInventory",
    "__version__",
]
