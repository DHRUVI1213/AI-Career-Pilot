"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Bell, BookOpen, BriefcaseBusiness, CalendarDays,
  Check, CheckCircle2, ChevronDown, CircleHelp, Clock3, FileText, GraduationCap, LayoutDashboard,
  Eye, EyeOff, LoaderCircle, LogOut, Menu, MessageSquareText, MoreHorizontal, Plus, Search, Settings2, ShieldCheck,
  Sparkles, Target, TrendingUp, UploadCloud, UserRound, Users, X, Zap
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";

type Tab = "Overview" | "Resume Analyzer" | "Job Match" | "Interview Prep" | "Learning Roadmap" | "Applications" | "Profile";
type AnyRecord = Record<string, any>;
type JobMatchForm = { job_title: string; company: string; job_description: string };
type InterviewForm = { job_title: string; category: string; job_description: string };
type RoadmapForm = { target_role: string; missing_skills: string };
type ApplicationForm = { company: string; job_title: string; job_description: string; application_url: string; applied_date: string; interview_date: string; notes: string; status: string };
type DashboardData = {
  resume: { id: string; score: number; skills: string[] } | null;
  average_match: number; interview_count: number; average_interview_score: number;
  learning: { completed: number; total: number }; applications: number;
  upcoming_interviews: AnyRecord[]; recent_applications: AnyRecord[];
  readiness: number; chart: { labels: string[]; values: number[] };
};
const navigation: { name: Tab; icon: typeof LayoutDashboard; section?: string }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Resume Analyzer", icon: FileText, section: "CAREER TOOLS" },
  { name: "Job Match", icon: Target },
  { name: "Interview Prep", icon: MessageSquareText },
  { name: "Learning Roadmap", icon: BookOpen },
  { name: "Applications", icon: BriefcaseBusiness, section: "WORKSPACE" },
  { name: "Profile", icon: UserRound, section: "ACCOUNT" }
];
const statuses = ["Applied", "Under Review", "Interview Scheduled", "Selected", "Rejected"];

function Button({ children, onClick, type = "button", variant = "primary", disabled, className = "" }: {
  children: ReactNode; onClick?: () => void; type?: "button" | "submit"; variant?: "primary" | "soft" | "plain" | "danger"; disabled?: boolean; className?: string;
}) {
  const styles = { primary: "bg-brand text-white hover:bg-[#195744]", soft: "bg-mint text-brand hover:bg-[#dcefe4]", plain: "bg-white border border-line text-ink hover:bg-gray-50", danger: "bg-red-50 text-red-600 hover:bg-red-100" };
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}>{children}</button>;
}
function Field({ label, type = "text", ...props }: { label: string; name?: string; type?: string; placeholder?: string; required?: boolean; value?: string; onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === "password";
  return <label className="block space-y-1.5 text-sm font-medium text-ink">{label}<span className="relative block"><input {...props} type={isPassword && passwordVisible ? "text" : type} className={`w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-normal outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-4 focus:ring-brand/10 ${isPassword ? "pr-11" : ""}`} />{isPassword && <button type="button" aria-label={passwordVisible ? "Hide password" : "Show password"} aria-pressed={passwordVisible} onClick={() => setPasswordVisible((visible) => !visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>}</span></label>;
}
function TextArea({ label, ...props }: { label: string; name?: string; placeholder?: string; required?: boolean; rows?: number; value?: string; onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void }) {
  return <label className="block space-y-1.5 text-sm font-medium text-ink">{label}<textarea {...props} className="w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-normal outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-4 focus:ring-brand/10" /></label>;
}
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}
function SectionTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold tracking-tight">{title}</h2>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>{action}</div>;
}
function Loading({ label = "Loading..." }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin" />{label}</div>;
}
function Empty({ title, body, icon: Icon = Sparkles }: { title: string; body: string; icon?: typeof Sparkles }) {
  return <div className="rounded-2xl border border-dashed border-line bg-[#fbfcfb] px-5 py-10 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-mint text-brand"><Icon size={20} /></div><h3 className="mt-3 font-semibold">{title}</h3><p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p></div>;
}
function Pill({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "gray" | "amber" | "red" | "blue" }) {
  const tones = { green: "bg-mint text-brand", gray: "bg-gray-100 text-gray-600", amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-600", blue: "bg-blue-50 text-blue-700" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}
function scoreTone(score: number) { return score >= 75 ? "green" : score >= 50 ? "amber" : "red"; }
function getError(error: unknown) { return error instanceof Error ? error.message : "Something went wrong. Please try again."; }

export default function Home() {
  const [user, setUser] = useState<AnyRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [configurationError, setConfigurationError] = useState("");
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    try {
      const supabase = getSupabase();
      supabase.auth.getSession().then(({ data, error }) => {
        if (error) setConfigurationError(error.message);
        setUser(data.session?.user || null);
        setAuthReady(true);
      }).catch((error: unknown) => { setConfigurationError(getError(error)); setAuthReady(true); });
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        setUser(session?.user || null);
        if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      });
      return () => listener.subscription.unsubscribe();
    } catch (error) {
      setConfigurationError(getError(error));
      setAuthReady(true);
    }
  }, []);

  if (!authReady) return <div className="grid min-h-screen place-items-center"><Loading label="Preparing your workspace..." /></div>;
  if (configurationError) return <div className="grid min-h-screen place-items-center p-5"><Card className="max-w-lg"><Pill tone="amber">Setup needed</Pill><h1 className="mt-3 text-xl font-bold">Connect your Supabase project</h1><p className="mt-2 text-sm leading-6 text-muted">{configurationError}</p><p className="mt-3 text-sm text-muted">Copy <code>web/.env.example</code> to <code>web/.env.local</code>, add your Supabase URL and anon key, then restart the web app.</p></Card></div>;
  if (user && passwordRecovery) return <PasswordRecovery onComplete={() => setPasswordRecovery(false)} />;
  return user ? <Workspace user={user} /> : <AuthScreen />;
}

