export type CaseStudyLink = {
  href: string;
  label: string;
};

export type CaseStudy = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  problem: string[];
  approach: string[];
  outcome: string[];
  links: CaseStudyLink[];
};

export const caseStudies: CaseStudy[] = [
  {
    slug: "enterprise-endpoint-automation",
    title: "Enterprise Endpoint Automation Toolkit",
    summary: "Read-only Intune and Workspace ONE inventory examples in PowerShell and Python.",
    description:
      "A portfolio reference toolkit for endpoint inventory, reporting, and monitoring, with source and tests in this repository.",
    problem: [
      "Endpoint teams often maintain disconnected scripts for inventory, monitoring, and reporting.",
    ],
    approach: [
      "A modular reference toolkit combines PowerShell collection, Python reporting, Microsoft Graph access, Workspace ONE examples, and reusable AI prompt templates.",
      "PowerShell modules cover Active Directory inventory, Workspace ONE API inventory, Entra ID reporting, Windows service health, and CSV summaries. Python examples provide a reporting dashboard and a paginated Microsoft Graph client. Prompt templates support sensor authoring and migration planning.",
      "Inventory records with missing logon dates are classified as unknown rather than assumed inactive. API clients handle pagination, timeouts, and HTTP errors. Credentials stay in secret stores or short-lived environment configuration, and unit tests run against mocks.",
    ],
    outcome: [
      "The published result is source code, documentation, tests, and a browser Command Center in this repository. This case study does not claim a production deployment, a measured fleet size, time savings, or a compliance improvement.",
      "The examples are portfolio reference implementations. They need an authorized test tenant and a review of permissions, API versions, throttling, logging, and organizational policy before operational use.",
    ],
    links: [
      { href: "/tools/enterprise-endpoint", label: "Live toolkit page" },
      { href: "/tools/enterprise-endpoint/command-center", label: "Command Center" },
      { href: "/blog/enterprise-endpoint-toolkit", label: "Engineering article" },
      {
        href: "https://github.com/NicholaiMadias/profile/tree/main/enterprise-endpoint-toolkit",
        label: "Portfolio source on GitHub",
      },
      {
        href: "https://github.com/Amazing-Grace-Home-Living/Toolbox/tree/main/enterprise-endpoint-toolkit",
        label: "Standalone toolbox repository",
      },
    ],
  },
  {
    slug: "windows-11-intune-hardening",
    title: "Windows 11 hardening with Intune",
    summary: "Audit-first baselines, drift checks, and rollback guidance.",
    description:
      "An audit-first write-up of Windows 11 endpoint hardening with Intune, CIS Benchmarks, NIST RMF, and read-only PowerShell checks.",
    problem: [
      "Manual Group Policy changes, registry edits, and one-off checklists struggle when devices are distributed and more than one system can set policy. Remote endpoints, hybrid identities, overlapping management, and OS updates introduce drift and blind spots.",
      "Common failure modes include inconsistent settings, Intune and Group Policy conflicts, incomplete reporting, and security changes that interrupt applications without a recovery path.",
    ],
    approach: [
      "Define an explicit baseline from Microsoft security baselines and CIS Benchmarks, and use NIST’s Risk Management Framework as the process for selecting, assessing, and monitoring controls. Document purpose, scope, operating system version, owner, source, verification, exceptions, and rollback before copying settings into production.",
      "Inventory existing Intune policies and Group Policy Objects, assign a pilot, and validate the resulting device state. The article’s PowerShell examples inspect Microsoft Defender, Windows Firewall, and BitLocker without changing configuration.",
      "Treat drift as a comparison between observed settings and the approved baseline. Not every mismatch is an automatic fix. Record the prior configuration and test rollback, because removing an Intune policy does not always restore the previous value.",
    ],
    outcome: [
      "The published result is the engineering article: a pipeline from baseline definition through controlled deployment, device assessment, drift detection, risk review, approved remediation, and reporting. The checks are illustrative snapshots, not a comprehensive CIS assessment, and the article does not report a measured production rollout.",
    ],
    links: [
      {
        href: "/blog/windows-11-intune-cis-powershell-hardening",
        label: "Read the article",
      },
    ],
  },
  {
    slug: "phi-redaction-proxy",
    title: "Python PHI redaction prototype",
    summary: "A Python prototype that detects and redacts patient identifiers before an LLM API call.",
    description:
      "A local Python reference that tokenizes synthetic PHI with Presidio and custom patterns before any external model call.",
    problem: [
      "A clinical prompt may contain identifiers in structured fields and in ordinary prose. Sending that text to an external language model crosses a privacy boundary.",
    ],
    approach: [
      "The reference implementation detects text locally with Microsoft Presidio and custom patterns for labeled clinical fields, merges overlapping spans, and replaces them with randomized request-scoped tokens. Restoration stays local and only after validation.",
      "The sample does not issue an HTTP request to a language-model API. Synthetic unit tests inject a fake analyzer so they run without downloading a language model.",
    ],
    outcome: [
      "The repository includes five synthetic offline unit tests for repeated references, overlap resolution, unpredictable request tokens, unknown-token rejection, and invalid input. They test token handling. They do not measure detection on real clinical records.",
      "This is a demonstration. It is not HIPAA Safe Harbor certification, a complete de-identification program, or a production security control.",
    ],
    links: [
      { href: "/blog/phi-redaction-proxy", label: "Read the article" },
      {
        href: "https://github.com/NicholaiMadias/profile/tree/main/examples/phi-redaction-proxy",
        label: "Python source and tests on GitHub",
      },
    ],
  },
  {
    slug: "excel-to-google-workspace",
    title: "Excel to Google Workspace",
    summary: "Inspect workbook formulas and explore VBA migration in a browser-based prototype.",
    description:
      "A Python CLI and browser prototype that inspects Excel templates and explores VBA migration toward Google Sheets and Apps Script.",
    problem: [
      "Excel templates can hide VBA modules, UserForms, Excel-only formulas, and Windows-only calls that do not carry over to Google Sheets and Apps Script.",
    ],
    approach: [
      "xl2gws inspects .xlsx, .xlsm, .xls, and exported VBA modules. A pure-Python MS-OVBA decompressor extracts modules and UserForms from xl/vbaProject.bin. The auditor checks sheets, named ranges, data validations, conditional formatting, PivotTables, external links, and macro-bound buttons, and flags Excel-only functions.",
      "A compatibility review looks for Win32 Declare calls, COM and ActiveX objects, local file I/O, SendKeys, and Select or Activate patterns. Conversion can use Vertex AI or the Gemini API, or an offline rule-based transpile, and writes Apps Script, HtmlService dialogs, and a migration report.",
    ],
    outcome: [
      "The repository contains the CLI, pipeline tests, and a browser prototype at /xl2gws/. The project does not publish a measured migration success rate or a count of workbooks converted in production.",
    ],
    links: [
      { href: "/xl2gws/", label: "Open the browser prototype" },
      {
        href: "https://github.com/NicholaiMadias/profile/tree/main/browser-agent/xl2gws",
        label: "CLI source on GitHub",
      },
    ],
  },
];

export function findCaseStudy(slug: string) {
  return caseStudies.find((study) => study.slug === slug);
}
