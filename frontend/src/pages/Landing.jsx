import { Link } from "react-router-dom";
import { useContext } from "react";
import {
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  FolderGit2,
  CodeXml,
  Check,
  ScanText,
  FilePenLine,
  Building2,
  BookUser,
  LockKeyhole,
  BriefcaseBusiness,
} from "lucide-react";
import { Auth } from "../context/Providers";
import { Brand, Switch } from "../components/Common";
function Illustration() {
  return (
    <div className="art" aria-label="Illustration of a sample career profile">
      <div className="paper">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Career profile</span>
          <small>Example</small>
        </div>
        <div className="flex gap-4 items-center my-6">
          <span className="avatar">AM</span>
          <div>
            <h3>Alex Morgan</h3>
            <p>Computer science student</p>
          </div>
        </div>
        {[
          [GraduationCap, "Education", "BSc Computer Science"],
          [FolderGit2, "Project", "Campus event planner"],
          [CodeXml, "Technical skills", "React · Node.js · MongoDB"],
        ].map(([Icon, title, detail]) => (
          <div className="sample" key={title}>
            <i>
              <Icon />
            </i>
            <div>
              <small>{title}</small>
              <strong>{detail}</strong>
            </div>
            <Check />
          </div>
        ))}
      </div>
      <span className="stamp">
        <ShieldCheck />
        Confirmed by you
      </span>
    </div>
  );
}
const features = [
  [
    BookUser,
    "Master Career Profile",
    "Record your education, projects, skills and experience. Confirm each entry when it’s ready.",
  ],
  [
    ScanText,
    "ATS Analyzer",
    "See how your resume matches a job description and understand each gap.",
  ],
  [
    FilePenLine,
    "Resume Tailor & Builder",
    "Build role-specific versions from your confirmed facts.",
  ],
  [Building2, "Company Intelligence", "Research employers before you apply."],
  [
    BriefcaseBusiness,
    "Application Tracker",
    "Organize your applications and next steps.",
  ],
];
export default function Landing() {
  const { user } = useContext(Auth);
  const action = (
    <Link to={user ? "/dashboard" : "/register"} className="btn">
      {user ? "Dashboard" : "Get Started"}
      <ArrowRight />
    </Link>
  );
  return (
    <div className="landing">
      <header className="wrap bar">
        <Brand />
        <nav className="hidden md:flex gap-7">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#privacy">Privacy</a>
        </nav>
        <div className="flex gap-3 items-center">
          <Switch />
          {!user && <Link to="/login">Sign In</Link>}
          <div className="hidden sm:block">{action}</div>
        </div>
      </header>
      <main>
        <section className="wrap hero">
          <div>
            <span className="pill">
              <GraduationCap />
              Built for early careers
            </span>
            <h1>
              One profile.
              <br />
              <span className="accent">Every opportunity.</span>
            </h1>
            <p>
              Turn coursework, side projects and internships into a career
              profile you can trust. Keep your facts ready for every
              application.
            </p>
            <div className="flex items-center gap-5 my-7">
              {action}
              <a href="#how">How it works ↓</a>
            </div>
            <small className="flex gap-2 items-center">
              <LockKeyhole />
              Free to use · Your facts stay private
            </small>
          </div>
          <Illustration />
        </section>
        <div className="band">
          <section className="wrap grid md:grid-cols-2 gap-8 items-center">
            <h2>Stop piecing together your story from old resumes.</h2>
            <p>
              Your first job may still be ahead of you. Bring your hackathons,
              leadership roles and class projects together today, so you can
              find the right example when an opportunity comes along.
            </p>
          </section>
        </div>
        <section className="wrap blockspace" id="features">
          <span className="eyebrow">The toolkit</span>
          <h2>Start with what you’ve done.</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {features.map(([Icon, title, detail], i) => (
              <article
                className={"panel " + (!i ? "md:col-span-2 highlight" : "")}
                key={title}
              >
                <div className="flex justify-between">
                  <i>
                    <Icon />
                  </i>
                  <small>
                    {i === 3 ? "JD + optional search" : "Available now"}
                  </small>
                </div>
                <h3 className="my-3">{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap blockspace" id="how">
          <h2>How ResumeIQ works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              "Create a free account",
              "Add your career facts",
              "Review and confirm",
            ].map((title, i) => (
              <div key={title}>
                <span className="eyebrow">0{i + 1}</span>
                <h3 className="my-2">{title}</h3>
                <p>
                  {
                    [
                      "Sign up with your name and email.",
                      "Start with one skill or a project you can explain. Save drafts as you go.",
                      "Confirm accurate entries. Edit them whenever your experience changes.",
                    ][i]
                  }
                </p>
              </div>
            ))}
          </div>
        </section>
        <section id="privacy" className="wrap panel highlight">
          <ShieldCheck />
          <h2>Your facts, your approval.</h2>
          <p>
            Only your account can open your profile in the app. Your
            confirmation is a personal statement, separate from independent
            verification. You decide whether to send selected excerpts to
            external providers.
          </p>
        </section>
      </main>
      <footer className="wrap flex flex-wrap gap-6 items-center py-12">
        <Brand />
        <a href="#features">Features</a>
        <a href="#how">How it works</a>
        <Link to="/privacy">Privacy policy</Link>
        {action}
      </footer>
    </div>
  );
}
