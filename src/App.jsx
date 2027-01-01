import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import Lenis from "lenis";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  Menu,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import WonderScene from "./WonderScene.jsx";

/* ------------------------------------------------------------------
   Single config block — update email / LinkedIn whenever ready!
------------------------------------------------------------------- */
const PROFILE = {
  name: "Pavan Kalyan",
  fullName: "Y. Pavan Kalyan",
  role: "Full Stack Developer",
  degree: "MCA Student · Loyola Academy",
  location: "Hyderabad, India",
  email: "your-email@example.com",
  github: "https://github.com/pavankalyan02001-blip",
  linkedin: "https://linkedin.com/",
  tagline: "Building ideas into meaningful digital experiences.",
};

const PILLARS = [
  {
    num: "01",
    title: "Curious Mind",
    text: "Grounded in computer applications and drawn to clean architecture, logic, and emerging AI systems.",
  },
  {
    num: "02",
    title: "Builder's Mindset",
    text: "Turning real campus and career problems into working full-stack products from database to interface.",
  },
  {
    num: "03",
    title: "Always Learning",
    text: "Expanding continuously across Python, Django, React, SQL/PostgreSQL, analytics, and applied AI.",
  },
];

const PROJECTS = [
  {
    number: "01",
    name: "Alumni Connect",
    type: "Loyola Academy · Full Stack",
    description:
      "A college alumni networking platform connecting students, alumni, and faculty through profiles, mentorship, community posts, events, and job opportunities.",
    tags: ["Python", "Django", "React", "PostgreSQL"],
    link: "#contact",
  },
  {
    number: "02",
    name: "RESUMEIQ",
    type: "AI · Resume Intelligence",
    description:
      "An AI-focused project exploring resume analysis, skill signals, and intelligent career guidance built with Python and NLP.",
    tags: ["Python", "AI", "NLP"],
    link: "https://github.com/pavankalyan02001-blip/RESUMEIQ",
  },
  {
    number: "03",
    name: "CollegeConnect",
    type: "Full Stack Web Application",
    description:
      "A college-focused web application built to bring campus resources and student community workflows together in one clean platform.",
    tags: ["Full Stack", "Web App", "SQL"],
    link: "#contact",
  },
  {
    number: "04",
    name: "Personal Portfolio",
    type: "Creative Development · 3D Web",
    description:
      "This interactive Visual Wonder portfolio featuring a custom GLSL singularity shader, Lenis smooth scroll, 3D portrait portal, and kinetic motion.",
    tags: ["React", "Three.js", "GLSL", "Framer Motion"],
    link: "#home",
  },
];

const SKILL_GROUPS = [
  { num: "01", title: "Frontend", items: ["React.js", "JavaScript", "HTML5", "CSS3", "Tailwind CSS"] },
  { num: "02", title: "Backend", items: ["Python", "Django", "REST APIs", "Java"] },
  { num: "03", title: "Databases", items: ["SQL", "MySQL", "PostgreSQL", "Database Design"] },
  { num: "04", title: "Data & AI", items: ["Power BI", "Excel", "AI Fundamentals", "Machine Learning"] },
  { num: "05", title: "Tools", items: ["Git", "GitHub", "VS Code", "Postman"] },
  { num: "06", title: "Creative 3D", items: ["Three.js", "WebGL", "GLSL Shaders", "GSAP / Lenis"] },
];

const MARQUEE_A = ["Python", "Django", "React.js", "JavaScript", "PostgreSQL", "Three.js", "REST APIs", "Java"];
const MARQUEE_B = ["Tailwind CSS", "SQL", "MySQL", "Power BI", "Excel", "AI & ML", "Git & GitHub", "WebGL"];

const CERTIFICATES = [
  { num: "CERT · 01", name: "Python Programming", provider: "Infosys" },
  { num: "CERT · 02", name: "SQL", provider: "Infosys" },
  { num: "CERT · 03", name: "Java", provider: "Infosys" },
  { num: "CERT · 04", name: "Artificial Intelligence", provider: "Infosys" },
];

const JOURNEY = [
  {
    year: "2025 — 2027",
    title: "Master of Computer Applications (MCA)",
    place: "Loyola Academy · Hyderabad",
    detail: "Currently pursuing MCA (Expected June 2027), deepening full-stack, database, and AI engineering skills.",
  },
  {
    year: "2025",
    title: "Bachelor of Science — MPC",
    place: "AV College",
    detail: "Graduated with a CGPA of 7.49, building strong mathematical and analytical foundations.",
  },
];

