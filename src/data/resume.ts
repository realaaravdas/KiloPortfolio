export const profile = {
  name: 'Aarav Das',
  role: 'Robotics Engineer & Software Developer',
  location: 'Los Altos, CA',
  email: 'realaaravdas@gmail.com',
  github: 'https://github.com/realaaravdas',
  githubHandle: 'realaaravdas',
  linkedin: 'https://www.linkedin.com/in/aarav-das-412160308/',
  summary:
    "I build software and robots — from computer vision pipelines that let a robot see, to full-stack tools that ship to real users. Freshman at UC Santa Cruz studying Robotics Engineering, with four years leading the code and computer vision team on an FRC robotics team and a summer building enterprise observability tooling at an AI startup.",
}

export const stats = [
  { label: 'Years on FRC Code Team', value: '4+' },
  { label: 'Personal Projects', value: '10' },
  { label: 'Internship', value: 'CurieTech AI' },
  { label: 'Published Paper', value: '1' },
]

export type Experience = {
  role: string
  org: string
  location: string
  period: string
  bullets: string[]
  tags: string[]
}

export const experience: Experience[] = [
  {
    role: 'Software Engineering Intern',
    org: 'CurieTech AI',
    location: 'Sunnyvale, CA',
    period: 'June 2025 – August 2025',
    bullets: [
      'Developed enterprise software focused on observability and automated log redaction.',
      'Engineered a full-stack documentation website from scratch with React and MCP servers, deployed to AWS from Figma designs.',
      'Built REST APIs to connect services and an automated log-redaction pipeline using regex-based redaction.',
      'Designed a local deployment method for custom Helm charts (normally cloud-only) to speed up testing.',
      'Implemented distributed tracing on logs and events, visualized in Grafana Tempo.',
      'Coordinated with a multidisciplinary team across countries to troubleshoot production issues.',
    ],
    tags: ['React', 'AWS', 'Helm', 'Kubernetes', 'Grafana', 'REST APIs'],
  },
  {
    role: 'Code Team & Computer Vision Lead, Aux. Board Member',
    org: 'FIRST Robotics Competition — Team 2367, Lancer Robotics',
    location: 'Mountain View, CA',
    period: 'August 2022 – May 2026',
    bullets: [
      'Won 1st place with our alliance at the Central Valley District/Regional competition (2026).',
      "Led early-stage development of one of the team's first fully autonomous robot navigation systems — built and trained the core computer vision and localization models to roughly 50% completion before shelving the project due to hardware constraints.",
      'Programmed and trained models for competition tasks using ROS and enterprise robotics tooling.',
      'Mentored younger students at elementary schools on coding, robot design, and driving practice.',
      'Hybrid member across all four disciplines — CAD, Mechanical, Electrical, and Code.',
      'Comfortable with chop saw, band saw, 3D printing, and laser cutting for hands-on builds.',
    ],
    tags: ['ROS', 'Computer Vision', 'Python', 'Localization', 'Mentorship'],
  },
]

export type Project = {
  title: string
  period: string
  description: string
  bullets: string[]
  tags: string[]
  featured?: boolean
  links?: { label: string; href: string }[]
}

