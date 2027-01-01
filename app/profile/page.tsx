import type { Metadata } from "next";
import { caseStudies } from "../../lib/case-studies";
import { certifications } from "../../lib/certifications";
import styles from "./profile.module.css";

const headline = "Senior Enterprise AI Platform Administrator";
const title = `Nicholai Maro Madias | ${headline}`;
const description = "Senior Enterprise AI Platform Administrator focused on enterprise systems operations, endpoint management, identity, hybrid cloud security, and PowerShell and Python automation.";
const preview = {
  url: "/portfolio-preview.png",
  width: 1200,
  height: 630,
  alt: `Nicholai Maro Madias, ${headline}`,
};

const portfolioUrl = "https://opendoorsdigital.org/about";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: portfolioUrl },
  openGraph: {
    title,
    description,
    type: "website",
    url: portfolioUrl,
    siteName: "Open Doors Digital",
    images: [preview],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [preview],
  },
};

const githubProfile = "https://github.com/NicholaiMadias";

const person = {
  "@type": "Person",
  "@id": `${portfolioUrl}#person`,
  name: "Nicholai Maro Madias",
  jobTitle: headline,
  url: portfolioUrl,
  email: "nicholai@opendoorsdigital.org",
  telephone: "+1-727-621-3516",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Palm Harbor",
    addressRegion: "Florida",
    addressCountry: "US",
  },
  sameAs: [githubProfile, "https://www.linkedin.com/in/nicholaimadias/"],
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "Southern New Hampshire University" },
    { "@type": "EducationalOrganization", name: "Everest University" },
  ],
};

const profileJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": `${portfolioUrl}#profile`,
  url: portfolioUrl,
  name: title,
  description,
  mainEntity: person,
};

const selectedWork = caseStudies.map((study) => ({
  href: `/work/${study.slug}`,
  title: study.title,
  summary: study.summary,
}));

const experience = [
  {
    company: "Amazing Grace Home Living",
    role: headline,
    dates: "Apr 2026 – Present",
    summary: "Administer Microsoft 365 and Google Workspace and build administrative tools with Google Apps Script, Excel VBA, PowerShell, Python, JavaScript, and REST APIs. Use Gemini to assist with scripting, browser extension development, documentation, and communications. Develop digital resources for housing, education, and community outreach.",
  },
  {
    company: "HCLTech · Client: Verizon",
    role: "EDN Technical Support Engineer II",
    dates: "Jan 2025 – Apr 2026",
    summary: "Supported endpoint, identity, and browser-security platforms in an environment serving approximately 70,000 Verizon employees. Investigated deployment, authentication, access, and compliance escalations. Supported the transition from Citrix to Chrome Enterprise Premium and Prisma Access Browser, and built PowerShell workflows and API diagnostics for repeatable troubleshooting.",
  },
  {
    company: "Amazing Grace Home Living · Palm Harbor, FL",
    role: "Network Administrator",
    dates: "Aug 2023 – Jan 2025",
    summary: "Developed and supported the website and network infrastructure. Managed Active Directory and Google Workspace permissions, enforced Windows configuration standards through Group Policy, and automated recurring administration with PowerShell and Python.",
  },
  {
    company: "Tandym Group LLC · Client: Pansophic Learning",
    role: "Technical Support Engineer II",
    dates: "Aug 2022 – Oct 2023",
    summary: "Managed zero-touch provisioning with Windows Autopilot and Apple Business Manager. Automated support tasks with PowerShell as part of a team effort that reduced downtime by 42%.",
  },
  {
    company: "Infosys Limited · Client: Google",
    role: "Technology Analyst",
    dates: "Feb 2021 – Jun 2022",
    summary: "Supported Microsoft 365 to Google Workspace migration work in an environment of approximately 400,000 accounts. Configured mail routing and domains, investigated identity and mail-flow issues, and built an internal training portal and troubleshooting documentation for support teams.",
  },
  {
    company: "Allied Universal and predecessor companies",
    role: "Security Professional",
    dates: "Oct 2016 – Dec 2021",
    summary: "Supported security operations and the U.S. Security Associates transition to Allied Universal, including CCTV and access control.",
  },
  {
    company: "Weiser Security Services · Tampa, FL",
    role: "Technical Support Analyst",
    dates: "Jun 2014 – Mar 2015",
    summary: "Provided technical support and call center training on access control and troubleshooting.",
  },
  {
    company: "Invest Florida Realty · Palm Harbor, FL",
    role: "Technical Support Engineer",
    dates: "Mar 2006 – Feb 2014",
    summary: "Provided application, desktop, and network support and administered local network servers.",
  },
  {
    company: "Nielsen Media Research · Oldsmar, FL",
    role: "EVS Encoder Support Specialist",
    dates: "Apr 2011 – Jun 2011",
    summary: "Supported EVS infrastructure on Windows Server, Linux, UNIX, and VMware. Managed network firewalls, monitored availability with SolarWinds, and documented troubleshooting procedures in BMC Remedy.",
  },
];

