# OPPORTUNITYX

**Discover. Match. Apply. Achieve.**

Autonomous AI Opportunity Discovery Agent built for the **Prompt Wars 90-Minute AI Build-A-Thon (Problem Statement 03)**.

## Key Capabilities

- **Mandatory Live TinyFish Integration (`POST https://agent.tinyfish.ai/v1/automation/run-sse`)**: Streams real-time browser navigation (`STARTED`, `STREAMING_URL`, `PROGRESS`, `COMPLETE`) to extract live internships, hackathons, scholarships, grants, and startup programs without fabricated or hardcoded listings.
- **Transparent AI Matching Engine**: Deterministic 0–100% compatibility scoring across Skills (40%), Eligibility (25%), Interests (25%), and Location (10%), with a **"Why This Matches You"** explanation on every card.
- **Eligibility & Trust Checker**: Evaluates `Eligible`, `Not eligible`, `Needs verification`, or `Unknown` (never assuming missing eligibility) and checks application link, eligibility info, deadline presence, and source reachability.
- **PDF Resume Analyzer**: Extracts real text from uploaded PDF resumes (`pdf-parse`, optionally enhanced by Gemini when `GEMINI_API_KEY` is configured) and merges extracted skills into matching.
- **Skill Gap & 6-Stage Application Roadmap**: Identifies missing skills, generates a 3-phase learning plan, and tracks actionable application steps with XP & badges.
- **OPPORTUNITYX AI Assistant**: Grounded Q&A over live-discovered SQLite opportunities with source links.
- **Deadline Tracker, Save & Compare Matrix, Application Tracker & History**.

## Setup & Run Instructions

1. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set your organizer-provided `TINYFISH_API_KEY` (and optionally `GEMINI_API_KEY`).

2. Install dependencies (if not already installed):
   ```bash
   npm install
   ```

3. Run in development mode (Express backend on `:3001` + Vite React frontend on `:5173`):
   ```bash
   npm run dev
   ```
   Or build and run production server:
   ```bash
   npm run build
   npm start
   ```

## Live Demonstration Workflow

1. Open `http://localhost:5173` and complete the **Onboarding Profile** (degree, year, skills, interests, preferred categories, location).
2. Verify `TINYFISH_API_KEY` is active in **Settings -> Test Live TinyFish Connection** (or via `.env`).
3. Navigate to **Discover Opportunities**, choose a category (e.g. `Hackathon`) or enter a custom URL, and click **Launch Live TinyFish Discovery** to watch real-time SSE navigation steps and live `STREAMING_URL`.
4. Inspect extracted opportunities in **My Matches**, check **Why This Matches You**, **Eligibility**, and **Trust & Source Verification**, and click **Inspect & Plan** to complete the **Actionable Application Roadmap**.
5. Upload a PDF resume in **Resume Analyzer** to see match scores recalculate, compare saved opportunities in **Saved Opportunities**, and ask questions in **AI Assistant**.