export const projects: Project[] = [
  {
    title: 'GitScrub',
    period: 'Personal Project',
    description:
      'A 100% Go (compiled to WebAssembly), serverless web app that replays any public Git repository\'s commit history in real time — flying Google-Docs-style simulated author cursors over the code, timed on a Chrome DevTools–inspired waterfall.',
    bullets: [
      'Written entirely in Go (GOOS=js GOARCH=wasm) with zero backend servers — repository data is fetched directly from the public GitHub and GitLab CORS-enabled APIs straight from the browser.',
      'Accepts any GitHub/GitLab web URL, HTTPS .git clone link, SSH git@ link, or owner/repo shorthand, plus a built-in multi-author interactive demo repo.',
      'Compiles unified diffs into character-level cursor movements, insertions, and deletions, rendered as smooth spring-eased multiplayer cursors with fading line highlights.',
      'Built a HiDPI Canvas DevTools-style waterfall timeline with stacked color-coded edit bars, draggable range-selection handles, a scrubbable playhead, hover tooltips, and a filterable Name/Status/Type/Initiator/Size/Waterfall table.',
      'Apple-inspired UI with SF Pro/SF Mono typography, frosted-glass surfaces, Light & Dark modes, and keyboard shortcuts for playback and repo switching.',
      'Builds into a fully static dist/ directory and deploys to Cloudflare Pages with no backend infrastructure.',
    ],
    tags: ['Go', 'WebAssembly', 'Git', 'Canvas', 'Serverless', 'Cloudflare Pages'],
    featured: true,
    links: [
      { label: 'Live site', href: 'https://gitscrub.pages.dev/' },
      { label: 'GitHub', href: 'https://github.com/realaaravdas/GitScrub' },
    ],
  },
  {
    title: 'Rust Racer',
    period: 'Personal Project',
    description:
      'A 3D arcade racing game built from scratch in Rust with the Bevy engine and Rapier physics — every circuit, its terrain, and its track layout are procedurally generated at race time.',
    bullets: [
      'Procedurally generates a fresh 3,200×3,200-unit heightfield terrain and a closed-loop track of 24–40 waypoints each race, with a single deterministic height function shared by the render mesh and physics collider so they never desync.',
      'Wrote custom force-based vehicle physics — engine force, drag, cornering grip, drifting, downforce, and terrain-normal self-righting torque to keep cars oriented to the ground.',
      'Built 12 AI opponents across three performance tiers with waypoint navigation, blocking behavior, and stuck-detection recovery.',
      'Implemented a chase camera with a live minimap overlay and a Tesla-style HUD showing speed, drift/brake state, and live race placement.',
    ],
    tags: ['Rust', 'Bevy', 'Rapier Physics', 'Game Dev', 'Procedural Generation'],
    featured: true,
  },
  {
    title: 'XNav',
    period: 'Personal Project',
    description:
      'A from-scratch, open-source AprilTag vision coprocessor for FRC robots — a DIY replacement for the commercial Limelight 3, built to run on the same Raspberry Pi Compute Module 4 hardware.',
    bullets: [
      'Built a full vision pipeline in Python — V4L2 camera capture, AprilTag detection with PnP 3D pose estimation, and field-relative localization from a WPILib .fmap field map.',
      'Published results over WPILib-compatible NetworkTables 4, plus a C++ client library (XNavLib) that drops directly into FRC robot code.',
      'Built a Flask + SocketIO web dashboard for live camera/tag monitoring, checkerboard camera calibration, and full system configuration.',
      'Packaged the whole stack as a flashable, offline-first Raspberry Pi image that boots headless with no first-run setup.',
    ],
    tags: ['Python', 'C++', 'Computer Vision', 'AprilTag', 'NetworkTables', 'WPILib', 'Raspberry Pi'],
    featured: true,
  },
  {
    title: 'Elenchia',
    period: 'Personal Project',
    description:
      'A local-first desktop app where you staff a lab of specialized AI agents — hypothesis generator, critic, experimentalist, statistician — and direct them through a research question instead of chatting with a single assistant. You are the ethics and approval layer; nothing consequential runs without your sign-off.',
    bullets: [
      'Built a Rust/Tauri 2 desktop app (black-and-white vanilla-JS UI with a canvas "living diagram") orchestrating six adversarial agent roles through a seven-step protocol — frame, hypothesize, challenge, design, approve, analyze, promote — with human approval gates at every consequential step.',
      'Runs experiments as real Python in an isolated sandbox (separate process, scrubbed environment, static code scan, network blocked, wall-clock and output caps), with a built-in kernel fallback when Python is unavailable.',
      'Every event is written to an append-only, hash-chained SQLite log that the entire UI is a reduction over, so any past moment can be replayed exactly.',
      'Agents run entirely on local models via Ollama or LM Studio (or an OpenAI-compatible endpoint, opt-in); automatic recovery repairs malformed model output deterministically and retries with adapted prompts before surfacing a manual-fix gate.',
      'Added literature search (OpenAlex/Semantic Scholar) and a sandboxed, throwaway-profile Chromium an agent can drive to open a specific page — both gated behind per-request human approval — plus parallel experiment pipelines and notebook export/import.',
    ],
    tags: ['Rust', 'Tauri', 'Local LLM', 'Multi-Agent Systems', 'SQLite', 'Desktop App'],
    featured: true,
    links: [{ label: 'Project site', href: 'https://realaaravdas.github.io/elenchia/' }],
  },
  {
    title: 'fyrno7',
    period: 'Personal Project',
    description:
      'A free, open-source desktop app (formerly neuron7) that reads a research paper and marks it up the way a person would — hand-drawn highlights, margin notes, and a companion summary doc — powered entirely by a local LLM, so nothing leaves your computer.',
    bullets: [
      'Built a Rust/Tauri 2 desktop app with a dependency-free HTML/CSS/JS frontend (vendored pdf.js, no Node toolchain) that talks to any OpenAI-compatible local LLM server — LM Studio, Ollama, llama.cpp, vLLM.',
      'Two independent annotation styles: hand-drawn "Sharpie" markup (highlights, underlines, circled terms, margin notes) and a "Professional" mode with categorized highlights and numbered review comments, plus a companion notes document (overview, methods, results, glossary) exportable as Markdown or HTML.',
      "Verifies every LLM-generated quote against the PDF's actual extracted text in Rust before rendering it, rejecting hallucinated citations.",
      'Deterministically mines acronyms the paper already defines itself in Rust, sending only genuinely undefined ones to the model, and generates a TL;DR plus a Rust-rendered summary PDF.',
      'MIT-licensed with no accounts and no telemetry, shipping installers for Windows, macOS, and Linux alongside an in-browser demo.',
    ],
    tags: ['Rust', 'Tauri', 'Local LLM', 'PDF Processing', 'Desktop App'],
    featured: true,
    links: [{ label: 'Project site', href: 'https://realaaravdas.github.io/fyrno7/' }],
  },
  {
    title: 'Wikinova',
    period: 'Personal Project',
    description:
      'An interactive 3D map of Wikipedia — type any topic and watch it build a live, growing map of every related topic and person, drawn as stars connected by weighted links you can expand, read, and export.',
    bullets: [
      "Built a Go backend (single static binary, embedded front-end) that recursively crawls Wikipedia's API and streams the growing map to the client as an NDJSON stream, so results appear live as the crawl runs.",
      '3D graph rendered with three.js over WebGPU, with an automatic WebGL2 fallback; star size encodes notability (page views, language count, article length), distance encodes relevance to the root topic, and line weight encodes link strength.',
      'Also compiles the same Go crawler to WebAssembly for a fully static, serverless build — every visitor queries Wikipedia straight from their own browser and caches responses locally in IndexedDB, so it deploys anywhere with no server at all.',
      'Supports 12 language editions, a built-in article reader with in-page navigation, topic expansion by double-click, and image/data export with shareable links.',
    ],
    tags: ['Go', 'WebAssembly', 'three.js', 'WebGPU', 'Data Visualization'],
    featured: true,
    links: [{ label: 'Project site', href: 'https://wikinova-34g.pages.dev/' }],
  },
  {
    title: 'Code-to-CAD Generator',
    period: 'Personal Project',
    description:
      'A Python application, built from scratch, that compiles a custom design language into CAD geometry with a live rendering pipeline to preview the results.',
    bullets: [
      'Designed a small custom language for describing CAD geometry in code.',
      'Built a parser and rendering pipeline that compiles that language into previewable 3D models.',
      'Prototyping an AI assistant to help generate and refine designs conversationally.',
    ],
    tags: ['Python', 'CAD', 'Rendering', 'Language Design'],
    featured: true,
  },
  {
    title: 'College Compass',
    period: 'Personal Project',
    description:
      'A dashboard for tracking college applications — essay progress, offered majors, and an AI-powered acceptance estimator — across every school on your list.',
    bullets: [
      'Built an AI acceptance estimator with the Gemini API that weighs GPA, SAT/ACT, residency, and intended major per school.',
      'Added a "target profile" generator that shows what a roughly 50%-chance applicant looks like for a given major and school.',
      'Built an essay tracker and an offered-majors lookup, scraped and cached per college, alongside deadline and acceptance-rate data.',
    ],
    tags: ['Node.js', 'Gemini API', 'Data Scraping', 'Dashboard'],
  },
  {
    title: 'CodeDocs',
    period: 'Personal Project',
    description:
      'A web app that generates custom, multi-page documentation for an entire codebase — upload a project folder, define the doc structure, and guide the Gemini API with a prompt.',
    bullets: [
      'Takes a full project folder upload and a user-defined list of Markdown files/paths to generate.',
      'Lets the user steer the AI with a custom prompt (e.g. "include an overview, installation guide, and API reference per module").',
      'Brings your own Gemini API key — runs entirely client-side against the user\'s own quota.',
    ],
    tags: ['Node.js', 'Gemini API', 'Documentation Tooling'],
  },
  {
    title: 'Helm Deployment Assistant',
    period: 'Personal Project',
    description:
      'A Java desktop app that automates deploying Kubernetes Helm charts and automatically detects and fixes common configuration errors.',
    bullets: [
      'Automates a normally manual, error-prone Helm deployment workflow.',
      'Detects and resolves common chart configuration errors to reduce deployment failures.',
    ],
    tags: ['Java', 'Kubernetes', 'Helm', 'DevOps'],
  },
  {
    title: 'Autonomous Tennis Ball Collector',
    period: 'Personal Project',
    description:
      'A robot that autonomously locates and collects tennis balls off a court, combining SLAM mapping, radar, and vision for reliable detection in a cluttered outdoor environment.',
    bullets: [
      'Fused SLAM tracking with mmWave radar and computer vision for robust ball detection and localization.',
      'Ran the full perception and control stack on a Raspberry Pi 4B+.',
      'Designed the collection mechanism and navigation logic end to end, from hardware to software.',
    ],
    tags: ['SLAM', 'mmWave Radar', 'Computer Vision', 'Raspberry Pi', 'Python'],
  },
]

