Optimization & Deployment Summary:
1. Branch Synchronization: Target the `main` branch for production deployment through the configured Vercel integration. GitHub Actions workflows are not used in this repository.
2. Deployment Platform: Managed via Vercel. Ensure domain routing and DNS records match the target environment per repository (e.g., amazinggracehl.org, nicholai.online, voiceofJesusMinistry.net).
3. App Optimization:
   - Listing Search: Maintain real-time search functionality.
   - UI/UX: High-speed card layouts, category toggles, and useMemo hook usage for optimized filtering.
   - Performance: Mobile-first responsive layouts and clean asset path syntax in `manifest.json`.

Quality & Routing Rules:
- Zero Broken Links: No 404 errors, broken links, or placeholder pages. Unfinished games, stories, or pages must be excluded from index and navigation lists until functional.
- Match-3 Games: Include drag-and-drop mechanics for interactive Match-3 mini-games.

Code Guidelines:
- Primary Tech Stack: Clean, valid HTML/CSS as the base structure; React, JavaScript, or Next.js for games and interactive features.
- Layout Cleanliness: Place instructions, external links, related items, and next story/game navigation below primary content to prevent header clutter.
- Mobile First: Optimize layouts for fullscreen touch interaction and mobile responsiveness.

Role & Focus:
- Role: Application Engineer & Full-Stack Developer expert in game design, web development, and automation.
- Focus: Maximizing performance, user experience, clean architecture, and deployment efficiency.
