import { useState, useEffect } from "react";
import axios from "axios";

const API = axios.create({ baseURL: "http://127.0.0.1:8000" });

interface User {
  id: string;
  name: string;
  role: "teacher" | "student";
}

interface Classroom {
  id: string;
  name: string;
  join_code: string;
  students?: string[];
}

interface Assignment {
  id: string;
  classroom_id: string;
  title: string;
  description: string;
  deadline: string;
}

interface Submission {
  id: string;
  student_name: string;
  response: string;
  status: string;
  grade?: string;
  feedback?: string;
}

const CARD_PALETTES = [
  { bg: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)", badge: "rgba(255,255,255,0.22)" },
  { bg: "linear-gradient(135deg, #0284c7 0%, #2563eb 100%)", badge: "rgba(255,255,255,0.22)" },
  { bg: "linear-gradient(135deg, #059669 0%, #0d9488 100%)", badge: "rgba(255,255,255,0.22)" },
  { bg: "linear-gradient(135deg, #d97706 0%, #ea580c 100%)", badge: "rgba(255,255,255,0.22)" },
  { bg: "linear-gradient(135deg, #db2777 0%, #9333ea 100%)", badge: "rgba(255,255,255,0.22)" },
];

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [user, setUser] = useState<User | null>(JSON.parse(localStorage.getItem("user") || "null"));
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"teacher" | "student">("teacher");

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClass, setSelectedClass] = useState<Classroom | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [className, setClassName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [deadline, setDeadline] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, { grade: string; feedback: string }>>({});

  const notify = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const authHeaders = { Authorization: `Bearer ${token}` };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        await API.post("/auth/register", { name, email, password, role });
        notify("Account created! Please sign in.");
        setIsRegister(false);
        setPassword("");
      } else {
        const res = await API.post("/auth/login", { email, password });
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("user", JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        notify(`Welcome back, ${res.data.user.name}!`);
      }
    } catch (err: any) {
      notify(err.response?.data?.detail || "Authentication failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
    setSelectedClass(null);
    setClassrooms([]);
    setAssignments([]);
  };

  const fetchClassrooms = async () => {
    if (!token) return;
    try {
      const res = await API.get("/classrooms", { headers: authHeaders });
      setClassrooms(res.data);
      if (res.data.length > 0 && !selectedClass) {
        selectClassroom(res.data[0]);
      }
    } catch {
      notify("Session expired. Please log in again.", "error");
      logout();
    }
  };

  const selectClassroom = async (cls: Classroom) => {
    setSelectedClass(cls);
    try {
      const res = await API.get(`/assignments?classroom_id=${cls.id}`, { headers: authHeaders });
      setAssignments(res.data);
      const subMap: Record<string, Submission[]> = {};
      for (const a of res.data) {
        const subRes = await API.get(`/submissions?assignment_id=${a.id}`, { headers: authHeaders });
        subMap[a.id] = subRes.data;
        if (subRes.data[0]?.response) {
          setAnswers((prev) => ({ ...prev, [a.id]: subRes.data[0].response }));
        }
      }
      setSubmissions(subMap);
    } catch {
      notify("Could not load classroom assignments", "error");
    }
  };

  useEffect(() => {
    fetchClassrooms();
  }, [token]);

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    notify(`Join code ${code} copied to clipboard`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    fontSize: 14,
    outline: "none",
    backgroundColor: "#ffffff",
    color: "#0f172a",
    transition: "border-color 0.2s",
  };

  if (!token || !user) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        background: "#ffffff",
      }}>
        {toast && (
          <div style={{
            position: "fixed", top: 20, right: 20, zIndex: 999,
            background: toast.type === "error" ? "#dc2626" : "#0f172a",
            color: "#fff", padding: "12px 18px", borderRadius: 10,
            boxShadow: "0 10px 25px rgba(0,0,0,0.18)", fontSize: 14, fontWeight: 500,
          }}>
            {toast.msg}
          </div>
        )}

        <div style={{
          background: "linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #7c3aed 100%)",
          color: "#ffffff",
          padding: "48px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10,
                background: "rgba(255,255,255,0.18)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontWeight: 800, fontSize: 18,
              }}>
                E
              </div>
              <span style={{ fontWeight: 700, fontSize: 20, letterSpacing: -0.5 }}>EduFlow LMS</span>
            </div>

            <h1 style={{ fontSize: 38, lineHeight: 1.2, marginTop: 48, marginBottom: 16, fontWeight: 800 }}>
              Smart Classroom Management, Built for Speed.
            </h1>
            <p style={{ color: "#c7d2fe", fontSize: 16, lineHeight: 1.6, maxWidth: 440 }}>
              Create interactive classrooms, generate instant invite codes, distribute assignments, and monitor real-time student progress from a single unified workspace.
            </p>
          </div>

          <div style={{ display: "flex", gap: 24, marginTop: 40, borderTop: "1px solid rgba(255,255,255,0.15)", paddingTop: 24 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>RBAC</div>
              <div style={{ fontSize: 13, color: "#c7d2fe" }}>Teacher & Student Roles</div>
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>REST API</div>
              <div style={{ fontSize: 13, color: "#c7d2fe" }}>FastAPI + MongoDB Atlas</div>
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>Real-Time</div>
              <div style={{ fontSize: 13, color: "#c7d2fe" }}>Grading & Feedback</div>
            </div>
          </div>
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px 24px",
          background: "#f8fafc",
        }}>
          <div style={{
            width: "100%",
            maxWidth: 410,
            background: "#ffffff",
            padding: 36,
            borderRadius: 18,
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
            border: "1px solid #e2e8f0",
          }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 700, color: "#0f172a" }}>
              {isRegister ? "Create your account" : "Sign in to EduFlow"}
            </h2>
            <p style={{ margin: "0 0 24px", fontSize: 14, color: "#64748b" }}>
              {isRegister ? "Choose your portal role to get started" : "Enter your credentials to access your dashboard"}
            </p>

            <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {isRegister && (
                <>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6, color: "#334155" }}>Full Name</label>
                    <input style={inputStyle} placeholder="e.g. Shaik Sana" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6, color: "#334155" }}>Account Role</label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      {(["teacher", "student"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          style={{
                            padding: "10px",
                            borderRadius: 10,
                            border: role === r ? "2px solid #4f46e5" : "1px solid #cbd5e1",
                            background: role === r ? "#eef2ff" : "#fff",
                            color: role === r ? "#4338ca" : "#475569",
                            fontWeight: 600,
                            textTransform: "capitalize",
                            cursor: "pointer",
                          }}
                        >
                          {r === "teacher" ? "🎓 Teacher" : "📘 Student"}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6, color: "#334155" }}>Email Address</label>
                <input style={inputStyle} placeholder="name@university.edu" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6, color: "#334155" }}>Password</label>
                <input style={inputStyle} placeholder="••••••••" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  marginTop: 8,
                  padding: "12px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #4f46e5 0%, #6d28d9 100%)",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: 15,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(79, 70, 229, 0.3)",
                }}
              >
                {loading ? "Please wait..." : isRegister ? "Create Account" : "Sign In"}
              </button>
            </form>

            <div style={{ marginTop: 20, textAlign: "center", fontSize: 14, color: "#64748b" }}>
              {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
              <button
                onClick={() => setIsRegister(!isRegister)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#4f46e5",
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                {isRegister ? "Sign in" : "Register now"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isTeacher = user.role === "teacher";
  const primaryColor = isTeacher ? "#4f46e5" : "#0d9488";
  const primaryLight = isTeacher ? "#eef2ff" : "#f0fdfa";
  const sidebarBg = isTeacher ? "#1e1b4b" : "#134e4a";

  const filteredAssignments = assignments.filter(
    (a) =>
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const completedCount = isTeacher
    ? Object.values(submissions).reduce((acc, list) => acc + list.length, 0)
    : assignments.filter((a) => (submissions[a.id]?.length || 0) > 0).length;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f8fafc" }}>
      {toast && (
        <div style={{
          position: "fixed", top: 20, right: 20, zIndex: 999,
          background: toast.type === "error" ? "#dc2626" : "#0f172a",
          color: "#fff", padding: "12px 18px", borderRadius: 10,
          boxShadow: "0 10px 25px rgba(0,0,0,0.18)", fontSize: 14, fontWeight: 500,
        }}>
          {toast.msg}
        </div>
      )}

      <aside style={{
        width: 260,
        background: sidebarBg,
        color: "#ffffff",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "24px 18px",
        flexShrink: 0,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 24px", borderBottom: "1px solid rgba(255,255,255,0.12)" }}>
            <div style={{
              width: 34, height: 34, borderRadius: 9,
              background: "rgba(255,255,255,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: 17,
            }}>
              E
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17 }}>EduFlow LMS</div>
              <div style={{ fontSize: 11, opacity: 0.75, textTransform: "uppercase", letterSpacing: 0.6 }}>
                {user.role} Workspace
              </div>
            </div>
          </div>

          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, opacity: 0.6, padding: "0 10px", marginBottom: 10 }}>
              My Classrooms ({classrooms.length})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {classrooms.map((c) => {
                const active = selectedClass?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => selectClassroom(c)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "none",
                      background: active ? "rgba(255,255,255,0.18)" : "transparent",
                      color: "#ffffff",
                      fontWeight: active ? 600 : 400,
                      fontSize: 14,
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                    {isTeacher && (
                      <span style={{ fontSize: 11, background: "rgba(0,0,0,0.25)", padding: "2px 6px", borderRadius: 6 }}>
                        {c.join_code}
                      </span>
                    )}
                  </button>
                );
              })}
              {classrooms.length === 0 && (
                <div style={{ fontSize: 13, opacity: 0.7, padding: "8px 10px" }}>
                  No classrooms yet.
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, padding: "0 6px" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "rgba(255,255,255,0.22)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 700, fontSize: 15,
            }}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div style={{ overflow: "hidden" }}>
              <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
              <div style={{ fontSize: 12, opacity: 0.75, textTransform: "capitalize" }}>{user.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            style={{
              width: "100%",
              padding: "9px",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.25)",
              background: "transparent",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: "28px 36px", maxWidth: 1150 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#0f172a" }}>
              {isTeacher ? "Instructor Dashboard" : "Student Learning Hub"}
            </h1>
            <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 14 }}>
              {isTeacher
                ? "Manage courses, publish assignments, and grade student submissions."
                : "Access your enrolled courses, track deadlines, and view feedback."}
            </p>
          </div>

          <div style={{
            display: "flex",
            gap: 10,
            background: "#ffffff",
            padding: 10,
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 6px rgba(15, 23, 42, 0.04)",
          }}>
            {isTeacher ? (
              <>
                <input
                  style={{ ...inputStyle, width: 220, padding: "9px 12px" }}
                  placeholder="New classroom name..."
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                />
                <button
                  style={{
                    background: primaryColor,
                    color: "#fff",
                    border: "none",
                    padding: "9px 16px",
                    borderRadius: 9,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                  onClick={async () => {
                    if (!className.trim()) return;
                    const res = await API.post("/classrooms", { name: className }, { headers: authHeaders });
                    setClassName("");
                    notify(`Created "${res.data.name}" (Code: ${res.data.join_code})`);
                    fetchClassrooms();
                  }}
                >
                  + Create Class
                </button>
              </>
            ) : (
              <>
                <input
                  style={{ ...inputStyle, width: 180, padding: "9px 12px", textTransform: "uppercase" }}
                  placeholder="6-CHAR CODE"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                />
                <button
                  style={{
                    background: primaryColor,
                    color: "#fff",
                    border: "none",
                    padding: "9px 16px",
                    borderRadius: 9,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                  onClick={async () => {
                    if (!joinCode.trim()) return;
                    try {
                      const res = await API.post("/classrooms/join", { join_code: joinCode }, { headers: authHeaders });
                      setJoinCode("");
                      notify(res.data.message);
                      fetchClassrooms();
                    } catch (err: any) {
                      notify(err.response?.data?.detail || "Invalid join code", "error");
                    }
                  }}
                >
                  Join Class
                </button>
              </>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 28 }}>
          <div style={{ background: "#fff", padding: 20, borderRadius: 14, border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 500 }}>Active Classrooms</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", marginTop: 6 }}>{classrooms.length}</div>
          </div>
          <div style={{ background: "#fff", padding: 20, borderRadius: 14, border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 500 }}>Class Assignments</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: primaryColor, marginTop: 6 }}>{assignments.length}</div>
          </div>
          <div style={{ background: "#fff", padding: 20, borderRadius: 14, border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 500 }}>
              {isTeacher ? "Total Submissions Received" : "Assignments Completed"}
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#059669", marginTop: 6 }}>
              {isTeacher ? completedCount : `${completedCount} / ${assignments.length}`}
            </div>
          </div>
        </div>

        {classrooms.length > 0 && (
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#334155", marginBottom: 12 }}>Select a Classroom</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 14 }}>
              {classrooms.map((c, idx) => {
                const palette = CARD_PALETTES[idx % CARD_PALETTES.length];
                const isSelected = selectedClass?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => selectClassroom(c)}
                    style={{
                      background: palette.bg,
                      color: "#fff",
                      padding: 18,
                      borderRadius: 14,
                      cursor: "pointer",
                      boxShadow: isSelected ? "0 0 0 3px #0f172a" : "0 4px 12px rgba(0,0,0,0.08)",
                      transform: isSelected ? "translateY(-2px)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>{c.name}</div>
                    {isTeacher ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ background: palette.badge, padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>
                          {c.join_code}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            copyToClipboard(c.join_code);
                          }}
                          style={{
                            background: "#fff",
                            color: "#0f172a",
                            border: "none",
                            borderRadius: 6,
                            padding: "4px 8px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {copiedCode === c.join_code ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, opacity: 0.9 }}>
                        {isSelected ? "● Viewing coursework" : "Click to open →"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {selectedClass ? (
          <div style={{ background: "#ffffff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 24, boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, borderBottom: "1px solid #e2e8f0", paddingBottom: 16, marginBottom: 20 }}>
              <div>
                <span style={{ background: primaryLight, color: primaryColor, padding: "4px 10px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                  Active Course
                </span>
                <h2 style={{ margin: "6px 0 0", fontSize: 21, fontWeight: 700 }}>{selectedClass.name}</h2>
              </div>

              <input
                style={{ ...inputStyle, width: 240, padding: "9px 14px" }}
                placeholder="Search assignments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {isTeacher && (
              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 18, marginBottom: 24 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: "#1e293b" }}>
                  Publish New Assignment
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto auto", gap: 10 }}>
                  <input style={inputStyle} placeholder="Title (e.g. REST API Lab)" value={title} onChange={(e) => setTitle(e.target.value)} />
                  <input style={inputStyle} placeholder="Instructions or prompt..." value={desc} onChange={(e) => setDesc(e.target.value)} />
                  <input style={inputStyle} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                  <button
                    style={{
                      background: "#059669",
                      color: "#fff",
                      border: "none",
                      padding: "0 18px",
                      borderRadius: 10,
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                    onClick={async () => {
                      if (!title.trim()) return;
                      await API.post(
                        "/assignments",
                        { classroom_id: selectedClass.id, title, description: desc, deadline },
                        { headers: authHeaders }
                      );
                      setTitle("");
                      setDesc("");
                      setDeadline("");
                      notify("Assignment published!");
                      selectClassroom(selectedClass);
                    }}
                  >
                    + Publish
                  </button>
                </div>
              </div>
            )}

            {filteredAssignments.length === 0 ? (
              <div style={{ textAlign: "center", padding: "36px 16px", color: "#64748b" }}>
                No assignments found for this classroom.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {filteredAssignments.map((a) => {
                  const studentSub = submissions[a.id]?.[0];
                  const isSubmitted = Boolean(studentSub);

                  return (
                    <div key={a.id} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 20, background: "#ffffff" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#0f172a" }}>{a.title}</h3>
                          <p style={{ margin: "6px 0 0", fontSize: 14, color: "#475569", lineHeight: 1.5 }}>{a.description}</p>
                        </div>
                        <span style={{
                          background: "#fef3c7",
                          color: "#b45309",
                          padding: "5px 12px",
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}>
                          Due: {a.deadline || "Open"}
                        </span>
                      </div>

                      {!isTeacher ? (
                        <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid #f1f5f9", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <input
                            style={{ ...inputStyle, flex: 1, minWidth: 220 }}
                            placeholder="Paste your solution link or text response..."
                            value={answers[a.id] || ""}
                            onChange={(e) => setAnswers({ ...answers, [a.id]: e.target.value })}
                          />
                          <button
                            style={{
                              background: primaryColor,
                              color: "#fff",
                              border: "none",
                              padding: "11px 18px",
                              borderRadius: 10,
                              fontWeight: 600,
                              fontSize: 13,
                              cursor: "pointer",
                            }}
                            onClick={async () => {
                              if (!answers[a.id]?.trim()) return;
                              await API.post(
                                "/submissions",
                                { assignment_id: a.id, response: answers[a.id] },
                                { headers: authHeaders }
                              );
                              notify("Work submitted successfully!");
                              selectClassroom(selectedClass);
                            }}
                          >
                            {isSubmitted ? "Update Submission" : "Submit Work"}
                          </button>
                          <span style={{
                            padding: "6px 12px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 700,
                            background: isSubmitted ? "#dcfce7" : "#fee2e2",
                            color: isSubmitted ? "#15803d" : "#b91c1c",
                          }}>
                            {isSubmitted ? "✓ Submitted" : "● Pending"}
                          </span>
                          {studentSub?.grade && (
                            <span style={{
                              padding: "6px 12px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                              background: "#e0e7ff",
                              color: "#3730a3",
                            }}>
                              Score: {studentSub.grade} {studentSub.feedback ? `— ${studentSub.feedback}` : ""}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div style={{ marginTop: 16, background: "#f8fafc", borderRadius: 10, padding: 14, border: "1px solid #e2e8f0" }}>
                          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "#475569", marginBottom: 8 }}>
                            Submissions ({submissions[a.id]?.length || 0})
                          </div>
                          {(submissions[a.id] || []).length === 0 ? (
                            <div style={{ fontSize: 13, color: "#94a3b8" }}>Awaiting student submissions.</div>
                          ) : (
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                              <thead>
                                <tr style={{ textAlign: "left", color: "#64748b", borderBottom: "1px solid #e2e8f0" }}>
                                  <th style={{ padding: "6px 8px" }}>Student</th>
                                  <th style={{ padding: "6px 8px" }}>Response / Link</th>
                                  <th style={{ padding: "6px 8px" }}>Score & Feedback</th>
                                  <th style={{ padding: "6px 8px" }}>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(submissions[a.id] || []).map((s) => {
                                  const current = grades[s.id] || { grade: s.grade || "", feedback: s.feedback || "" };
                                  return (
                                    <tr key={s.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                      <td style={{ padding: "8px", fontWeight: 600 }}>{s.student_name}</td>
                                      <td style={{ padding: "8px", color: "#334155" }}>{s.response}</td>
                                      <td style={{ padding: "8px", display: "flex", gap: 6 }}>
                                        <input
                                          style={{ ...inputStyle, width: 75, padding: "5px 8px", fontSize: 12 }}
                                          placeholder="95/100"
                                          value={current.grade}
                                          onChange={(e) => setGrades({ ...grades, [s.id]: { ...current, grade: e.target.value } })}
                                        />
                                        <input
                                          style={{ ...inputStyle, width: 140, padding: "5px 8px", fontSize: 12 }}
                                          placeholder="Remark..."
                                          value={current.feedback}
                                          onChange={(e) => setGrades({ ...grades, [s.id]: { ...current, feedback: e.target.value } })}
                                        />
                                        <button
                                          style={{
                                            background: primaryColor,
                                            color: "#fff",
                                            border: "none",
                                            borderRadius: 6,
                                            padding: "5px 10px",
                                            fontSize: 12,
                                            fontWeight: 600,
                                            cursor: "pointer",
                                          }}
                                          onClick={async () => {
                                            if (!current.grade.trim()) return;
                                            await API.put(`/submissions/${s.id}/grade`, current, { headers: authHeaders });
                                            notify(`Graded ${s.student_name}`);
                                            selectClassroom(selectedClass);
                                          }}
                                        >
                                          Save
                                        </button>
                                      </td>
                                      <td style={{ padding: "8px" }}>
                                        <span style={{
                                          background: s.status === "Graded" ? "#e0e7ff" : "#dcfce7",
                                          color: s.status === "Graded" ? "#3730a3" : "#15803d",
                                          padding: "3px 10px",
                                          borderRadius: 12,
                                          fontSize: 11,
                                          fontWeight: 700,
                                        }}>
                                          {s.status}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div style={{ background: "#fff", borderRadius: 16, border: "1px dashed #cbd5e1", padding: 48, textAlign: "center", color: "#64748b" }}>
            {isTeacher
              ? "Create your first classroom above to start publishing assignments."
              : "Enter a 6-character join code above to enroll in a classroom."}
          </div>
        )}
      </main>
    </div>
  );
}