function PasswordRecovery({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(""); setNotice("");
    if (password.length < 8) { setError("Choose a password with at least 8 characters."); return; }
    if (password !== confirm) { setError("The passwords don't match."); return; }
    setBusy(true);
    try {
      const { error: resultError } = await getSupabase().auth.updateUser({ password });
      if (resultError) throw resultError;
      setNotice("Your password has been updated.");
      window.setTimeout(onComplete, 900);
    } catch (err) { setError(getError(err)); }
    finally { setBusy(false); }
  };
  return <main className="grid min-h-screen place-items-center bg-[#f7f9f7] p-5"><Card className="w-full max-w-md"><Pill tone="green">ACCOUNT RECOVERY</Pill><h1 className="mt-4 text-2xl font-bold">Choose a new password</h1><p className="mt-2 text-sm text-muted">Your new password must be at least 8 characters.</p>{error && <div role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}{notice && <div role="status" className="mt-4 rounded-xl bg-mint p-3 text-sm text-brand">{notice}</div>}<form onSubmit={submit} className="mt-5 space-y-4"><Field label="New password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /><Field label="Confirm new password" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required /><Button type="submit" className="w-full" disabled={busy}>{busy && <LoaderCircle size={15} className="animate-spin" />}Update password</Button></form></Card></main>;
}

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const auth = getSupabase().auth;
      if (mode === "signup") {
        const { data, error: resultError } = await auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (resultError) throw resultError;
        if (!data.session) setNotice("Check your inbox to confirm your email, then sign in.");
      } else if (mode === "reset") {
        const { error: resultError } = await auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
        if (resultError) throw resultError;
        setNotice("If an account exists for this email, a password reset link is on its way.");
      } else {
        const { error: resultError } = await auth.signInWithPassword({ email, password });
        if (resultError) throw resultError;
      }
    } catch (err) { setError(getError(err)); } finally { setBusy(false); }
  };
  return <main className="grid min-h-screen bg-white lg:grid-cols-[1fr_1fr]">
    <div className="relative hidden overflow-hidden bg-[#153d32] p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -right-36 -top-32 h-[440px] w-[440px] rounded-full border border-white/10" /><div className="absolute -right-20 -top-16 h-[300px] w-[300px] rounded-full border border-white/10" />
      <a href="#" className="relative flex items-center gap-2.5 text-xl font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#b8e3c9] text-[#153d32]"><Sparkles size={20} /></span>careerpilot</a>
      <div className="relative max-w-xl"><Pill tone="green">YOUR CAREER, IN MOTION</Pill><h1 className="mt-6 text-5xl font-bold leading-[1.12] tracking-tight">A little more ready for what’s next.</h1><p className="mt-5 max-w-lg text-lg leading-8 text-white/70">One calm, focused place to sharpen your resume, prepare for interviews, and keep every opportunity moving.</p>
        <div className="mt-10 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#b8e3c9] text-[#153d32]"><TrendingUp size={19} /></div><div><p className="font-semibold">Momentum is built one step at a time</p><p className="mt-1 text-sm text-white/60">Your next small step is waiting for you.</p></div></div></div>
      </div>
      <p className="relative text-sm text-white/50">Thoughtful tools for your next chapter.</p>
    </div>
    <div className="flex items-center justify-center px-6 py-12"><div className="w-full max-w-[410px]">
      <a href="#" className="mb-10 flex items-center gap-2 text-lg font-bold lg:hidden"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white"><Sparkles size={17} /></span>careerpilot</a>
      <div className="mb-8"><Pill tone="green">{mode === "signup" ? "START YOUR JOURNEY" : mode === "reset" ? "ACCOUNT RECOVERY" : "WELCOME BACK"}</Pill><h2 className="mt-4 text-3xl font-bold tracking-tight">{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in to CareerPilot"}</h2><p className="mt-2 text-sm text-muted">{mode === "signup" ? "Your next step starts with a free account." : mode === "reset" ? "We’ll email you a secure password reset link." : "Pick up right where you left off."}</p></div>
      {notice && <div role="status" className="mb-4 rounded-xl bg-mint p-3 text-sm text-brand">{notice}</div>}
      {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <form className="space-y-4" onSubmit={submit}>
        {mode === "signup" && <Field label="Full name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />}
        <Field label="Email address" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {mode !== "reset" && <Field label="Password" type="password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />}
        {mode === "login" && <div className="text-right"><button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => { setMode("reset"); setError(""); setNotice(""); }}>Forgot password?</button></div>}
        <Button type="submit" disabled={busy} className="w-full py-3">{busy && <LoaderCircle size={16} className="animate-spin" />}{mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}<ArrowRight size={16} /></Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">{mode === "signup" ? "Already have an account?" : mode === "reset" ? "Remembered your password?" : "New to CareerPilot?"}{" "}
        <button className="font-semibold text-brand hover:underline" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); setNotice(""); }}>{mode === "signup" || mode === "reset" ? "Sign in" : "Create an account"}</button>
      </p>
      <p className="mt-10 text-center text-xs text-muted"><ShieldCheck size={14} className="mr-1 inline" />Your data is private and protected.</p>
    </div></div>
  </main>;
}

