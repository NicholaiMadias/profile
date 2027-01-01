// Canonical static article routes; use this index for both discovery and sitemap.
export const articles = [
  { slug: "ceilings-in-requirements-txt", title: "Ceilings in requirements.txt: How a Major Version Bump Became a Reviewable Diff", topic: "Cloud & developer tools" },
  { slug: "from-task-bots-to-ai-coworkers", title: "From Task Bots to AI Coworkers: Why 2026 Automation Is Really About Coordination and Review", topic: "Cloud & developer tools" },
  { slug: "consolidating-repos-for-ai-assisted-work", title: "Why I Am Consolidating Repositories, Sites, and Apps for AI-Assisted Work", topic: "Cloud & developer tools" },
  { slug: "noopept-hif-1-brain-cell-protection-research", title: "Noopept and HIF-1: What a 43% Laboratory Finding Really Means", topic: "Research & stories" },
  { slug: "phi-redaction-proxy", title: "Protecting Patient Data Before LLM API Calls: A Python PHI Redaction Proxy", topic: "Security & privacy" },
  { slug: "windows-11-intune-cis-powershell-hardening", title: "From Manual Hardening to Automated Security: Windows 11, Intune, CIS & PowerShell", topic: "Security & privacy" },
  { slug: "enterprise-endpoint-toolkit", title: "Building a Reusable Enterprise Endpoint Automation Toolkit", topic: "Endpoint engineering" },
  { slug: "hybrid-endpoint-automation", title: "Practical AI Prompts, PowerShell Scripts, and Python Workflows for Hybrid Endpoints", topic: "Endpoint engineering" },
  { slug: "validated-gpu-infrastructure", title: "Validated GPU Infrastructure for GKE", topic: "Cloud & developer tools" },
  { slug: "antigravity-dev-stack", title: "The Antigravity Dev Stack: Customizing Terminal AI Agents", topic: "Cloud & developer tools" },
  { slug: "nexus-assist-deployment", title: "Deploy Nexus Assist 1.0", topic: "Cloud & developer tools" },
  { slug: "ssh-extension-access", title: "Using the Nexus Extension Over SSH", topic: "Cloud & developer tools" },
  { slug: "matrix-of-conscience", title: "Matrix of Conscience: A Cyberpunk Novelette", topic: "Research & stories" },
  { slug: "finding-renewed-strength", title: "Finding Renewed Strength in Seasons of Fatigue", topic: "Research & stories" },
];

export const topics = Array.from(new Set(articles.map(article => article.topic))).sort();

export function findArticles(search, topic) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return articles.filter(article => {
    const text = `${article.title} ${article.topic} ${article.slug.replaceAll("-", " ")}`.toLowerCase();
    return (!topic || topic === article.topic) && terms.every(term => text.includes(term));
  });
}