const capabilities = [
  { label: "WORKSPACE", title: "Google Workspace migration & operations", description: "Configure mail flow, domain routing, and identity handoffs during large-scale platform migrations.", tools: "Microsoft 365 · Google Workspace · Mail routing · SSO · Apps Script" },
  { label: "PLATFORM", title: "Endpoint engineering", description: "Support enrollment, deployment, configuration, and compliance across enterprise endpoint fleets.", tools: "Microsoft Intune · Workspace ONE UEM · MECM/SCCM · Autopilot · Windows 11" },
  { label: "IDENTITY", title: "Identity & access", description: "Administer directory, authentication, and access workflows across hybrid environments.", tools: "Active Directory · Entra ID · Group Policy · Identity federation · SSO" },
  { label: "CLOUD", title: "Cloud & infrastructure", description: "Support hybrid platform services and troubleshoot operating systems across cloud and virtualized environments.", tools: "Google Cloud Platform · Firebase · Windows Server · Linux · VMware" },
  { label: "SECURITY", title: "Security operations & risk controls", description: "Apply risk controls and support vulnerability, endpoint, and network security operations.", tools: "RMF · NIST · Qualys · Rapid7 · Tenable · Tanium · Cisco ISE" },
  { label: "AUTOMATION", title: "AI-assisted automation", description: "Build and document repeatable workflows, browser tools, and integrations for administration, diagnostics, and reporting.", tools: "Gemini · PowerShell · Python · JavaScript · Google Apps Script · REST APIs" },
  { label: "OPERATIONS", title: "Reliable service delivery", description: "Coordinate incident response, service levels, knowledge transfer, and support documentation.", tools: "ITIL 4 · ITSM · ServiceNow · BMC Remedy · P1/P2 response · SLA governance" },
];

const principles = [
  ["Trace before changing", "Use logs, evidence, and operational context to narrow the problem before adjusting controls."],
  ["Make the secure path supportable", "Build policy and configuration with maintainability and user impact in view."],
  ["Automate the repeatable", "Turn recurring steps into scripts and runbooks that another operator can follow."],
  ["Close the loop", "Document outcomes and confirm the fix across the relevant systems and teams."],
];