const NAV_ITEMS = [
  ["About", "#about"],
  ["Work", "#work"],
  ["Skills", "#skills"],
  ["Credentials", "#credentials"],
  ["Journey", "#journey"],
  ["Contact", "#contact"],
];

function Reveal({ children, className = "", delay = 0, y = 32 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.72, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ index, eyebrow, title, accent }) {
  return (
    <Reveal className="sec-head">
      <div className="eyebrow">
        {index} // {eyebrow}
      </div>
      <h2 className="sec-title">
        {title} <span>{accent}</span>
      </h2>
    </Reveal>
  );
}

function handleSpotlightMove(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

function ProjectCard({ project, idx, onHover }) {
  const cardRef = useRef(null);

  const onMove = (e) => {
    handleSpotlightMove(e);
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(950px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateY(-4px)`;
  };

  const onLeave = () => {
    onHover("");
    if (cardRef.current) cardRef.current.style.transform = "";
  };

  return (
    <Reveal delay={idx * 0.08}>
      <a
        ref={cardRef}
        className="glass-panel spotlight-card project-card"
        href={project.link}
        target={project.link.startsWith("http") ? "_blank" : undefined}
        rel="noreferrer"
        onMouseMove={onMove}
        onMouseEnter={() => onHover("VIEW")}
        onMouseLeave={onLeave}
      >
        <div>
          <div className="proj-top">
            <span className="proj-num">PROJECT // {project.number}</span>
            <span className="proj-arrow">
              <ArrowUpRight size={18} />
            </span>
          </div>
          <div className="proj-type">{project.type}</div>
          <h3>{project.name}</h3>
          <p>{project.description}</p>
        </div>
        <div className="tags">
          {project.tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      </a>
    </Reveal>
  );
}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSec, setActiveSec] = useState("home");
  const [cursorLabel, setCursorLabel] = useState("");
  const [reelOpen, setReelOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [sent, setSent] = useState(false);

  const scrollRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const portalRef = useRef(null);
  const timelineRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const topScaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });

  const { scrollYProgress: tlProgress } = useScroll({
    target: timelineRef,
    offset: ["start 75%", "end 55%"],
  });
  const tlScaleY = useSpring(tlProgress, { stiffness: 100, damping: 26 });

  // Fast obsidian shutter loader (0.78s)
  useEffect(() => {
    document.title = "Pavan Kalyan — Full Stack Developer";
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 720);
      setProgressPct(Math.round(p * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setLoaded(true), 120);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Lenis buttery smooth scroll + WebGL scroll binding
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    let rafId;
    const onRaf = (time) => {
      lenis.raf(time);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRef.current = window.scrollY / max;
      rafId = requestAnimationFrame(onRaf);
    };
    rafId = requestAnimationFrame(onRaf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Active nav section spy
  useEffect(() => {
    const ids = ["home", "about", "work", "skills", "credentials", "journey", "contact"];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSec(entry.target.id);
        });
      },
      { rootMargin: "-38% 0px -48% 0px", threshold: 0.01 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Global mouse tracking for WebGL shader light + magnetic reticle cursor
  useEffect(() => {
    let rx = window.innerWidth / 2;
    let ry = window.innerHeight / 2;
    let tx = rx;
    let ty = ry;
    let raf;

    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
      if (dotRef.current) {
        dotRef.current.style.left = `${tx}px`;
        dotRef.current.style.top = `${ty}px`;
      }
    };

    const follow = () => {
      rx += (tx - rx) * 0.16;
      ry += (ty - ry) * 0.16;
      if (ringRef.current) {
        ringRef.current.style.left = `${rx}px`;
        ringRef.current.style.top = `${ry}px`;
      }
      raf = requestAnimationFrame(follow);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(follow);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const handlePortalMove = (e) => {
    if (!portalRef.current) return;
    const r = portalRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    portalRef.current.style.transform = `rotateY(${(px * 15).toFixed(2)}deg) rotateX(${(-py * 12).toFixed(2)}deg) translateY(-4px)`;
  };

  const resetPortal = () => {
    setCursorLabel("");
    if (portalRef.current) portalRef.current.style.transform = "";
  };

  const copyText = (label, value) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(label);
    setTimeout(() => setCopied(""), 1800);
  };

  const submitForm = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Portfolio enquiry from ${form.name}`);
    const body = encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`);
    setSent(true);
    window.location.href = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
    setTimeout(() => setSent(false), 3200);
  };

  return (
    <>
      <WonderScene scrollRef={scrollRef} pointerRef={pointerRef} />
      <div className="ambient-grade" aria-hidden="true" />
      <div className="ambient-grid" aria-hidden="true" />
      <div className="ambient-grain" aria-hidden="true" />
      <motion.div className="scroll-spine-top" style={{ scaleX: topScaleX }} />

      {/* Magnetic custom reticle */}
      <div ref={dotRef} className="cursor-dot" />
      <div ref={ringRef} className={`cursor-ring${cursorLabel ? " active" : ""}`}>
        {cursorLabel}
      </div>

      {/* Snappy obsidian shutter loader */}
      <AnimatePresence>
        {!loaded && (
          <motion.div
            className="loader-curtain"
            initial={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="loader-inner">
              <div className="loader-mark">
                PK<span>.</span>
              </div>
              <div className="loader-bar">
                <div className="loader-bar-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="loader-num">ENTERING // {String(progressPct).padStart(3, "0")}%</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating glass pill navbar */}
      <header className="navbar-shell">
        <a className="brand" href="#home" onMouseEnter={() => setCursorLabel("HOME")} onMouseLeave={() => setCursorLabel("")}>
          PK<span>.</span>
        </a>
        <nav className={`nav-links${menuOpen ? " open" : ""}`}>
          {NAV_ITEMS.map(([label, href]) => (
            <a
              key={label}
              href={href}
              className={activeSec === href.slice(1) ? "active" : ""}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}
        </nav>
        <a
          className="nav-cta"
          href="#contact"
          onMouseEnter={() => setCursorLabel("TALK")}
          onMouseLeave={() => setCursorLabel("")}
        >
          LET&apos;S TALK <ArrowUpRight size={14} />
        </a>
        <button className="menu-toggle" onClick={() => setMenuOpen((v) => !v)} aria-label="Toggle navigation">
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      <main>
        {/* ============ HERO ============ */}
        <section className="hero wrap" id="home">
          <div className="hero-grid">
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: loaded ? 1 : 0, y: loaded ? 0 : 36 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="hero-badge">
                <span className="pulse-dot" />
                <span>PORTFOLIO // 2026 · OPEN TO OPPORTUNITIES</span>
              </div>
              <p className="hero-kicker">HELLO, I&apos;M</p>
              <h1 className="hero-name">
                PAVAN
                <br />
                <span className="gradient-name">KALYAN</span>
                <span className="dot">.</span>
              </h1>
              <div className="hero-role">
                <span>MCA STUDENT</span>
                <span className="sep" />
                <span>FULL STACK DEVELOPER</span>
              </div>
              <p className="hero-copy">
                {PROFILE.tagline} Focused on Python, Django, React, databases, and applied AI — turning ideas into crisp, resilient web products.
              </p>
              <div className="hero-actions">
                <a
                  href="#work"
                  className="btn-primary"
                  onMouseEnter={() => setCursorLabel("GO")}
                  onMouseLeave={() => setCursorLabel("")}
                >
                  Explore Work <ArrowUpRight size={16} />
                </a>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setReelOpen(true)}
                  onMouseEnter={() => setCursorLabel("PLAY")}
                  onMouseLeave={() => setCursorLabel("")}
                >
                  <Play size={15} fill="currentColor" /> Watch Reel
                </button>
              </div>
            </motion.div>

            {/* 3D Depth-Tilt Glass Portrait Portal */}
            <motion.div
              className="portal-wrap"
              initial={{ opacity: 0, scale: 0.9, y: 28 }}
              animate={{ opacity: loaded ? 1 : 0, scale: loaded ? 1 : 0.9, y: loaded ? 0 : 28 }}
              transition={{ duration: 1.0, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="portal-orbit" />
              <div
                ref={portalRef}
                className="portal-card"
                onMouseMove={handlePortalMove}
                onMouseEnter={() => setCursorLabel("PK")}
                onMouseLeave={resetPortal}
              >
                <div className="portal-inner">
                  <img src="/images/pk_portrait.jpg" alt="Pavan Kalyan" fetchPriority="high" />
                  <div className="portal-hud-top">
                    <span>HYD · INDIA</span>
                    <span>MCA &apos;27</span>
                  </div>
                  <div className="portal-hud-bottom">
                    <div>
                      <strong>{PROFILE.fullName}</strong>
                      <span>FULL STACK · AI · 3D WEB</span>
                    </div>
                    <Sparkles size={20} color="#ff4757" />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          <div className="hero-footer-bar">
            <span>DESIGN · DEVELOP · SHIP</span>
            <a className="scroll-cue" href="#about">
              SCROLL TO EXPLORE <ArrowDown size={15} />
            </a>
            <span>01 — 07</span>
          </div>
        </section>

        {/* ============ 01 // ABOUT ============ */}
        <section className="section-pad wrap" id="about">
          <SectionHeading index="01" eyebrow="INTRODUCTION" title="BACKGROUND" accent="& APPROACH." />
          <div className="about-grid">
            <Reveal>
              <p className="about-manifesto">
                Curious mind.
                <br />
                <span>Builder&apos;s mindset.</span>
                <br />
                Always learning.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="glass-panel spotlight-card about-card" onMouseMove={handleSpotlightMove}>
                <p>
                  I&apos;m <strong>Pavan Kalyan</strong>, a postgraduate student pursuing my Master of Computer Applications at <strong>Loyola Academy, Hyderabad</strong>.
                </p>
                <p>
                  I specialize in full-stack development with Python, Django, React, SQL/PostgreSQL, and AI-assisted applications — crafting digital products that feel unmistakably sharp in both engineering and visual craft.
                </p>
                <div className="stat-strip">
                  <div className="stat-box">
                    <strong>MCA &apos;27</strong>
                    <span>Loyola Academy</span>
                  </div>
                  <div className="stat-box">
                    <strong>7.49</strong>
                    <span>B.Sc. MPC CGPA</span>
                  </div>
                  <div className="stat-box">
                    <strong>04+</strong>
                    <span>Featured Builds</span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="pillar-row">
            {PILLARS.map((p, i) => (
              <Reveal key={p.num} delay={i * 0.08}>
                <div className="glass-panel spotlight-card pillar-card" onMouseMove={handleSpotlightMove}>
                  <span className="p-num">{p.num} // PILLAR</span>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ============ 02 // WORK ============ */}
        <section className="section-pad wrap" id="work">
          <SectionHeading index="02" eyebrow="SELECTED WORK" title="THINGS" accent="I BUILT." />
          <div className="projects-grid">
            {PROJECTS.map((project, idx) => (
              <ProjectCard key={project.number} project={project} idx={idx} onHover={setCursorLabel} />
            ))}
          </div>
        </section>

        {/* ============ 03 // TOOLKIT ============ */}
        <section className="section-pad" id="skills">
          <div className="wrap">
            <SectionHeading index="03" eyebrow="CAPABILITIES" title="MY" accent="TOOLKIT." />
          </div>

          <div className="marquee-wrap">
            <div className="marquee-track">
              {[...MARQUEE_A, ...MARQUEE_A, ...MARQUEE_A, ...MARQUEE_A].map((item, i) => (
                <div key={`a-${i}`} className={`mq-pill${i % 3 === 0 ? " hot" : ""}`}>
                  <i /> {item}
                </div>
              ))}
            </div>
            <div className="marquee-track rev">
              {[...MARQUEE_B, ...MARQUEE_B, ...MARQUEE_B, ...MARQUEE_B].map((item, i) => (
                <div key={`b-${i}`} className={`mq-pill${i % 4 === 1 ? " hot" : ""}`}>
                  <i /> {item}
                </div>
              ))}
            </div>
          </div>

          <div className="wrap">
            <div className="skills-grid">
              {SKILL_GROUPS.map((g, i) => (
                <Reveal key={g.num} delay={i * 0.06}>
                  <div className="glass-panel spotlight-card skill-card" onMouseMove={handleSpotlightMove}>
                    <span className="s-idx">{g.num} // STACK</span>
                    <h3>{g.title}</h3>
                    <div className="tags">
                      {g.items.map((item) => (
                        <span key={item} className="tag">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ============ 04 // CREDENTIALS ============ */}
        <section className="section-pad wrap" id="credentials">
          <SectionHeading index="04" eyebrow="LEARNING MILESTONES" title="CERTIFICATES" accent="& FOCUS." />
          <div className="cert-grid">
            {CERTIFICATES.map((cert, i) => (
              <Reveal key={cert.name} delay={i * 0.07}>
                <div className="glass-panel spotlight-card cert-card" onMouseMove={handleSpotlightMove}>
                  <span>{cert.num}</span>
                  <div>
                    <h3>{cert.name}</h3>
                    <p>{cert.provider}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.12}>
            <div className="glass-panel open-card">
              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  EXPERIENCE &amp; INTERNSHIPS
                </div>
                <h3>Open to Full Stack &amp; AI Engineering Internships.</h3>
                <p>
                  Ready to contribute to real-world products, backend APIs, React interfaces, and data-driven engineering teams.
                </p>
              </div>
              <a
                href="#contact"
                className="btn-primary"
                onMouseEnter={() => setCursorLabel("HIRE")}
                onMouseLeave={() => setCursorLabel("")}
              >
                Let&apos;s Connect <ArrowUpRight size={15} />
              </a>
            </div>
          </Reveal>
        </section>

        {/* ============ 05 // JOURNEY ============ */}
        <section className="section-pad wrap" id="journey">
          <SectionHeading index="05" eyebrow="EDUCATION & PATH" title="THE" accent="JOURNEY." />
          <div ref={timelineRef} className="timeline">
            <div className="tl-rail">
              <motion.div className="tl-rail-fill" style={{ scaleY: tlScaleY }} />
            </div>
            {JOURNEY.map((item, i) => (
              <Reveal key={item.year} delay={i * 0.1} className="tl-entry">
                <span className="tl-dot" />
                <div className="glass-panel spotlight-card tl-item" onMouseMove={handleSpotlightMove}>
                  <span className="tl-year">{item.year}</span>
                  <h3>{item.title}</h3>
                  <p className="tl-place">{item.place}</p>
                  <p className="tl-detail">{item.detail}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ============ 06 // CONTACT ============ */}
        <section className="section-pad wrap" id="contact">
          <SectionHeading index="06" eyebrow="GET IN TOUCH" title="LET'S MAKE" accent="IT HAPPEN." />
          <div className="contact-grid">
            <Reveal className="contact-left">
              <h3>
                Have a bold idea?
                <br />
                <span>Let&apos;s build it.</span>
              </h3>
              <p>
                Open to internships, full-stack collaborations, AI builds, and creative developer projects. Reach out directly or drop a message.
              </p>
              <div className="contact-chips">
                <a className="c-chip" href={PROFILE.github} target="_blank" rel="noreferrer">
                  <span>GitHub · pavankalyan02001-blip</span>
                  <ArrowUpRight size={16} />
                </a>
                <button
                  type="button"
                  className="c-chip"
                  onClick={() => copyText("email", PROFILE.email)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                    <Mail size={16} color="#ff4757" /> {PROFILE.email}
                  </span>
                  {copied === "email" ? <Check size={16} color="#22c55e" /> : <Copy size={15} />}
                </button>
                <a className="c-chip" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                  <span>LinkedIn Profile</span>
                  <ArrowUpRight size={16} />
                </a>
              </div>
            </Reveal>

            <Reveal delay={0.12}>
              <form className="glass-panel contact-form" onSubmit={submitForm}>
                <label>
                  Your Name
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Name"
                  />
                </label>
                <label>
                  Your Email
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@domain.com"
                  />
                </label>
                <label>
                  Your Message
                  <textarea
                    required
                    rows={4}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Tell me about your project or opportunity..."
                  />
                </label>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ justifyContent: "center", marginTop: 6 }}
                  onMouseEnter={() => setCursorLabel("SEND")}
                  onMouseLeave={() => setCursorLabel("")}
                >
                  {sent ? "OPENING EMAIL APP..." : "SEND MESSAGE"} <ArrowUpRight size={16} />
                </button>
              </form>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="footer wrap">
        <a className="brand" href="#home">
          PK<span>.</span>
        </a>
        <span>© 2026 {PROFILE.fullName.toUpperCase()} · {PROFILE.location.toUpperCase()}</span>
        <a href="#home">BACK TO TOP ↑</a>
      </footer>

      {/* Video Reel Lightbox */}
      <AnimatePresence>
        {reelOpen && (
          <motion.div
            className="reel-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReelOpen(false)}
          >
            <motion.div
              className="reel-modal-inner"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="reel-close" onClick={() => setReelOpen(false)} aria-label="Close video">
                <X size={18} />
              </button>
              <video src="/media/pavan-hollywood-trailer.mp4" controls autoPlay playsInline />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
