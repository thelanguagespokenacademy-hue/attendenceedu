# EduLink — Multi-Portal Online Academy Management System

Built for private academies in Pakistan (currency **PKR**, WhatsApp-first parent communication via `wa.me`, English UI with Urdu-friendly typography and RTL Urdu templates).

## Current Status: Phase 1 Complete

Phase 1 delivers:
- **Premium Dark Landing Page (`/`)** with Light/Dark theme toggle and three glowing portal cards.
- **Dedicated Independent Portal Logins & Strict Role Guards**:
  - `/admin` — Admin Panel (Indigo accent; `owner`, `principal`, `accountant`)
  - `/teacher` — Teacher Portal (Cyan/Teal accent; `teacher`)
  - `/student` — Student Portal (Emerald accent; `student` & parents)
  - Wrong-role navigation automatically redirects users back to their own portal with toast feedback.
- **Multi-Tenant `academyId` Isolation**:
  - Every record carries `academyId`. Includes a second isolated demo academy (`acad_crescent_isb` in Islamabad) alongside the primary academy (`acad_beacon_lhr` in Lahore) so isolation can be verified live.
  - Full `firestore.rules` included in the repository root.
- **Three Independent Portal Shells**:
  - Zero shared cross-portal navigation, desktop sidebar, responsive mobile drawer & bottom tabs, plus clean roadmap shells for Phases 2–4.
- **Full Live-Synced Attendance Module**:
  - **Teacher Portal**: Assigned classes overview, one-tap **Present / Absent / Leave / Late** register, **Mark All Present**, same-day edit enforcement (past dates locked), **Auto Absent WhatsApp Alerts** (English / Roman Urdu / Urdu Nastaliq), student **Leave Request** approval (auto-marks `Leave` in attendance), **Needs Attention (<75%)** list, and teacher self check-in/out calendar.
  - **Student Portal**: Personal dashboard with attendance ring gauge, weekly trend graph (Recharts), streak counter, interactive **color-coded monthly attendance calendar** with day detail inspector, CSV & branded PDF export, and **Leave Request** submission & tracking.
  - **Admin Panel**: Executive dashboard with 14-day attendance trend & class-wise comparison charts, **Daily Register** with admin override on any date, **Monthly Matrix** (`Student × Day`), **Teacher Attendance**, **Absent Alerts Queue**, **Low Attendance (<75%)**, **Activity Audit Log**, and direct **CSV & Branded PDF** downloads (`jspdf` + `jspdf-autotable`).
- **Public Certificate Verification Route**: `/verify/:code` (sample seeded code: `BSA-2026-ATT-002`).

## Demo Accounts (Password: `demo123`)

| Portal | Role | Name | Email | Academy |
| :--- | :--- | :--- | :--- | :--- |
| `/admin` | Owner | Tariq Mahmood | `owner@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/admin` | Principal | Dr. Nadia Farooq | `principal@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/admin` | Accountant | Kamran Siddiqui | `accounts@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/admin` | Owner (Tenant 2) | Salman Javed | `owner@crescentscience.pk` | Crescent Science (Islamabad) |
| `/teacher` | Teacher | Prof. Usman Raza | `usman@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/teacher` | Teacher | Ms. Ayesha Malik | `ayesha@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/teacher` | Teacher | Sir Bilal Hussain | `bilal@beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/student` | Student / Parent | Ahmed Ali Khan (`9A-01`) | `ahmed.ali@student.beaconscholars.pk` | Beacon Scholars (Lahore) |
| `/student` | Student (Low Att.) | Hamza Tariq (`9A-03`) | `hamza.tariq@student.beaconscholars.pk` | Beacon Scholars (Lahore) |

> **Cross-Tab Sync**: Out of the box, EduLink runs on a shared `localStorage` repository that mirrors the Firestore collection schema and syncs live across browser tabs via `storage` events.

## Local Setup

```bash
npm install
npm run dev
```

App runs on `http://localhost:3000`.

## Connecting Firebase (Production)

1. Create a Firebase project and enable **Authentication (Email/Password)**, **Cloud Firestore**, and **Firebase Storage**.
2. Install the Firebase SDK:
   ```bash
   npm install firebase
   ```
3. Copy `.env.example` to `.env` and populate your `VITE_FIREBASE_*` keys with `VITE_USE_FIREBASE="true"`.
4. Deploy the included multi-tenant security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
5. Swap the repository hooks inside `src/context/AcademyContext.tsx` to read/write the Firestore collections documented in `src/types/domain.ts` (`academies`, `users`, `students`, `teachers`, `classes`, `subjects`, `timetable`, `attendance`, `teacherAttendance`, `leaveRequests`, `absentAlerts`, `activityLogs`, `tests`, `results`, `feeStructures`, `invoices`, `payments`, `certificates`, `homework`, `submissions`, `notices`, `points`).

## Upcoming Roadmap

- **Phase 2**: Student admissions, teacher & class/timetable management, PKR fee structures, branded PDF invoices, payment recording (Cash, JazzCash, Easypaisa, Bank), and WhatsApp fee reminders.
- **Phase 3**: Daily/weekly/monthly tests, auto-grading, progress reports, homework & submissions, teacher salaries & expenses, and QR certificate generator.
- **Phase 4**: Announcements, lecture notes upload, parent messaging templates, gamification (points/levels/leaderboard), role permission matrix, and academy settings/backup.
