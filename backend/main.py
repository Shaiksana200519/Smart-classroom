import os
import random
import string
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient
from bson import ObjectId
from passlib.context import CryptContext
from jose import jwt, JWTError
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="EduFlow LMS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = MongoClient(os.getenv("MONGO_URI"))
db = client["eduflow_lms"]

users_col = db["users"]
classrooms_col = db["classrooms"]
assignments_col = db["assignments"]
submissions_col = db["submissions"]

# Production MongoDB Indexes
users_col.create_index("email", unique=True)
classrooms_col.create_index("join_code", unique=True)
assignments_col.create_index("classroom_id")
submissions_col.create_index([("assignment_id", 1), ("student_id", 1)], unique=True)

SECRET_KEY = os.getenv("JWT_SECRET", "supersecret_eduflow_key")
ALGORITHM = "HS256"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class RegisterReq(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str  # "teacher" or "student"


class LoginReq(BaseModel):
    email: EmailStr
    password: str


class ClassroomReq(BaseModel):
    name: str


class JoinReq(BaseModel):
    join_code: str


class AssignmentReq(BaseModel):
    classroom_id: str
    title: str
    description: str
    deadline: str = ""


class SubmissionReq(BaseModel):
    assignment_id: str
    response: str


class GradeReq(BaseModel):
    grade: str
    feedback: str = ""


def create_token(user_id: str, role: str, name: str):
    payload = {
        "sub": user_id,
        "role": role,
        "name": name,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return {"id": payload["sub"], "role": payload["role"], "name": payload["name"]}
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


@app.get("/")
def root():
    return {"status": "EduFlow LMS API running"}


@app.post("/auth/register")
def register(data: RegisterReq):
    if data.role not in ["teacher", "student"]:
        raise HTTPException(status_code=400, detail="Role must be teacher or student")
    if users_col.find_one({"email": data.email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    user_doc = {
        "name": data.name,
        "email": data.email,
        "password_hash": pwd_context.hash(data.password),
        "role": data.role,
    }
    users_col.insert_one(user_doc)
    return {"message": "Registration successful"}


@app.post("/auth/login")
def login(data: LoginReq):
    user = users_col.find_one({"email": data.email})
    if not user or not pwd_context.verify(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user_id = str(user["_id"])
    token = create_token(user_id, user["role"], user["name"])
    return {
        "token": token,
        "user": {"id": user_id, "name": user["name"], "role": user["role"]},
    }


def generate_code():
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


@app.post("/classrooms")
def create_classroom(data: ClassroomReq, user=Depends(get_current_user)):
    if user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can create classrooms")
    code = generate_code()
    while classrooms_col.find_one({"join_code": code}):
        code = generate_code()
    doc = {
        "name": data.name,
        "teacher_id": user["id"],
        "join_code": code,
        "students": [],
    }
    res = classrooms_col.insert_one(doc)
    return {"id": str(res.inserted_id), "name": data.name, "join_code": code}


@app.post("/classrooms/join")
def join_classroom(data: JoinReq, user=Depends(get_current_user)):
    if user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can join classrooms")
    classroom = classrooms_col.find_one({"join_code": data.join_code.strip().upper()})
    if not classroom:
        raise HTTPException(status_code=404, detail="Invalid classroom join code")
    classrooms_col.update_one(
        {"_id": classroom["_id"]},
        {"$addToSet": {"students": user["id"]}},
    )
    return {"message": f"Joined {classroom['name']}"}


@app.get("/classrooms")
def get_classrooms(user=Depends(get_current_user)):
    if user["role"] == "teacher":
        cursor = classrooms_col.find({"teacher_id": user["id"]})
    else:
        cursor = classrooms_col.find({"students": user["id"]})
    return [
        {
            "id": str(c["_id"]),
            "name": c["name"],
            "join_code": c["join_code"],
            "students": c.get("students", []),
        }
        for c in cursor
    ]


@app.post("/assignments")
def create_assignment(data: AssignmentReq, user=Depends(get_current_user)):
    if user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can create assignments")
    doc = {
        "classroom_id": data.classroom_id,
        "title": data.title,
        "description": data.description,
        "deadline": data.deadline,
    }
    res = assignments_col.insert_one(doc)
    return {"id": str(res.inserted_id), **doc}


@app.get("/assignments")
def get_assignments(classroom_id: str, user=Depends(get_current_user)):
    cursor = assignments_col.find({"classroom_id": classroom_id})
    return [
        {
            "id": str(a["_id"]),
            "classroom_id": a["classroom_id"],
            "title": a["title"],
            "description": a["description"],
            "deadline": a.get("deadline", ""),
        }
        for a in cursor
    ]


@app.post("/submissions")
def submit_assignment(data: SubmissionReq, user=Depends(get_current_user)):
    if user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can submit assignments")
    submissions_col.update_one(
        {"assignment_id": data.assignment_id, "student_id": user["id"]},
        {
            "$set": {
                "student_name": user["name"],
                "response": data.response,
                "status": "Submitted",
            }
        },
        upsert=True,
    )
    return {"message": "Submission recorded"}


@app.get("/submissions")
def get_submissions(assignment_id: str, user=Depends(get_current_user)):
    query = {"assignment_id": assignment_id}
    if user["role"] == "student":
        query["student_id"] = user["id"]
    subs = submissions_col.find(query)
    return [
        {
            "id": str(s["_id"]),
            "student_name": s["student_name"],
            "response": s["response"],
            "status": s.get("status", "Submitted"),
            "grade": s.get("grade", ""),
            "feedback": s.get("feedback", ""),
        }
        for s in subs
    ]


@app.put("/submissions/{submission_id}/grade")
def grade_submission(submission_id: str, data: GradeReq, user=Depends(get_current_user)):
    if user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can grade submissions")
    res = submissions_col.update_one(
        {"_id": ObjectId(submission_id)},
        {"$set": {"grade": data.grade, "feedback": data.feedback, "status": "Graded"}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Submission not found")
    return {"message": "Submission graded"}