function Workspace({ user }: { user: AnyRecord }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [resumes, setResumes] = useState<AnyRecord[]>([]);
  const [matches, setMatches] = useState<AnyRecord[]>([]);
  const [interviews, setInterviews] = useState<AnyRecord[]>([]);
  const [roadmaps, setRoadmaps] = useState<AnyRecord[]>([]);
  const [applications, setApplications] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobForm, setJobForm] = useState({ job_title: "", company: "", job_description: "" });
  const [matchReport, setMatchReport] = useState<AnyRecord | null>(null);
  const [interviewForm, setInterviewForm] = useState({ job_title: "", category: "Technical", job_description: "" });
  const [activeInterview, setActiveInterview] = useState<AnyRecord | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [answerIndex, setAnswerIndex] = useState(0);
  const [evaluation, setEvaluation] = useState<AnyRecord | null>(null);
  const [roadmapForm, setRoadmapForm] = useState({ target_role: "", missing_skills: "" });
  const [applicationEdit, setApplicationEdit] = useState<string | null>(null);
  const [applicationForm, setApplicationForm] = useState({ company: "", job_title: "", job_description: "", application_url: "", applied_date: new Date().toISOString().slice(0, 10), interview_date: "", notes: "", status: "Applied" });

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    const results = await Promise.allSettled([
      api<DashboardData>("/dashboard"), api<AnyRecord[]>("/resumes"), api<AnyRecord[]>("/matches"),
      api<AnyRecord[]>("/interviews"), api<AnyRecord[]>("/roadmaps"), api<AnyRecord[]>("/applications")
    ]);
    const failure = results.find((result) => result.status === "rejected") as PromiseRejectedResult | undefined;
    if (failure) setError(getError(failure.reason));
    if (results[0].status === "fulfilled") setDashboard(results[0].value);
    if (results[1].status === "fulfilled") setResumes(results[1].value);
    if (results[2].status === "fulfilled") setMatches(results[2].value);
    if (results[3].status === "fulfilled") setInterviews(results[3].value);
    if (results[4].status === "fulfilled") setRoadmaps(results[4].value);
    if (results[5].status === "fulfilled") setApplications(results[5].value);
    setLoading(false);
  }, []);
  useEffect(() => { void loadData(); }, [loadData]);
  const run = async (work: () => Promise<void>, success?: string) => {
    setBusy(true); setError(""); setNotice("");
    try { await work(); if (success) setNotice(success); await loadData(); }
    catch (err) { setError(getError(err)); }
    finally { setBusy(false); }
  };
  const logout = async () => { const { error: authError } = await getSupabase().auth.signOut(); if (authError) setError(authError.message); };

  const uploadResume = async (event: FormEvent) => {
    event.preventDefault();
    if (!resumeFile) { setError("Choose a PDF resume first."); return; }
    if (resumeFile.type !== "application/pdf" || resumeFile.size > 8 * 1024 * 1024) { setError("Choose a PDF file no larger than 8 MB."); return; }
    setResumeBusy(true); setError(""); setNotice("");
    try { const body = new FormData(); body.append("resume", resumeFile); await api("/resumes/analyze", { method: "POST", body }); setResumeFile(null); setNotice("Resume analyzed and saved securely."); await loadData(); }
    catch (err) { setError(getError(err)); } finally { setResumeBusy(false); }
  };
  const analyzeMatch = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => { const report = await api<AnyRecord>("/matches", { method: "POST", body: JSON.stringify(jobForm) }); setMatchReport(report); }, "Job match report ready.");
  };
  const createInterview = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => { const session = await api<AnyRecord>("/interviews", { method: "POST", body: JSON.stringify(interviewForm) }); setActiveInterview(session); setEvaluation(null); setAnswerText(""); setAnswerIndex(0); }, "Personalized interview questions generated.");
  };
  const submitAnswer = (event: FormEvent) => {
    event.preventDefault();
    if (!activeInterview) return;
    void run(async () => {
      const result = await api<AnyRecord>(`/interviews/${activeInterview.id}/answer`, { method: "POST", body: JSON.stringify({ answer: answerText, question_index: answerIndex }) });
      setEvaluation(result.evaluation); setAnswerText("");
      setInterviews((old) => old.map((item) => item.id === activeInterview.id ? { ...item, score: result.session_score } : item));
    }, "Answer evaluated. Keep practicing!");
  };
  const createRoadmap = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const roadmap = await api<AnyRecord>("/roadmaps", { method: "POST", body: JSON.stringify({ target_role: roadmapForm.target_role, missing_skills: roadmapForm.missing_skills.split(",").map((item) => item.trim()).filter(Boolean) }) });
      setRoadmaps((old) => [roadmap, ...old]);
    }, "Your learning roadmap is ready.");
  };
  const toggleTask = (task: AnyRecord) => {
    void run(async () => {
      const updated = await api<AnyRecord>(`/learning-tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ completed: !task.completed }) });
      setRoadmaps((old) => old.map((roadmap) => ({ ...roadmap, learning_tasks: roadmap.learning_tasks?.map((row: AnyRecord) => row.id === task.id ? updated : row) })));
    });
  };
  const resetApplicationForm = () => {
    setApplicationEdit(null); setApplicationForm({ company: "", job_title: "", job_description: "", application_url: "", applied_date: new Date().toISOString().slice(0, 10), interview_date: "", notes: "", status: "Applied" });
  };
  const saveApplication = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api(`/applications${applicationEdit ? `/${applicationEdit}` : ""}`, { method: applicationEdit ? "PATCH" : "POST", body: JSON.stringify({ ...applicationForm, interview_date: applicationForm.interview_date || null }) });
      resetApplicationForm();
    }, applicationEdit ? "Application updated." : "Application added to your tracker.");
  };
  const editApplication = (item: AnyRecord) => {
    setApplicationEdit(item.id);
    setApplicationForm({ company: item.company, job_title: item.job_title, job_description: item.job_description || "", application_url: item.application_url || "", applied_date: item.applied_date || "", interview_date: item.interview_date || "", notes: item.notes || "", status: item.status });
    document.getElementById("application-form")?.scrollIntoView({ behavior: "smooth" });
  };
  const deleteApplication = (id: string) => {
    if (!window.confirm("Delete this application? This cannot be undone.")) return;
    void run(async () => { await api(`/applications/${id}`, { method: "DELETE" }); }, "Application deleted.");
  };

  const pageTitle = tab === "Overview" ? "Your career workspace" : tab;
  const firstName = user.user_metadata?.full_name?.split(" ")[0] || user.email?.split("@")[0] || "there";
  return <div className="min-h-screen">
    <aside className={`fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col border-r border-line bg-white transition-transform lg:translate-x-0 ${mobileMenu ? "translate-x-0" : "-translate-x-full"}`}>
      <a href="#" onClick={(event) => { event.preventDefault(); setTab("Overview"); setMobileMenu(false); }} className="flex h-[76px] items-center gap-2.5 border-b border-line px-6 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Sparkles size={19} /></span>careerpilot<span className="ml-auto rounded bg-mint px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-brand">beta</span></a>
      <div className="px-4 pt-6"><p className="px-3 pb-2 text-[10px] font-bold tracking-[.13em] text-gray-400">YOUR WORKSPACE</p>{navigation.map((item) => {
        const Icon = item.icon;
        return <div key={item.name}>{item.section && item.name !== "Resume Analyzer" && <p className="px-3 pb-2 pt-5 text-[10px] font-bold tracking-[.13em] text-gray-400">{item.section}</p>}{item.section === "CAREER TOOLS" && <p className="px-3 pb-2 pt-5 text-[10px] font-bold tracking-[.13em] text-gray-400">{item.section}</p>}
          <button onClick={() => { setTab(item.name); setMobileMenu(false); }} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${tab === item.name ? "bg-mint font-semibold text-brand" : "text-muted hover:bg-gray-50 hover:text-ink"}`}><Icon size={17} />{item.name}{tab === item.name && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand" />}</button></div>;
      })}</div>
      <div className="mt-auto p-4"><div className="mb-3 rounded-2xl bg-[#f5f8f6] p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Zap size={15} className="text-amber-500" />A good next step</div><p className="mt-2 text-xs leading-5 text-muted">Small, consistent practice adds up. Your career dashboard keeps your progress in view.</p><button onClick={() => setTab("Learning Roadmap")} className="mt-2 text-xs font-semibold text-brand">Explore your roadmap <ArrowRight size={12} className="inline" /></button></div>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-gray-50 hover:text-ink"><LogOut size={16} />Sign out</button>
      </div>
    </aside>
    {mobileMenu && <button aria-label="Close navigation" onClick={() => setMobileMenu(false)} className="fixed inset-0 z-20 bg-black/30 lg:hidden" />}
    <div className="min-h-screen lg:pl-[260px]">
      <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur sm:px-7">
        <div className="flex min-w-0 items-center gap-3"><button className="rounded-lg p-2 text-muted hover:bg-gray-100 lg:hidden" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="hidden text-xs text-muted sm:block">Workspace <span className="mx-1.5">/</span></div><h1 className="truncate text-base font-bold sm:text-lg">{pageTitle}</h1></div>
        <div className="flex items-center gap-2 sm:gap-4"><div className="relative"><button className="relative rounded-xl p-2 text-muted hover:bg-gray-100" aria-label="Upcoming interview notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(!notificationsOpen)}><Bell size={18} />{dashboard?.upcoming_interviews.length ? <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-orange-500 px-1 text-[9px] font-bold text-white">{dashboard.upcoming_interviews.length}</span> : null}</button>{notificationsOpen && <div className="absolute right-0 top-12 z-30 w-[min(320px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-4 shadow-xl"><div className="flex items-center justify-between"><p className="font-semibold">Upcoming interviews</p><button aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}><X size={15} className="text-muted" /></button></div>{dashboard?.upcoming_interviews.length ? <div className="mt-2 divide-y divide-line">{dashboard.upcoming_interviews.map((item) => <button key={item.id} onClick={() => { setTab("Applications"); setNotificationsOpen(false); }} className="flex w-full items-center justify-between gap-3 py-3 text-left"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{item.job_title}</span><span className="text-xs text-muted">{item.company}</span></span><Pill tone="blue">{new Date(`${item.interview_date}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</Pill></button>)}</div> : <p className="mt-3 text-sm text-muted">No upcoming interviews. Add one to your application tracker to get a reminder here.</p>}</div>}</div><div className="hidden h-8 w-px bg-line sm:block" /><button className="flex items-center gap-2" aria-label="Open profile" onClick={() => setTab("Profile")}><span className="grid h-9 w-9 place-items-center rounded-full bg-[#dcefe4] text-xs font-bold uppercase text-brand">{firstName.slice(0, 2)}</span><span className="hidden max-w-[110px] truncate text-left text-sm font-semibold sm:block">{firstName}</span><ChevronDown size={14} className="hidden text-muted sm:block" /></button></div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8">
        {error && <div role="alert" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></div>}
        {notice && <div role="status" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-green-100 bg-mint px-4 py-3 text-sm text-brand"><span>{notice}</span><button aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={16} /></button></div>}
        {loading && !dashboard ? <Loading label="Loading your career data..." /> : <>
          {tab === "Overview" && <Overview dashboard={dashboard} firstName={firstName} onNavigate={setTab} loading={loading} />}
          {tab === "Resume Analyzer" && <ResumePage resumes={resumes} resumeFile={resumeFile} setResumeFile={setResumeFile} onSubmit={uploadResume} busy={resumeBusy} />}
          {tab === "Job Match" && <MatchPage form={jobForm} setForm={setJobForm} onSubmit={analyzeMatch} busy={busy} report={matchReport} history={matches} resumes={resumes} />}
          {tab === "Interview Prep" && <InterviewPage form={interviewForm} setForm={setInterviewForm} onSubmit={createInterview} busy={busy} session={activeInterview} answer={answerText} setAnswer={setAnswerText} answerIndex={answerIndex} setAnswerIndex={setAnswerIndex} evaluation={evaluation} setEvaluation={setEvaluation} submitAnswer={submitAnswer} history={interviews} />}
          {tab === "Learning Roadmap" && <RoadmapPage form={roadmapForm} setForm={setRoadmapForm} onSubmit={createRoadmap} busy={busy} roadmaps={roadmaps} toggleTask={toggleTask} />}
          {tab === "Applications" && <ApplicationsPage applications={applications} form={applicationForm} setForm={setApplicationForm} onSubmit={saveApplication} busy={busy} editing={applicationEdit} cancelEdit={resetApplicationForm} edit={editApplication} remove={deleteApplication} />}
          {tab === "Profile" && <ProfilePage user={user} />}
        </>}
        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted"><span>© 2025 CareerPilot · Your next chapter, one step at a time.</span><span className="flex items-center gap-1"><ShieldCheck size={13} />Private by design</span></footer>
      </main>
    </div>
  </div>;
}

function ProfilePage({ user }: { user: AnyRecord }) {
  const fullName = user.user_metadata?.full_name?.trim() || "Not provided";
  const email = user.email || "Not provided";
  return <div className="space-y-6">
    <div><p className="text-sm text-muted">Your account information.</p><h2 className="mt-1 text-2xl font-bold">Profile</h2></div>
    <Card>
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-mint text-lg font-bold uppercase text-brand">{fullName.slice(0, 2)}</span>
        <div><h3 className="text-lg font-semibold">{fullName}</h3><p className="text-sm text-muted">{email}</p></div>
      </div>
      <dl className="mt-6 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
        <div><dt className="text-xs font-medium uppercase tracking-wide text-muted">Full name</dt><dd className="mt-1 text-sm font-medium">{fullName}</dd></div>
        <div><dt className="text-xs font-medium uppercase tracking-wide text-muted">Email address</dt><dd className="mt-1 text-sm font-medium">{email}</dd></div>
      </dl>
    </Card>
  </div>;
}

function Overview({ dashboard, firstName, onNavigate, loading }: { dashboard: DashboardData | null; firstName: string; onNavigate: (tab: Tab) => void; loading: boolean }) {
  const chartData = useMemo(() => dashboard?.chart.labels.map((name, index) => ({ name, score: dashboard.chart.values[index] })) || [], [dashboard]);
  const stats = [
    { label: "Resume strength", value: dashboard?.resume ? `${dashboard.resume.score}%` : "—", hint: dashboard?.resume ? "Latest analysis" : "Upload a resume", icon: FileText, color: "bg-[#eaf5ef] text-brand" },
    { label: "Average job match", value: `${dashboard?.average_match || 0}%`, hint: "Across your matches", icon: Target, color: "bg-[#eef2ff] text-indigo-600" },
    { label: "Interview practice", value: dashboard?.average_interview_score ? `${dashboard.average_interview_score}%` : `${dashboard?.interview_count || 0}`, hint: dashboard?.average_interview_score ? "Average answer score" : "Sessions completed", icon: MessageSquareText, color: "bg-[#fff4e8] text-orange-600" },
    { label: "Learning progress", value: `${dashboard?.learning.completed || 0}/${dashboard?.learning.total || 0}`, hint: "Tasks completed", icon: GraduationCap, color: "bg-[#f6edff] text-violet-600" }
  ];
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-muted">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-[28px]">Good to see you, {firstName} <span aria-hidden>✦</span></h2><p className="mt-2 text-sm text-muted">A few thoughtful steps can move your career forward.</p></div><Button onClick={() => onNavigate("Applications")}><Plus size={16} />Track an application</Button></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, hint, icon: Icon, color }) => <Card key={label} className="p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-muted">{label}</p><p className="mt-3 text-3xl font-bold tracking-tight">{value}</p></div><span className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon size={19} /></span></div><p className="mt-3 text-xs text-muted">{hint}</p></Card>)}</div>
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <Card><SectionTitle title="Career readiness" description="A snapshot of your progress across the essentials." action={<Pill tone="green"><TrendingUp size={12} className="mr-1" />{dashboard?.readiness || 0}% overall</Pill>} />
        <div className="grid items-center gap-5 md:grid-cols-[170px_1fr]"><div className="relative mx-auto grid h-40 w-40 place-items-center"><svg className="h-full w-full -rotate-90" viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" stroke="#edf1ee" strokeWidth="10" fill="none" /><circle cx="60" cy="60" r="48" stroke="#246b58" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${(dashboard?.readiness || 0) * 3.02} 302`} /></svg><div className="absolute text-center"><p className="text-3xl font-bold">{dashboard?.readiness || 0}%</p><p className="text-[11px] text-muted">readiness</p></div></div>
          <div className="h-[200px] min-w-0"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ left: -20, right: 4, top: 10 }}><defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#246b58" stopOpacity={0.2} /><stop offset="100%" stopColor="#246b58" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#eef1ef" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#829087" }} /><YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#829087" }} /><Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e7ece9", fontSize: 12 }} formatter={(value) => [`${value}%`, "Progress"]} /><Area type="monotone" dataKey="score" stroke="#246b58" strokeWidth={2.5} fill="url(#scoreFill)" /></AreaChart></ResponsiveContainer></div></div>
        {!dashboard?.resume && <p className="mt-4 rounded-xl bg-[#f7f9f7] px-4 py-3 text-xs text-muted">Get started: analyze a resume to unlock personalized insights and job matching.</p>}
      </Card>
      <Card><SectionTitle title="Quick actions" description="Pick up where you want to make progress." />
        <div className="space-y-2">{[
          { title: "Polish your resume", caption: "Get clear, actionable feedback", icon: FileText, tab: "Resume Analyzer" as Tab, tint: "bg-mint text-brand" },
          { title: "Check a job match", caption: "See where your skills align", icon: Target, tab: "Job Match" as Tab, tint: "bg-indigo-50 text-indigo-600" },
          { title: "Practice an interview", caption: "Build confidence, one answer at a time", icon: MessageSquareText, tab: "Interview Prep" as Tab, tint: "bg-orange-50 text-orange-600" },
          { title: "Plan your next skill", caption: "Get a roadmap that fits your goals", icon: BookOpen, tab: "Learning Roadmap" as Tab, tint: "bg-violet-50 text-violet-600" }
        ].map((item) => <button key={item.title} onClick={() => onNavigate(item.tab)} className="group flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-[#f7f9f7]"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.tint}`}><item.icon size={18} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-xs text-muted">{item.caption}</span></span><ArrowRight size={15} className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-brand" /></button>)}</div>
      </Card>
    </div>
    <div className="grid gap-5 xl:grid-cols-[1fr_1.5fr]">
      <Card><SectionTitle title="Upcoming interviews" description="A little prep goes a long way." action={<CalendarDays size={17} className="text-muted" />} />
        {dashboard?.upcoming_interviews.length ? <div className="space-y-3">{dashboard.upcoming_interviews.map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl bg-[#f7f9f7] p-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-brand"><BriefcaseBusiness size={17} /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.job_title}</p><p className="text-xs text-muted">{item.company}</p></div><Pill tone="blue">{new Date(`${item.interview_date}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</Pill></div>)}</div> : <Empty title="Nothing on the calendar yet" body="When an interview is scheduled, you’ll find it here." icon={CalendarDays} />}
      </Card>
      <Card><SectionTitle title="Recent applications" description={`${dashboard?.applications || 0} opportunities in your tracker`} action={<button onClick={() => onNavigate("Applications")} className="text-sm font-semibold text-brand">View all <ArrowRight size={13} className="inline" /></button>} />
        {dashboard?.recent_applications.length ? <div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="pb-3 font-medium">Role</th><th className="pb-3 font-medium">Company</th><th className="pb-3 font-medium">Status</th></tr></thead><tbody>{dashboard.recent_applications.map((item) => <tr key={item.id} className="border-b border-line/70 last:border-0"><td className="py-3 font-semibold">{item.job_title}</td><td className="py-3 text-muted">{item.company}</td><td className="py-3"><StatusBadge status={item.status} /></td></tr>)}</tbody></table></div> : <Empty title="Your next opportunity starts here" body="Add your first application and keep every follow-up in view." icon={BriefcaseBusiness} />}
      </Card>
    </div>
  </div>;
}