export type EducationItem = {
  school: string
  location: string
  period: string
  detail: string
  bullets?: string[]
}

export const education: EducationItem[] = [
  {
    school: 'University of California, Santa Cruz',
    location: 'Santa Cruz, CA',
    period: 'September 2026 – May 2030 (Expected)',
    detail: 'B.S. Robotics Engineering',
  },
  {
    school: 'Worcester Polytechnic Institute',
    location: 'Boston, MA',
    period: 'July 2024 – August 2024',
    detail: 'Summer Pre-Collegiate Program — Biotechnology, Entrepreneurship, AI, Writing',
    bullets: [
      'Built an electrocardiogram (EKG) circuit from op-amps, wires, and resistors.',
      'Studied and fine-tuned AI models (Top-K, Top-P, prompting, hallucination levels) using Gemini and OpenAI APIs.',
      'Drafted an academic paper on the ethics and legal treatment of AI.',
    ],
  },
  {
    school: 'Saint Francis High School',
    location: 'Mountain View, CA',
    period: 'August 2022 – May 2026',
    detail: '3 APs + dual-enrollment coursework · Honor Roll · ACT: 34',
    bullets: [
      'AP Calculus AB, AP Physics C: Mechanics, Computer Science 1A, AP Computer Science Principles.',
    ],
  },
]

