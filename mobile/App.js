import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as DocumentPicker from "expo-document-picker";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { api } from "./src/api";
import { supabase } from "./src/supabase";

const Tab = createBottomTabNavigator();
const GREEN = "#246b58";
const INK = "#172331";
const MUTED = "#728092";
const LINE = "#e7ece9";
const STATUSES = ["Applied", "Under Review", "Interview Scheduled", "Selected", "Rejected"];

function Screen({ children, refreshing, onRefresh }) {
  return <SafeAreaView style={styles.safe} edges={["top"]}><ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={GREEN} /> : undefined}>{children}</ScrollView></SafeAreaView>;
}
function Heading({ title, subtitle }) { return <View style={styles.heading}><Text style={styles.eyebrow}>CAREERPILOT WORKSPACE</Text><Text style={styles.title}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>; }
function Card({ children, style }) { return <View style={[styles.card, style]}>{children}</View>; }
function Label({ children }) { return <Text style={styles.label}>{children}</Text>; }
function Input({ label, value, onChangeText, placeholder, multiline, keyboardType, secureTextEntry, ...props }) {
  return <View style={styles.field}><Label>{label}</Label><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#9aa59f" multiline={multiline} keyboardType={keyboardType} secureTextEntry={secureTextEntry} style={[styles.input, multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, disabled, secondary, danger }) {
  return <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.button, secondary && styles.secondaryButton, danger && styles.dangerButton, (pressed || disabled) && { opacity: 0.65 }]}><Text style={[styles.buttonText, secondary && styles.secondaryText, danger && { color: "#b42318" }]}>{title}</Text></Pressable>;
}
function Notice({ error, message }) { return error || message ? <View style={[styles.notice, error ? styles.errorNotice : styles.successNotice]}><Text style={{ color: error ? "#a32620" : GREEN, lineHeight: 20 }}>{error || message}</Text></View> : null; }
function Pill({ children, color = GREEN }) { return <Text style={[styles.pill, { color, backgroundColor: color === GREEN ? "#eaf5ef" : "#f2f4f3" }]}>{children}</Text>; }
function useError() {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return { error, message, setError, setMessage, clear: () => { setError(""); setMessage(""); } };
}