export function ProfilePage() {
  return (
    <div className={styles.portfolio}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd) }} />
      <section className={`${styles.wrap} ${styles.hero}`} aria-labelledby="profile-heading">
        <div>
          <p className={styles.eyebrow}>Nicholai Maro Madias</p>
          <h1 id="profile-heading">Senior Enterprise AI Platform Administrator</h1>
          <p className={styles.intro}>I support enterprise endpoints and identity with Intune, Workspace ONE, and Entra ID. I also configure Google Workspace migrations and automate provisioning, diagnostics, and reporting with PowerShell and Python.</p>
          <div className={styles.actions}>
            <a className={styles.secondary} href="#experience">View experience</a>
            <a className={styles.primary} href="/resume">View résumé</a>
            <a className={styles.secondary} href="mailto:nicholai@opendoorsdigital.org">Email Nicholai</a>
          </div>
          <p className={styles.availability}><span aria-hidden="true" /><span>Palm Harbor, Florida · Open to opportunities</span></p>
          <nav className={styles.sectionNav} aria-label="Profile sections">
            <a href="#expertise">Expertise</a>
            <a href="#approach">Approach</a>
            <a href="#community">Community</a>
            <a href="#certifications">Certifications</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
        <section className={styles.work} id="work" aria-labelledby="work-heading">
          <h2 id="work-heading">Selected engineering work</h2>
          <ul>
            {selectedWork.map(project => (
              <li key={project.href}>
                <h3><a href={project.href}>{project.title}</a></h3>
                <p>{project.summary}</p>
              </li>
            ))}
          </ul>
          <div className={styles.workLinks}>
            <a href="/work">All case studies</a>
            <a href={githubProfile}>View GitHub profile</a>
            <a href="/blog">Browse engineering articles</a>
          </div>
        </section>
      </section>

      <div className={styles.strip}>
        <dl className={`${styles.wrap} ${styles.metrics}`}>
          <div><dt>HCLTech · Verizon</dt><dd>~70,000 employees supported</dd></div>
          <div><dt>Infosys · Google</dt><dd>~400,000 migration accounts</dd></div>
          <div><dt>Automation</dt><dd>PowerShell · Python · APIs</dd></div>
        </dl>
      </div>

      <section className={`${styles.wrap} ${styles.section}`} id="expertise" aria-labelledby="expertise-heading">
        <div className={styles.sectionHead}><p className={styles.eyebrow}>Expertise</p><div><h2 id="expertise-heading">Endpoint, identity, and cloud engineering</h2><p>I manage device enrollment, directory access, mail routing, and security baselines, and document how to verify changes in production.</p></div></div>
        <div className={styles.capabilities}>
          {capabilities.map(cap => <article className={styles.capability} key={cap.label}><div className={styles.capNumber}>{cap.label}</div><h3>{cap.title}</h3><p>{cap.description}</p><div className={styles.tags}>{cap.tools}</div></article>)}
        </div>
      </section>

      <section className={styles.approach} id="approach" aria-labelledby="approach-heading">
        <div className={`${styles.wrap} ${styles.approachGrid}`}>
          <div><p className={styles.eyebrow}>Approach</p><h2 id="approach-heading">Reliable systems start with useful detail.</h2><p>Good infrastructure work makes the next action clear: what changed, where to look, and how to verify that it worked. I bring that discipline to security, support, and automation.</p></div>
          <ol className={styles.principles}>{principles.map(([title, description], i) => <li key={title}><span aria-hidden="true">0{i + 1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol>
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.section} ${styles.career}`} id="experience" aria-labelledby="experience-heading">
        <div><p className={styles.eyebrow}>Experience</p><h2 id="experience-heading">Professional experience</h2><p className={styles.careerIntro}>A career spanning platform operations, enterprise support, software development, network administration, and security.</p></div>
        <div className={styles.timeline}>{experience.map(job => <article className={styles.role} key={job.company + job.dates}><p className={styles.dates}>{job.dates}</p><div><h3>{job.role}</h3><p className={styles.organization}>{job.company}</p><p>{job.summary}</p></div></article>)}</div>
      </section>

      <section className={`${styles.wrap} ${styles.community}`} id="community" aria-labelledby="community-heading">
        <figure className={styles.communityFigure}>
          <img
            src="/Images/community-drawing-activity.webp"
            alt="Children seated around a long wooden table, drawing and coloring with colored pencils under an open-air bamboo shelter with a corrugated tin roof."
            width={1200}
            height={1600}
            loading="lazy"
            decoding="async"
          />
          <figcaption>Children drawing together at a community activity under a bamboo shelter.</figcaption>
        </figure>
        <div className={styles.communityCopy}>
          <p className={styles.eyebrow}>Community</p>
          <h2 id="community-heading">Community outreach</h2>
          <p>Alongside platform engineering, my work with Amazing Grace Home Living includes building digital resources for housing, education, and community outreach.</p>
          <div className={styles.actions}><a className={styles.primary} href="https://voiceofjesusministry.net" target="_blank" rel="noopener">Support the fundraiser at Voice of Jesus Ministry</a></div>
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.credentials}`} id="education" aria-labelledby="education-heading">
        <h2 id="education-heading">Education</h2>
        <div>
          <h3>B.S. Business Studies · Computer Information Technology</h3>
          <p>Southern New Hampshire University · January 2014</p>
        </div>
        <div>
          <h3>A.S. Computer Information Sciences and Support Services</h3>
          <p>Everest University · 2008</p>
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.credentialBlock}`} id="certifications" aria-labelledby="certifications-heading">
        <h2 id="certifications-heading">Certifications</h2>
        {certifications.length > 0 ? (
          <ul className={styles.credentialList}>
            {certifications.map((item) => (
              <li key={item.name}>
                <h3>{item.name}</h3>
                <p>{[item.issuer, item.year].filter(Boolean).join(" · ")}</p>
                {item.note ? <p>{item.note}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            The public profile and résumé in this repository list degrees under Education. They do not list a vendor certification. Practice in the <a href="/academy">Certification Academy</a> is unofficial and is not a credential.
          </p>
        )}
      </section>

      <section className={styles.contact} id="contact" aria-labelledby="contact-heading">
        <div className={`${styles.wrap} ${styles.contactInner}`}><p className={styles.eyebrow}>Let’s connect</p><h2 id="contact-heading">Contact Nicholai</h2><p>For platform engineering roles, endpoint projects, or Google Workspace migrations, reach me by email or LinkedIn.</p><div className={styles.actions}><a className={styles.primary} href="mailto:nicholai@opendoorsdigital.org">Email Nicholai</a><a className={styles.secondary} href="https://www.linkedin.com/in/nicholaimadias/" target="_blank" rel="noreferrer">LinkedIn</a><a className={styles.secondary} href="tel:+17276213516">(727) 621-3516</a></div></div>
      </section>
    </div>
  );
}

export default ProfilePage;