export const skills: { category: string; items: string[] }[] = [
  {
    category: 'Languages',
    items: ['Python', 'Java', 'C++', 'Rust', 'SQL', 'Bash / Shell'],
  },
  {
    category: 'AI & Machine Learning',
    items: [
      'OpenCV',
      'NVIDIA CUDA',
      'Computer Vision',
      'Visual SLAM',
      'PID Control',
      'AI Agent Development',
      'OpenAI API',
      'Gemini API',
      'Prompt Engineering',
    ],
  },
  {
    category: 'Robotics & Hardware',
    items: [
      'ROS 1 & 2',
      'NVIDIA Isaac',
      'PhotonVision',
      'Limelight',
      'PyTorch',
      'Jetson Nano / Orin',
      'Raspberry Pi',
      'Arduino',
      'FRC & FTC',
    ],
  },
  {
    category: 'Software & DevOps',
    items: [
      'React',
      'REST APIs',
      'gRPC',
      'Docker',
      'Kubernetes',
      'Helm',
      'Git',
      'Grafana / Loki / Tempo',
      'Microservices',
    ],
  },
  {
    category: 'Design & Fabrication',
    items: ['Autodesk Inventor', 'Blender', 'Figma', 'Laser Cutting', '3D Printing', 'Band/Chop Saw'],
  },
]

export const publication = {
  title: 'The Ethics and Legal Treatment Which Should Govern Artificial Intelligence',
  publisher: 'Curieux Academic Journal',
  date: 'October 2024',
  page: 'p. 55',
  url: 'https://www.curieuxacademicjournal.com/_files/ugd/99711c_95397c2ad29e43af88a4539dd7344073.pdf',
  abstract:
    'Proposes a universal method for distinguishing natural humans from artificial beings based on the capacity to perform evolution, and a corresponding framework governments could use to enforce laws and penalize AI systems.',
}

export const activities = [
  {
    name: 'FRC — Team 2367, Lancer Robotics',
    period: 'Aug 2022 – May 2026',
    detail: 'Hybrid member across CAD, Mechanical, Electrical, and Code; our alliance placed 1st at the 2026 Central Valley District/Regional competition.',
  },
  {
    name: 'Machine Learning & AI Club',
    period: 'Aug 2022 – May 2026',
    detail: 'Researched advances in ML and computer vision for object recognition; trained models for club projects.',
  },
  {
    name: 'Aerospace Club at Saint Francis',
    period: 'Aug 2022 – May 2026',
    detail: 'Co-President — co-led pilot talks and airport tours; presented projects on space and green aviation.',
  },
  {
    name: 'Second Harvest Food Bank of Silicon Valley',
    period: 'Aug 2022 – Jun 2026',
    detail: 'Volunteer sorting food for families in need — contributed to helping roughly 35,000 people over the years.',
  },
]
