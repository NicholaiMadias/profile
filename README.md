# Nicholai Madias | Platform Engineering Portfolio

[Live portfolio](https://opendoorsdigital.org/about) · [GitHub profile](https://github.com/NicholaiMadias) · [Security policy](SECURITY.md)

Nicholai Maro Madias is a Registered Agent and System Administrator (Senior Platform Engineer) and infrastructure architect with experience in enterprise IT. His work includes endpoint and identity administration for HCLTech’s Verizon assignment and Microsoft 365 migrations to Google Workspace for Infosys’s Google assignment. The portfolio’s [professional experience](https://opendoorsdigital.org/about#experience) lists roles, clients, dates, and education.

The public portfolio has moved to Open Doors Digital. Start with the [engineering case studies](https://opendoorsdigital.org/case-studies/) or try the [endpoint automation toolkit](https://opendoorsdigital.org/toolkit/). This repository still contains the separate certification, arcade, and Nexus projects.

## Explore the project

| Area | Website or source | Scope |
| --- | --- | --- |
| Engineering profile | [Profile](https://opendoorsdigital.org/about) | Experience, platform tooling, and selected case studies |
| Certification Academy | [Academy source](app/academy/) | Unofficial A+, Network+, and Security+ practice; Microsoft Intune pathway |
| Endpoint Engineering | [Enterprise Endpoint Toolkit](https://opendoorsdigital.org/toolkit/) | Reporting, deployment and automation reference |
| Public Agent Nexus | [Agent source](app/agent/) | Guided learning and public agent overview |
| Nexus companion | [Nexus source](nexus-public/) | Local-first extension and companion; see [privacy/limitations](nexus-public/README.md) |
| Browser tools | [Tools source](app/tools/) · [Open Doors Workbench](https://opendoorsdigital.org/workbench/) | Browser tools and AI workflow experiments |
| Interactive learning | [Arcade source](app/arcade/) | Games and the Matrix of Conscience campaign journal |

Some tools and features are experimental. A linked learning experience is not an official certification or an assertion of live cloud integration.

The [Portfolio Writing Agent](portfolio_agent/) uses OpenAI to draft and critique website and profile copy from approved source material. Run it locally with your own API key.

## Related public source

- [Enterprise Endpoint Automation Toolbox](https://github.com/Amazing-Grace-Home-Living/Toolbox) — standalone read-only Intune / Workspace ONE inventory tools in Python and PowerShell; includes tests and sample data.
- [Amazing Grace Home Living](https://github.com/Amazing-Grace-Home-Living/website) — separately managed housing site, arcade, LMS, and media resources.
- [Voice of Jesus Ministry](https://github.com/Voice-of-Jesus-Ministry/website) — separately managed nonprofit website and Bible study arcade.
- [GitHub profile README](https://github.com/NicholaiMadias/NicholaiMadias) — concise public introduction and curated links.

The websites and organizations have separate purposes and deployment ownership. Private experiments and historical forks are not presented as portfolio products.

## Run and verify

Requires Node.js **22.18+** and npm.

```bash
npm ci
npm run dev
npm run check
```

`npm run check` performs the TypeScript check, Node gameplay/tool tests, Next.js build, and a check of the generated static pages and assets. Run `npm run security:audit` for the production dependency advisory check. `npm run build` also assembles the Nexus extension download using the explicit file list in `scripts/nexus-package-files.mjs`; review and update that list when adding distributable files. `npm run text:stats -- path/to/file.txt` runs the local text-analysis CLI. See [deployment information](docs/deployment.md) and [the curated three-domain map](docs/three-domain-map.md).
GitHub Actions workflows were removed because this account cannot start runner jobs while its billing lock is active. Run `npm run check` locally before previewing a deployment. Dependabot continues to propose weekly npm dependency updates.

## Security and privacy

Never commit production device inventories, credentials, provider tokens, or personal data. Use least-privilege access and GitHub/Vercel secret storage for authorized integrations. Browser-local progress is not a verified account or server-issued credential. Follow [SECURITY.md](SECURITY.md) to report a vulnerability; do not open public issues containing secrets.

License and upstream attribution: [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
