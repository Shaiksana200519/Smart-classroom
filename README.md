# EduFlow LMS — Smart Classroom Management System

A full-stack Learning Management System built with **FastAPI**, **React**, **TypeScript**, and **MongoDB Atlas**. EduFlow streamlines classroom creation, student enrollment via unique join codes, assignment distribution, and real-time submission grading with JWT-based Role-Based Access Control (RBAC).

---

## Key Features

- **Role-Based Access Control (RBAC):** Secure JWT authentication separating **Teacher** and **Student** workspaces.
- **Classroom Management:** Instructors create courses with auto-generated 6-character alphanumeric join codes and one-click clipboard copy.
- **Assignment Lifecycle:** Teachers publish assignments with due dates; students enroll via join codes, view active coursework, and submit or update responses (`upsert`).
- **Real-Time Inline Grading:** Teachers review student submissions, assign numerical scores and feedback, and persist graded statuses to MongoDB.
- **Database Integrity:** Compound and unique indexing in MongoDB Atlas prevents duplicate user accounts, duplicate enrollments, and duplicate submissions.

---

## Tech Stack

- **Backend:** Python 3.14, FastAPI, Uvicorn, PyMongo, Passlib (`bcrypt`), Python-JOSE (JWT)
- **Frontend:** React, TypeScript, Vite, Axios, CSS3
- **Database:** MongoDB Atlas

---

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install fastapi uvicorn pymongo certifi python-dotenv passlib[bcrypt] bcrypt==4.0.1 python-jose[cryptography] pydantic[email]