function ResumePage({ resumes, resumeFile, setResumeFile, onSubmit, busy }: { resumes: AnyRecord[]; resumeFile: File | null; setResumeFile: (file: File | null) => void; onSubmit: (event: FormEvent) => void; busy: boolean }) {
  const current = resumes[0];
  const analysis = current?.analysis;
  const lists = analysis ? [
    { title: "Strengths", icon: CheckCircle2, tone: "text-brand", values: analysis.strengths },
    { title: "Areas to strengthen", icon: ArrowUpRight, tone: "text-orange-600", values: analysis.weaknesses },
    { title: "Missing information", icon: CircleHelp, tone: "text-indigo-600", values: analysis.missing_information },
    { title: "Actionable suggestions", icon: Sparkles, tone: "text-violet-600", values: analysis.suggestions }
  ] : [];
  return <div className="space-y-6">
    <div><p className="text-sm text-muted">Make your experience easy to see and remember.</p><h2 className="mt-1 text-2xl font-bold">Resume Analyzer</h2></div>
    <Card><div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center"><div><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-mint text-brand"><FileText size={20} /></span><div><h3 className="font-bold">Get a fresh perspective</h3><p className="text-sm text-muted">PDF only · Up to 8 MB · Securely stored</p></div></div><p className="mt-4 text-sm leading-6 text-muted">Your resume is reviewed for its skills, experience, projects, clarity and completeness. You’ll get practical feedback you can act on.</p>
      <div className="mt-4 flex flex-wrap gap-2"><Pill>Skills</Pill><Pill>Experience</Pill><Pill>Education</Pill><Pill>Projects</Pill></div></div>
      <form onSubmit={onSubmit}><label className="flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#cbded2] bg-[#f8fbf8] px-4 text-center transition hover:border-brand"><input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(event) => setResumeFile(event.target.files?.[0] || null)} /><UploadCloud size={26} className="text-brand" /><span className="mt-2 text-sm font-semibold">{resumeFile ? resumeFile.name : "Choose a PDF or drop it here"}</span><span className="mt-1 text-xs text-muted">{resumeFile ? `${(resumeFile.size / 1024 / 1024).toFixed(2)} MB` : "Your file stays private to your account"}</span></label><div className="mt-3 flex justify-end"><Button type="submit" disabled={busy || !resumeFile}>{busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? "Analyzing..." : "Analyze my resume"}<Sparkles size={15} /></Button></div></form></div></Card>
    {analysis ? <>
      <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]"><Card><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-muted">Resume quality score</p><p className="mt-2 text-5xl font-bold">{analysis.score}<span className="text-2xl text-muted">/100</span></p></div><Pill tone={scoreTone(analysis.score)}>{analysis.score >= 75 ? "Strong foundation" : analysis.score >= 50 ? "Room to grow" : "Let's improve it"}</Pill></div><div className="mt-5 h-2 rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${analysis.score}%` }} /></div><p className="mt-4 text-sm leading-6 text-muted">{analysis.summary}</p><p className="mt-4 text-xs text-muted">Latest file · {current.file_name} · {new Date(current.created_at).toLocaleDateString()}</p></Card>
        <Card><SectionTitle title="Your skills" description="Skills recognized in your resume" />{analysis.skills?.length ? <div className="flex flex-wrap gap-2">{analysis.skills.map((skill: string) => <span key={skill} className="rounded-full border border-line bg-[#fbfcfb] px-3 py-1.5 text-sm">{skill}</span>)}</div> : <p className="text-sm text-muted">No skills detected in this resume.</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2">{[
          { title: "Education", rows: analysis.education, label: (row: AnyRecord) => `${row.degree || "Education"}${row.institution ? ` · ${row.institution}` : ""}${row.year ? ` · ${row.year}` : ""}` },
          { title: "Experience", rows: analysis.experience, label: (row: AnyRecord) => `${row.role || "Role"}${row.company ? ` · ${row.company}` : ""}` }
        ].map((group) => <div key={group.title}><h4 className="mb-2 text-sm font-semibold">{group.title}</h4>{group.rows?.length ? group.rows.map((row: AnyRecord, index: number) => <p key={index} className="mb-2 text-xs leading-5 text-muted">{group.label(row)}</p>) : <p className="text-xs text-muted">No details identified.</p>}</div>)}</div></Card></div>
      <div className="grid gap-5 sm:grid-cols-2">{lists.map(({ title, icon: Icon, tone, values }) => <Card key={title}><h3 className={`mb-3 flex items-center gap-2 font-semibold ${tone}`}><Icon size={17} />{title}</h3>{values?.length ? <ul className="space-y-2">{values.map((text: string, index: number) => <li key={index} className="flex gap-2 text-sm leading-6 text-muted"><span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${tone.replace("text-", "bg-")}`} />{text}</li>)}</ul> : <p className="text-sm text-muted">No items identified.</p>}</Card>)}</div>
      {analysis.projects?.length > 0 && <Card><SectionTitle title="Projects" description="Projects and technologies found" /><div className="grid gap-3 md:grid-cols-2">{analysis.projects.map((project: AnyRecord, index: number) => <div key={index} className="rounded-xl border border-line p-4"><h4 className="font-semibold">{project.name}</h4><p className="mt-1 text-sm leading-5 text-muted">{project.summary}</p>{project.technologies?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{project.technologies.map((tech: string) => <Pill key={tech} tone="gray">{tech}</Pill>)}</div>}</div>)}</div></Card>}
    </> : <Empty title="Your resume story starts here" body="Upload a text-based PDF to get a thoughtful, personalized analysis." icon={FileText} />}
  </div>;
}

function MatchPage({ form, setForm, onSubmit, busy, report, history, resumes }: { form: JobMatchForm; setForm: React.Dispatch<React.SetStateAction<JobMatchForm>>; onSubmit: (event: FormEvent) => void; busy: boolean; report: AnyRecord | null; history: AnyRecord[]; resumes: AnyRecord[] }) {
  const result = report?.report;
  const categories = result ? [
    { title: "Skills you bring", values: result.matching_skills, tone: "green" as const },
    { title: "Skills to build", values: result.missing_skills, tone: "amber" as const },
    { title: "Your advantages", values: result.strengths, tone: "blue" as const },
    { title: "Recommended next steps", values: result.recommendations, tone: "gray" as const }
  ] : [];
  return <div className="space-y-6">
    <div><p className="text-sm text-muted">Turn a job description into a clear, useful plan.</p><h2 className="mt-1 text-2xl font-bold">Job Match Analyzer</h2></div>
    {!resumes.some((item) => item.is_active) && <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">Analyze your resume first to unlock job matching.</div>}
    <Card><form onSubmit={onSubmit} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Target job title" placeholder="e.g. Product Designer" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} /><Field label="Company" placeholder="Company name" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} required /></div><TextArea label="Job description" placeholder="Paste the role overview, responsibilities and required qualifications..." rows={7} required value={form.job_description} onChange={(e) => setForm({ ...form, job_description: e.target.value })} /><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">A transparent comparison of role requirements and your resume.</p><Button type="submit" disabled={busy || !resumes.some((item) => item.is_active)}>{busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? "Comparing..." : "Analyze job match"}<Sparkles size={15} /></Button></div></form></Card>
    {result && <><div className="grid gap-5 lg:grid-cols-[.7fr_1.3fr]">    <Card><p className="text-sm text-muted">Your estimated role match</p><div className="mt-3 flex items-end gap-3"><span className="text-6xl font-bold">{report.match_percentage}<span className="text-2xl text-muted">%</span></span><Pill tone={scoreTone(report.match_percentage)}>{report.match_percentage >= 75 ? "Strong alignment" : report.match_percentage >= 50 ? "Good starting point" : "Opportunity to grow"}</Pill></div><div className="mt-5 h-2.5 rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand" style={{ width: `${report.match_percentage}%` }} /></div><p className="mt-4 text-sm leading-6 text-muted">{result.explanation}</p><p className="mt-3 text-xs text-muted">Skill coverage: {result.skill_coverage?.matched_requirements || 0} of {result.skill_coverage?.total_identified_requirements || 0} identified role skills. This AI-assisted estimate is not a hiring prediction.</p></Card>
      <Card><SectionTitle title="Skill gap map" description="A clear view of where your experience aligns." /><div className="grid gap-3 sm:grid-cols-2">{categories.slice(0, 2).map((group) => <div key={group.title} className="rounded-xl bg-[#f8faf8] p-4"><h4 className="text-sm font-semibold">{group.title}</h4><div className="mt-3 flex flex-wrap gap-2">{group.values?.length ? group.values.map((skill: string, index: number) => <Pill key={`${skill}-${index}`} tone={group.tone}>{skill}</Pill>) : <span className="text-xs text-muted">No skills identified</span>}</div></div>)}</div><div className="mt-4 rounded-xl bg-mint/60 p-4"><p className="flex items-center gap-2 text-sm font-semibold text-brand"><Sparkles size={15} />Skill gaps to focus on</p><div className="mt-2 flex flex-wrap gap-2">{result.skill_gaps?.length ? result.skill_gaps.map((skill: string) => <Pill key={skill} tone="amber">{skill}</Pill>) : <p className="text-sm text-muted">Your resume covers the key requirements identified.</p>}</div></div></Card></div>
      <div className="grid gap-5 md:grid-cols-2">{categories.slice(2).map((group) => <Card key={group.title}><SectionTitle title={group.title} />{group.values?.length ? <ul className="space-y-2">{group.values.map((text: string, index: number) => <li key={index} className="flex gap-2 text-sm leading-6 text-muted"><Check size={15} className="mt-1 shrink-0 text-brand" />{text}</li>)}</ul> : <p className="text-sm text-muted">Nothing to show yet.</p>}</Card>)}</div></>}
    <Card><SectionTitle title="Previous matches" description="Your recent comparisons" />{history.length ? <div className="divide-y divide-line">{history.slice(0, 5).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="font-semibold">{item.job_title}{item.company ? <span className="font-normal text-muted"> · {item.company}</span> : ""}</p><p className="mt-1 text-xs text-muted">{new Date(item.created_at).toLocaleDateString()}</p></div><Pill tone={scoreTone(item.match_percentage)}>{item.match_percentage}% match</Pill></div>)}</div> : <p className="text-sm text-muted">Completed job matches will appear here.</p>}</Card>
  </div>;
}

function InterviewPage({ form, setForm, onSubmit, busy, session, answer, setAnswer, answerIndex, setAnswerIndex, evaluation, setEvaluation, submitAnswer, history }: {
  form: InterviewForm; setForm: React.Dispatch<React.SetStateAction<InterviewForm>>; onSubmit: (event: FormEvent) => void; busy: boolean; session: AnyRecord | null; answer: string; setAnswer: (value: string) => void; answerIndex: number; setAnswerIndex: (index: number) => void; evaluation: AnyRecord | null; setEvaluation: (value: AnyRecord | null) => void; submitAnswer: (event: FormEvent) => void; history: AnyRecord[];
}) {
  const questions = session?.questions || [];
  const question = questions[answerIndex];
  return <div className="space-y-6">
    <div><p className="text-sm text-muted">Practice at your own pace. Every answer is a chance to learn.</p><h2 className="mt-1 text-2xl font-bold">Interview Prep</h2></div>
    <Card><SectionTitle title="Build a personalized practice set" description="Questions tailored to your resume and the role." /><form onSubmit={onSubmit} className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><Field label="Target role" placeholder="e.g. Frontend Engineer" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} /><label className="block space-y-1.5 text-sm font-medium">Practice focus<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"><option>Technical</option><option>HR</option><option>Behavioral</option><option>Project-based</option></select></label></div><TextArea label="Job description (optional)" placeholder="Add a role description for more specific questions..." rows={3} value={form.job_description} onChange={(e) => setForm({ ...form, job_description: e.target.value })} /><Button type="submit" disabled={busy}>{busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? "Creating your set..." : "Generate interview questions"}<Sparkles size={15} /></Button></form></Card>
    {session && question && <Card>    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><Pill>{session.category} practice</Pill><p className="mt-2 text-sm text-muted">Question {answerIndex + 1} of {questions.length}</p></div><div className="flex gap-2"><Button variant="plain" disabled={answerIndex === 0} onClick={() => { setAnswerIndex(answerIndex - 1); setEvaluation(null); }}>Previous</Button><Button variant="plain" disabled={answerIndex >= questions.length - 1} onClick={() => { setAnswerIndex(answerIndex + 1); setEvaluation(null); }}>Next question <ArrowRight size={14} /></Button></div></div>
      <h3 className="text-xl font-bold leading-8">{question.question}</h3>{question.why && <p className="mt-2 text-sm text-muted">What this explores: {question.why}</p>}
      <form onSubmit={submitAnswer} className="mt-5 space-y-3"><TextArea label="Your answer" placeholder="Structure your answer, then share it when you're ready..." rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} required /><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">Your answer is private and used only to generate feedback.</p><Button type="submit" disabled={busy || answer.trim().length < 5}>{busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? "Reviewing..." : "Get feedback"}<Sparkles size={15} /></Button></div></form>
      {evaluation && <div className="mt-5 rounded-2xl border border-[#dcefe4] bg-[#f7fbf8] p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">Your answer feedback</h4><Pill tone={scoreTone(evaluation.score)}>{evaluation.score}/100</Pill></div><div className="mt-4 grid gap-4 sm:grid-cols-2">{[{ title: "What worked", values: evaluation.strengths }, { title: "What to refine", values: evaluation.weaknesses }, { title: "Try next time", values: evaluation.suggestions }].map((group) => <div key={group.title}><p className="mb-2 text-sm font-semibold">{group.title}</p><ul className="space-y-1.5">{group.values?.map((item: string, index: number) => <li key={index} className="flex gap-2 text-sm leading-5 text-muted"><Check size={14} className="mt-0.5 shrink-0 text-brand" />{item}</li>)}</ul></div>)}</div>{evaluation.example_improvement && <div className="mt-4 border-t border-[#dcefe4] pt-4"><p className="text-sm font-semibold">A direction to consider</p><p className="mt-1 text-sm leading-6 text-muted">{evaluation.example_improvement}</p></div>}</div>}
    </Card>}
    <Card><SectionTitle title="Practice history" description="Your generated interview sets" />{history.length ? <div className="divide-y divide-line">{history.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="font-semibold">{item.job_title || "Interview practice"}</p><p className="mt-1 text-xs text-muted">{item.category} · {new Date(item.created_at).toLocaleDateString()}</p></div><Pill tone={item.score ? scoreTone(item.score) : "gray"}>{item.score ? `${item.score}% score` : "In progress"}</Pill></div>)}</div> : <p className="text-sm text-muted">Your practice sessions will show up here.</p>}</Card>
  </div>;
}

function RoadmapPage({ form, setForm, onSubmit, busy, roadmaps, toggleTask }: { form: RoadmapForm; setForm: React.Dispatch<React.SetStateAction<RoadmapForm>>; onSubmit: (event: FormEvent) => void; busy: boolean; roadmaps: AnyRecord[]; toggleTask: (task: AnyRecord) => void }) {
  const current = roadmaps[0];
  const tasks = current?.learning_tasks || [];
  const completed = tasks.filter((task: AnyRecord) => task.completed).length;
  return <div className="space-y-6">
    <div><p className="text-sm text-muted">A practical plan turns “someday” into a next step.</p><h2 className="mt-1 text-2xl font-bold">Learning Roadmap</h2></div>
    <Card><form onSubmit={onSubmit} className="grid gap-4 lg:grid-cols-[.9fr_1.1fr_auto] lg:items-end"><Field label="Target role" placeholder="e.g. Data Analyst" value={form.target_role} onChange={(e) => setForm({ ...form, target_role: e.target.value })} required /><Field label="Skills to focus on" placeholder="SQL, storytelling, dashboards" value={form.missing_skills} onChange={(e) => setForm({ ...form, missing_skills: e.target.value })} /><Button type="submit" disabled={busy} className="h-[46px]">{busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? "Planning..." : "Create roadmap"}<Sparkles size={15} /></Button></form><p className="mt-3 text-xs text-muted">List skills separated by commas. The AI creates weekly goals, practical tasks and suggested resources.</p></Card>
    {current ? <><Card><div className="flex flex-wrap items-start justify-between gap-4"><div><Pill tone="green">4-week learning plan</Pill><h3 className="mt-3 text-xl font-bold">{current.target_role}</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{current.summary}</p></div><div className="rounded-xl bg-[#f6f8f6] px-4 py-3 text-center"><p className="text-2xl font-bold">{completed}<span className="text-base text-muted">/{tasks.length}</span></p><p className="text-xs text-muted">tasks complete</p></div></div><div className="mt-5 h-2 rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${tasks.length ? completed / tasks.length * 100 : 0}%` }} /></div></Card>
      <div className="grid gap-4 lg:grid-cols-2">{[1, 2, 3, 4].map((week) => { const weekTasks = tasks.filter((task: AnyRecord) => task.week === week); return <Card key={week}><div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-brand">Week {week}</p><h3 className="mt-1 font-bold">{current.weeks?.find((item: AnyRecord) => Number(item.week) === week)?.goal || "Build your skills"}</h3></div><Pill tone="gray">{weekTasks.filter((task: AnyRecord) => task.completed).length}/{weekTasks.length} done</Pill></div><div className="space-y-2">{weekTasks.map((task: AnyRecord) => <button key={task.id} onClick={() => toggleTask(task)} className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${task.completed ? "border-[#dcefe4] bg-[#f8fbf8]" : "border-line hover:border-[#cbded2]"}`}><span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${task.completed ? "border-brand bg-brand text-white" : "border-gray-300 bg-white"}`}>{task.completed && <Check size={13} />}</span><span className="min-w-0 flex-1"><span className={`block text-sm font-semibold ${task.completed ? "text-muted line-through" : ""}`}>{task.title}</span>{task.topic && <span className="mt-1 block text-xs text-muted">{task.topic}</span>}{task.resource && <span className="mt-2 block break-words text-xs font-medium text-brand">{task.resource}</span>}</span><span className="shrink-0 text-xs text-muted">{task.estimated_hours}h</span></button>)}</div></Card>; })}</div>
    </> : <Empty title="Your next skill, made actionable" body="Choose a role and the skills you want to develop. Your personalized plan will be saved here." icon={BookOpen} />}
    {roadmaps.length > 1 && <Card><SectionTitle title="Earlier roadmaps" description="Your other learning plans are saved here." />{roadmaps.slice(1).map((roadmap) => <div key={roadmap.id} className="border-t border-line py-3 first:border-0"><p className="font-semibold">{roadmap.target_role}</p><p className="mt-1 text-xs text-muted">{roadmap.summary}</p></div>)}</Card>}
  </div>;
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === "Selected" ? "green" : status === "Rejected" ? "red" : status === "Interview Scheduled" ? "blue" : status === "Under Review" ? "amber" : "gray";
  return <Pill tone={tone}>{status}</Pill>;
}
function ApplicationsPage({ applications, form, setForm, onSubmit, busy, editing, cancelEdit, edit, remove }: { applications: AnyRecord[]; form: ApplicationForm; setForm: React.Dispatch<React.SetStateAction<ApplicationForm>>; onSubmit: (event: FormEvent) => void; busy: boolean; editing: string | null; cancelEdit: () => void; edit: (item: AnyRecord) => void; remove: (id: string) => void }) {
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-muted">Stay organized, and make room for what’s next.</p><h2 className="mt-1 text-2xl font-bold">Application Tracker</h2></div><Pill>{applications.length} {applications.length === 1 ? "opportunity" : "opportunities"}</Pill></div>
    <Card><div id="application-form"><SectionTitle title={editing ? "Update application" : "Add an opportunity"} description={editing ? "Keep your details up to date." : "One place for every role you're pursuing."} action={editing && <Button variant="plain" onClick={cancelEdit}><X size={14} />Cancel edit</Button>} />
      <form onSubmit={onSubmit} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Company" placeholder="Company name" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} required /><Field label="Job title" placeholder="Role title" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} required /><label className="block space-y-1.5 text-sm font-medium">Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-brand focus:ring-4 focus:ring-brand/10">{statuses.map((status) => <option key={status}>{status}</option>)}</select></label><Field label="Applied date" type="date" value={form.applied_date} onChange={(e) => setForm({ ...form, applied_date: e.target.value })} /><Field label="Interview date (optional)" type="date" value={form.interview_date} onChange={(e) => setForm({ ...form, interview_date: e.target.value })} /><Field label="Application link (optional)" type="url" placeholder="https://" value={form.application_url} onChange={(e) => setForm({ ...form, application_url: e.target.value })} /></div><TextArea label="Job description (optional)" placeholder="Keep a note of the role or its key requirements..." rows={3} value={form.job_description} onChange={(e) => setForm({ ...form, job_description: e.target.value })} /><TextArea label="Notes (optional)" placeholder="Follow-up reminders, people you spoke with, or anything useful..." rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /><div className="flex justify-end"><Button type="submit" disabled={busy}>{busy && <LoaderCircle size={15} className="animate-spin" />}{editing ? "Save changes" : "Add application"}{!editing && <Plus size={15} />}</Button></div></form></div></Card>
    <Card><SectionTitle title="Your opportunities" description="Update statuses as your search moves forward." />
      {applications.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="pb-3 font-medium">Role & company</th><th className="pb-3 font-medium">Applied</th><th className="pb-3 font-medium">Interview</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">Actions</th></tr></thead><tbody>{applications.map((item) => <tr key={item.id} className="border-b border-line/70 last:border-0"><td className="py-4"><p className="font-semibold">{item.job_title}</p><p className="mt-1 text-xs text-muted">{item.company}{item.application_url && <> · <a href={item.application_url} target="_blank" rel="noreferrer" className="text-brand hover:underline">View role</a></>}</p></td><td className="py-4 text-muted">{item.applied_date ? new Date(`${item.applied_date}T00:00:00`).toLocaleDateString() : "—"}</td><td className="py-4 text-muted">{item.interview_date ? new Date(`${item.interview_date}T00:00:00`).toLocaleDateString() : "—"}</td><td className="py-4"><StatusBadge status={item.status} /></td><td className="py-4 text-right"><div className="flex justify-end gap-2"><Button variant="plain" className="!px-3 !py-2" onClick={() => edit(item)}>Edit</Button><Button variant="danger" className="!px-3 !py-2" onClick={() => remove(item.id)}>Delete</Button></div></td></tr>)}</tbody></table></div> : <Empty title="A fresh start for your job search" body="Add a role above to keep its status, dates and notes close at hand." icon={BriefcaseBusiness} />}
    </Card>
  </div>;
}