function Auth() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const { error, message, setError, setMessage } = useError();
  async function submit() {
    setError(""); setMessage("");
    if (!email.trim() || (mode !== "reset" && password.length < 8)) { setError("Enter a valid email and a password of at least 8 characters."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: resultError } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim() } } });
        if (resultError) throw resultError;
        if (!data.session) setMessage("Check your inbox to confirm your email, then sign in.");
      } else if (mode === "reset") {
        const { error: resultError } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (resultError) throw resultError;
        setMessage("If an account exists for this email, a reset link is on its way.");
      } else {
        const { error: resultError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (resultError) throw resultError;
      }
    } catch (err) { setError(err.message || "Unable to complete sign in."); }
    finally { setBusy(false); }
  }
  return <SafeAreaView style={styles.authSafe}><KeyboardAvoidingView style={styles.authContent} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <Text style={styles.brand}>✦ careerpilot</Text><Text style={styles.title}>{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back"}</Text><Text style={styles.subtitle}>Your career deserves a thoughtful next step.</Text>
    <Notice error={error} message={message} />
    {mode === "signup" && <Input label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" />}
    <Input label="Email address" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
    {mode !== "reset" && <Input label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />}
    <Action title={busy ? "Please wait..." : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"} onPress={submit} disabled={busy} />
    <Pressable onPress={() => setMode(mode === "login" ? "signup" : "login")}><Text style={styles.linkText}>{mode === "signup" ? "Already have an account? Sign in" : "New to CareerPilot? Create an account"}</Text></Pressable>
    {mode === "login" && <Pressable onPress={() => setMode("reset")}><Text style={styles.linkText}>Forgot your password?</Text></Pressable>}
  </KeyboardAvoidingView></SafeAreaView>;
}

function Dashboard({ navigation }) {
  const [data, setData] = useState(null);
  const [applications, setApplications] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const { error, setError } = useError();
  async function load() {
    try { const [stats, apps] = await Promise.all([api("/dashboard"), api("/applications")]); setData(stats); setApplications(apps); setError(""); }
    catch (err) { setError(err.message); }
  }
  useEffect(() => { load(); }, []);
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }
  return <Screen refreshing={refreshing} onRefresh={refresh}><Heading title="Your career workspace" subtitle="A few thoughtful steps can move your career forward." /><Notice error={error} />
    <Card style={styles.hero}><Text style={styles.heroKicker}>CAREER READINESS</Text><Text style={styles.heroScore}>{data?.readiness ?? 0}%</Text><Text style={styles.heroBody}>You're building momentum, one step at a time.</Text><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${data?.readiness ?? 0}%` }]} /></View></Card>
    <View style={styles.statsGrid}>{[
      ["Resume score", data?.resume ? `${data.resume.score}%` : "—"],
      ["Average match", `${data?.average_match ?? 0}%`],
      ["Applications", `${data?.applications ?? 0}`],
      ["Learning tasks", `${data?.learning?.completed ?? 0}/${data?.learning?.total ?? 0}`]
    ].map(([label, value]) => <Card key={label} style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></Card>)}</View>
    <Card><Text style={styles.cardTitle}>Upcoming interviews</Text>{data?.upcoming_interviews?.length ? data.upcoming_interviews.map((item) => <View key={item.id} style={styles.listRow}><View style={styles.flexOne}><Text style={styles.rowTitle}>{item.job_title}</Text><Text style={styles.caption}>{item.company}</Text></View><Pill>{new Date(`${item.interview_date}T00:00:00`).toLocaleDateString()}</Pill></View>) : <Text style={styles.bodyText}>Scheduled interviews will appear here. Keep your application tracker up to date.</Text>}</Card>
    <Card><Text style={styles.cardTitle}>Recent opportunities</Text>{applications.slice(0, 4).map((item) => <View key={item.id} style={styles.listRow}><View style={styles.flexOne}><Text style={styles.rowTitle}>{item.job_title}</Text><Text style={styles.caption}>{item.company}</Text></View><Pill>{item.status}</Pill></View>)}{!applications.length && <Text style={styles.bodyText}>Your first application is just one step away.</Text>}</Card>
    <Card><Text style={styles.cardTitle}>Make a little progress</Text><Text style={styles.bodyText}>Choose a tool below to get started. Your work syncs securely across devices.</Text><Action title="Sign out" secondary onPress={async () => { const { error: signOutError } = await supabase.auth.signOut(); if (signOutError) setError(signOutError.message); }} /></Card>
  </Screen>;
}

function ResumeScreen() {
  const [resume, setResume] = useState(null);
  const [busy, setBusy] = useState(false);
  const { error, message, setError, setMessage } = useError();
  async function load() {
    try { const rows = await api("/resumes"); setResume(rows.find((row) => row.is_active) || null); }
    catch (err) { setError(err.message); }
  }
  useEffect(() => { load(); }, []);
  async function choose() {
    setError(""); setMessage("");
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
      if (result.canceled) return;
      const file = result.assets[0];
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a PDF file no larger than 8 MB.");
      setBusy(true);
      const body = new FormData();
      body.append("resume", { uri: file.uri, name: file.name, type: "application/pdf" });
      await api("/resumes/analyze", { method: "POST", body });
      setMessage("Resume analyzed and stored securely.");
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const analysis = resume?.analysis;
  return <Screen><Heading title="Resume Analyzer" subtitle="Clear, actionable feedback for your next opportunity." /><Notice error={error} message={message} />
    <Card><Text style={styles.cardTitle}>Upload a resume PDF</Text><Text style={styles.bodyText}>Text-based PDF only · Up to 8 MB. The file is private to your account.</Text><Action title={busy ? "Analyzing your resume..." : "Choose PDF and analyze"} onPress={choose} disabled={busy} /></Card>
    {analysis ? <><Card><Text style={styles.caption}>RESUME QUALITY SCORE</Text><Text style={styles.bigScore}>{analysis.score}<Text style={styles.caption}> /100</Text></Text><Text style={styles.bodyText}>{analysis.summary}</Text><Text style={styles.caption}>Latest file · {resume.file_name}</Text></Card>
      <Card><Text style={styles.cardTitle}>Skills recognized</Text><View style={styles.chips}>{(analysis.skills || []).map((skill) => <Pill key={skill}>{skill}</Pill>)}</View></Card>
      {["strengths", "weaknesses", "missing_information", "suggestions"].map((key) => <Card key={key}><Text style={styles.cardTitle}>{({ strengths: "Strengths", weaknesses: "Areas to strengthen", missing_information: "Missing information", suggestions: "Suggestions" })[key]}</Text>{(analysis[key] || []).map((line, index) => <Text key={index} style={styles.bullet}>•  {line}</Text>)}</Card>)}
    </> : <Card><Text style={styles.bodyText}>Your analysis will include recognized skills, experience, strengths and next steps.</Text></Card>}
  </Screen>;
}

function MatchScreen() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const { error, setError } = useError();
  async function compare() {
    setError(""); setResult(null);
    if (description.trim().length < 5) { setError("Paste a job description to compare."); return; }
    setBusy(true);
    try { setResult(await api("/matches", { method: "POST", body: JSON.stringify({ job_title: jobTitle, company, job_description: description }) })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <Screen><Heading title="Job Match" subtitle="Understand how your experience maps to the role." /><Notice error={error} />
    <Card><Input label="Target job title" value={jobTitle} onChangeText={setJobTitle} placeholder="e.g. Product Designer" /><Input label="Company" value={company} onChangeText={setCompany} placeholder="Optional" /><Input label="Job description" value={description} onChangeText={setDescription} placeholder="Paste the role details..." multiline /><Action title={busy ? "Comparing..." : "Analyze job match"} onPress={compare} disabled={busy} /></Card>
    {result && <><Card><Text style={styles.caption}>ESTIMATED MATCH</Text><Text style={styles.bigScore}>{result.match_percentage}%</Text><Text style={styles.bodyText}>{result.report.explanation}</Text><Text style={styles.caption}>Skill coverage: {result.report.skill_coverage?.matched_requirements || 0} of {result.report.skill_coverage?.total_identified_requirements || 0} identified role skills. AI-assisted, not a hiring prediction.</Text></Card>
      {[["Skills you bring", result.report.matching_skills], ["Skills to build", result.report.missing_skills], ["Recommended next steps", result.report.recommendations]].map(([heading, rows]) => <Card key={heading}><Text style={styles.cardTitle}>{heading}</Text>{(rows || []).map((row, i) => <Text key={i} style={styles.bullet}>•  {row}</Text>)}</Card>)}
    </>}
  </Screen>;
}

function InterviewScreen() {
  const [role, setRole] = useState("");
  const [category, setCategory] = useState("Technical");
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState(null);
  const [busy, setBusy] = useState(false);
  const { error, setError } = useError();
  async function generate() {
    setError(""); setBusy(true);
    try { const created = await api("/interviews", { method: "POST", body: JSON.stringify({ job_title: role, category }) }); setSession(created); setIndex(0); setEvaluation(null); setAnswer(""); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!answer.trim()) { setError("Write an answer before requesting feedback."); return; }
    setError(""); setBusy(true);
    try { const result = await api(`/interviews/${session.id}/answer`, { method: "POST", body: JSON.stringify({ question_index: index, answer }) }); setEvaluation(result.evaluation); setAnswer(""); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const question = session?.questions?.[index];
  return <Screen><Heading title="Interview Prep" subtitle="Practice at your own pace. Learn from every answer." /><Notice error={error} />
    <Card><Input label="Target role" value={role} onChangeText={setRole} placeholder="e.g. Frontend Engineer" /><Label>Practice focus</Label><View style={styles.chips}>{["Technical", "HR", "Behavioral", "Project-based"].map((item) => <Pressable key={item} onPress={() => setCategory(item)}><Pill color={item === category ? GREEN : MUTED}>{item}</Pill></Pressable>)}</View><Action title={busy ? "Preparing questions..." : "Generate personalized questions"} onPress={generate} disabled={busy} /></Card>
    {question && <Card><Text style={styles.caption}>{category.toUpperCase()} · QUESTION {index + 1} OF {session.questions.length}</Text><Text style={styles.question}>{question.question}</Text><Input label="Your answer" value={answer} onChangeText={setAnswer} placeholder="Share your answer..." multiline /><Action title={busy ? "Reviewing..." : "Get AI feedback"} onPress={submit} disabled={busy} />{evaluation && <View style={styles.feedback}><Text style={styles.cardTitle}>Your score · {evaluation.score}/100</Text>{[...evaluation.strengths || [], ...evaluation.weaknesses || [], ...evaluation.suggestions || []].map((line, i) => <Text key={i} style={styles.bullet}>•  {line}</Text>)}</View>}<View style={styles.inlineActions}><Action title="Previous" secondary disabled={index === 0} onPress={() => { setIndex(index - 1); setEvaluation(null); }} /><Action title="Next question" secondary disabled={index >= session.questions.length - 1} onPress={() => { setIndex(index + 1); setEvaluation(null); }} /></View></Card>}
  </Screen>;
}

function RoadmapScreen() {
  const [role, setRole] = useState("");
  const [skills, setSkills] = useState("");
  const [roadmaps, setRoadmaps] = useState([]);
  const [busy, setBusy] = useState(false);
  const { error, message, setError, setMessage } = useError();
  async function load() { try { setRoadmaps(await api("/roadmaps")); } catch (err) { setError(err.message); } }
  useEffect(() => { load(); }, []);
  const current = roadmaps[0];
  async function create() {
    if (!role.trim()) { setError("Enter your target role first."); return; }
    setError(""); setMessage(""); setBusy(true);
    try { const created = await api("/roadmaps", { method: "POST", body: JSON.stringify({ target_role: role, missing_skills: skills.split(",").map((item) => item.trim()).filter(Boolean) }) }); setRoadmaps([created, ...roadmaps]); setMessage("Your personalized roadmap is ready."); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function toggle(task) {
    try {
      const updated = await api(`/learning-tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ completed: !task.completed }) });
      setRoadmaps((old) => old.map((roadmap) => ({ ...roadmap, learning_tasks: roadmap.learning_tasks?.map((row) => row.id === task.id ? updated : row) })));
    } catch (err) { setError(err.message); }
  }
  return <Screen><Heading title="Learning Roadmap" subtitle="A practical plan turns goals into your next step." /><Notice error={error} message={message} /><Card><Input label="Target role" value={role} onChangeText={setRole} placeholder="e.g. Data Analyst" /><Input label="Skills to focus on" value={skills} onChangeText={setSkills} placeholder="SQL, data visualization" /><Action title={busy ? "Creating your plan..." : "Generate 4-week roadmap"} onPress={create} disabled={busy} /></Card>
    {current ? <><Card><Text style={styles.cardTitle}>{current.target_role}</Text><Text style={styles.bodyText}>{current.summary}</Text><Pill>{(current.learning_tasks || []).filter((task) => task.completed).length}/{(current.learning_tasks || []).length} tasks complete</Pill></Card>{[1, 2, 3, 4].map((week) => <Card key={week}><Text style={styles.cardTitle}>Week {week} · {current.weeks?.find((item) => Number(item.week) === week)?.goal || "Build your skills"}</Text>{current.learning_tasks?.filter((task) => task.week === week).map((task) => <Pressable key={task.id} onPress={() => toggle(task)} style={styles.taskRow}><Text style={[styles.checkbox, task.completed && styles.checked]}>{task.completed ? "✓" : ""}</Text><View style={styles.flexOne}><Text style={styles.rowTitle}>{task.title}</Text><Text style={styles.caption}>{task.topic} · {task.estimated_hours}h</Text><Text style={styles.resource}>{task.resource}</Text></View></Pressable>)}</Card>)}</> : <Card><Text style={styles.bodyText}>Choose a target role to create a learning plan that fits your goals.</Text></Card>}
  </Screen>;
}

function ApplicationsScreen() {
  const [applications, setApplications] = useState([]);
  const [form, setForm] = useState({ company: "", job_title: "", job_description: "", application_url: "", applied_date: new Date().toISOString().slice(0, 10), interview_date: "", notes: "", status: "Applied" });
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const { error, message, setError, setMessage } = useError();
  async function load() { try { setApplications(await api("/applications")); } catch (err) { setError(err.message); } }
  useEffect(() => { load(); }, []);
  function update(key, value) { setForm((old) => ({ ...old, [key]: value })); }
  async function save() {
    if (!form.company.trim() || !form.job_title.trim()) { setError("Company and job title are required."); return; }
    setError(""); setMessage(""); setBusy(true);
    try {
      await api(`/applications${editing ? `/${editing}` : ""}`, { method: editing ? "PATCH" : "POST", body: JSON.stringify({ ...form, interview_date: form.interview_date || null }) });
      setEditing(null); setForm({ company: "", job_title: "", job_description: "", application_url: "", applied_date: new Date().toISOString().slice(0, 10), interview_date: "", notes: "", status: "Applied" });
      setMessage(editing ? "Application updated." : "Application added."); await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  function edit(item) { setEditing(item.id); setForm({ company: item.company, job_title: item.job_title, job_description: item.job_description || "", application_url: item.application_url || "", applied_date: item.applied_date || "", interview_date: item.interview_date || "", notes: item.notes || "", status: item.status }); }
  function remove(id) { Alert.alert("Delete application?", "This action cannot be undone.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { await api(`/applications/${id}`, { method: "DELETE" }); await load(); setMessage("Application deleted."); } catch (err) { setError(err.message); } } }]); }
  return <Screen><Heading title="Applications" subtitle="Stay organized as your job search moves forward." /><Notice error={error} message={message} />
    <Card><Text style={styles.cardTitle}>{editing ? "Update application" : "Add an opportunity"}</Text><Input label="Company" value={form.company} onChangeText={(value) => update("company", value)} placeholder="Company name" /><Input label="Job title" value={form.job_title} onChangeText={(value) => update("job_title", value)} placeholder="Role title" /><Label>Status</Label><View style={styles.chips}>{STATUSES.map((status) => <Pressable key={status} onPress={() => update("status", status)} style={styles.statusChoice}><Pill color={form.status === status ? GREEN : MUTED}>{status}</Pill></Pressable>)}</View><Input label="Job description" value={form.job_description} onChangeText={(value) => update("job_description", value)} placeholder="Optional" multiline /><Input label="Application link" value={form.application_url} onChangeText={(value) => update("application_url", value)} placeholder="https://" autoCapitalize="none" /><Input label="Interview date (YYYY-MM-DD)" value={form.interview_date} onChangeText={(value) => update("interview_date", value)} placeholder="Optional" /><Input label="Notes" value={form.notes} onChangeText={(value) => update("notes", value)} placeholder="Follow-up reminders..." multiline /><View style={styles.inlineActions}><Action title={busy ? "Saving..." : editing ? "Save changes" : "Add application"} onPress={save} disabled={busy} />{editing && <Action title="Cancel" secondary onPress={() => { setEditing(null); setForm({ company: "", job_title: "", job_description: "", application_url: "", applied_date: new Date().toISOString().slice(0, 10), interview_date: "", notes: "", status: "Applied" }); }} />}</View></Card>
    {applications.map((item) => <Card key={item.id}><View style={styles.listRow}><View style={styles.flexOne}><Text style={styles.cardTitle}>{item.job_title}</Text><Text style={styles.bodyText}>{item.company}</Text></View><Pill>{item.status}</Pill></View><Text style={styles.caption}>Applied {item.applied_date || "date not set"}{item.interview_date ? ` · Interview ${item.interview_date}` : ""}</Text><View style={styles.inlineActions}><Action title="Edit" secondary onPress={() => edit(item)} /><Action title="Delete" danger onPress={() => remove(item.id)} /></View></Card>)}
    {!applications.length && <Card><Text style={styles.bodyText}>Your tracked opportunities will appear here.</Text></Card>}
  </Screen>;
}

function SignedInApp({ session }) {
  return <NavigationContainer><Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: GREEN, tabBarInactiveTintColor: MUTED, tabBarLabelStyle: { fontSize: 9, fontWeight: "600" }, tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 6, borderTopColor: LINE }, tabBarHideOnKeyboard: true }}>
    <Tab.Screen name="Home">{(props) => <Dashboard {...props} key={session.user.id} />}</Tab.Screen>
    <Tab.Screen name="Resume" component={ResumeScreen} />
    <Tab.Screen name="Match" component={MatchScreen} />
    <Tab.Screen name="Practice" component={InterviewScreen} />
    <Tab.Screen name="Roadmap" component={RoadmapScreen} />
    <Tab.Screen name="Applications" component={ApplicationsScreen} />
  </Tab.Navigator></NavigationContainer>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => listener.subscription.unsubscribe();
  }, []);
  if (!ready) return <SafeAreaProvider><SafeAreaView style={styles.loading}><ActivityIndicator color={GREEN} /></SafeAreaView></SafeAreaProvider>;
  return <SafeAreaProvider><StatusBar style="dark" />{!supabase ? <SafeAreaView style={styles.authSafe}><Text style={styles.title}>Setup needed</Text><Text style={styles.bodyText}>Add Supabase settings in mobile/.env and restart Expo.</Text></SafeAreaView> : session ? <SignedInApp session={session} /> : <Auth />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f7f9f7" }, screen: { padding: 18, paddingBottom: 36, gap: 14 }, heading: { marginTop: 8, marginBottom: 4 }, eyebrow: { color: GREEN, fontSize: 10, fontWeight: "700", letterSpacing: 1.1 }, title: { color: INK, fontSize: 27, fontWeight: "800", marginTop: 6 }, subtitle: { color: MUTED, fontSize: 14, lineHeight: 21, marginTop: 6 }, card: { backgroundColor: "white", borderWidth: 1, borderColor: LINE, borderRadius: 18, padding: 17 }, cardTitle: { color: INK, fontWeight: "700", fontSize: 16, marginBottom: 10 }, bodyText: { color: MUTED, fontSize: 13, lineHeight: 20, marginVertical: 5 }, caption: { color: MUTED, fontSize: 11, marginVertical: 4 }, field: { marginBottom: 12 }, label: { color: INK, fontWeight: "600", fontSize: 13, marginBottom: 7 }, input: { borderWidth: 1, borderColor: LINE, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, color: INK, fontSize: 14, backgroundColor: "white" }, multiline: { minHeight: 94, textAlignVertical: "top" }, button: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: GREEN, paddingHorizontal: 16, marginTop: 7 }, buttonText: { color: "white", fontWeight: "700", fontSize: 14 }, secondaryButton: { backgroundColor: "#eaf5ef" }, secondaryText: { color: GREEN }, dangerButton: { backgroundColor: "#fff1f0" }, notice: { padding: 12, borderRadius: 12, marginBottom: 12 }, errorNotice: { backgroundColor: "#fff1f0" }, successNotice: { backgroundColor: "#eaf5ef" }, authSafe: { flex: 1, backgroundColor: "white", justifyContent: "center", padding: 24 }, authContent: { width: "100%" }, brand: { color: GREEN, fontSize: 20, fontWeight: "800", marginBottom: 32 }, linkText: { color: GREEN, fontWeight: "600", textAlign: "center", paddingTop: 18, fontSize: 13 }, hero: { backgroundColor: "#153d32", borderColor: "#153d32" }, heroKicker: { color: "#b8e3c9", fontWeight: "700", fontSize: 11, letterSpacing: 1 }, heroScore: { color: "white", fontSize: 45, fontWeight: "800", marginTop: 8 }, heroBody: { color: "#d8e6de", fontSize: 13, marginTop: 2 }, progressTrack: { height: 7, borderRadius: 6, backgroundColor: "#31574c", marginTop: 16 }, progressFill: { height: "100%", borderRadius: 6, backgroundColor: "#b8e3c9" }, statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, stat: { width: "48%", flexGrow: 1 }, statValue: { color: INK, fontWeight: "800", fontSize: 24 }, statLabel: { color: MUTED, marginTop: 4, fontSize: 11 }, listRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#f0f2f1" }, flexOne: { flex: 1 }, rowTitle: { color: INK, fontSize: 14, fontWeight: "600" }, pill: { overflow: "hidden", alignSelf: "flex-start", color: GREEN, backgroundColor: "#eaf5ef", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, fontSize: 10, fontWeight: "700" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginVertical: 9 }, bigScore: { color: GREEN, fontSize: 42, fontWeight: "800", marginVertical: 6 }, bullet: { color: MUTED, fontSize: 13, lineHeight: 20, marginTop: 5 }, question: { color: INK, fontSize: 18, lineHeight: 26, fontWeight: "700", marginVertical: 14 }, feedback: { backgroundColor: "#f7fbf8", borderRadius: 12, padding: 13, marginTop: 16 }, inlineActions: { flexDirection: "row", gap: 9, marginTop: 10, flexWrap: "wrap" }, taskRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: "#f0f2f1" }, checkbox: { width: 21, height: 21, textAlign: "center", borderRadius: 6, borderWidth: 1, borderColor: "#cfd9d2", color: "white", overflow: "hidden" }, checked: { backgroundColor: GREEN, borderColor: GREEN }, resource: { color: GREEN, fontSize: 11, marginTop: 5 }, statusChoice: { marginBottom: 4 }, loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f7f9f7" }
});
