# GrowEasy CRM – AI-Powered CSV Importer

An AI-powered CSV Importer built with **Next.js** and **Google Gemini** that intelligently extracts CRM lead information from CSV files with different structures, layouts, and column names.

Instead of relying on fixed column headers, the application uses AI to identify and map fields into the required GrowEasy CRM format.

---

## Features

### CSV Upload

- Drag & Drop CSV upload
- File picker support
- CSV file validation
- Displays selected file information

### CSV Preview

- Client-side parsing using PapaParse
- Preview before AI processing
- Responsive table
- Horizontal scrolling
- Vertical scrolling
- Sticky table headers
- Row numbering

### AI-Powered Extraction

- Google Gemini 2.5 Flash
- Intelligent column mapping
- Supports CSVs from different sources:
  - Facebook Lead Ads
  - Google Ads
  - Excel spreadsheets
  - Real Estate CRM exports
  - Sales reports
  - Marketing agency exports
  - Custom spreadsheets

### Smart Data Processing

- Batch processing (15 records per request)
- Automatic retry on AI response parsing failures
- Record normalization
- Allowed CRM status validation
- Allowed data source validation
- Skip invalid records without email and mobile
- Escaped multiline notes for CSV compatibility

### Results Dashboard

- Imported records table
- Skipped records table
- Import statistics
- Status badges
- Export imported records as CSV

### Additional Features

- Dark Mode
- Responsive UI
- Loading indicators
- Error handling
- Heuristic fallback when Gemini API is unavailable

---

# CRM Fields Extracted

The application extracts the following GrowEasy CRM fields:

| Field | Description |
|--------|-------------|
| created_at | Lead creation date |
| name | Lead name |
| email | Primary email |
| country_code | Country code |
| mobile_without_country_code | Mobile number |
| company | Company name |
| city | City |
| state | State |
| country | Country |
| lead_owner | Lead owner |
| crm_status | CRM Status |
| crm_note | Notes / Remarks |
| data_source | Source |
| possession_time | Property possession time |
| description | Additional description |

---

# AI Rules

The AI follows these rules while extracting data:

- Uses only supported CRM status values
- Uses only supported data source values
- Ensures `created_at` is JavaScript date compatible
- Stores extra emails and phone numbers inside `crm_note`
- Preserves meaningful comments and follow-up notes
- Skips records that contain neither email nor mobile number
- Returns clean structured JSON

---

# Tech Stack

## Frontend

- Next.js 16 (App Router)
- React 19
- Tailwind CSS
- shadcn/ui
- Lucide Icons

## Backend

- Next.js Route Handlers
- Node.js Runtime

## AI

- Google Gemini 2.5 Flash
- @google/generative-ai

## CSV

- PapaParse

---

# Installation

Clone the repository

```bash
git clone <your-repository-url>
```

Move into the project

```bash
cd assignment-import-crm
```

Install dependencies

```bash
npm install
```

Start development server

```bash
npm run dev
```

Application runs on

```
http://localhost:3000
```

---

# Environment Variables

Create a `.env.local` file.

```env
GEMINI_API_KEY=your_api_key
```

You can generate an API key from Google AI Studio.

If no API key is provided, the application automatically switches to the built-in heuristic extractor.

---

# Project Workflow

## Step 1 – Upload CSV

Upload a CSV using Drag & Drop or File Picker.

---

## Step 2 – Preview

The CSV is parsed locally.

No AI request is made during this step.

Users can review the uploaded records before importing.

---

## Step 3 – Confirm Import

After clicking **Confirm Import**, the frontend sends the CSV to:

```
POST /api/import
```

---

## Step 4 – AI Extraction

The backend:

- Parses CSV
- Cleans rows
- Processes records in batches
- Sends each batch to Gemini
- Validates AI output
- Normalizes CRM fields
- Skips invalid records
- Returns structured JSON

---

## Step 5 – Results

Displays:

- Total records
- Imported records
- Skipped records
- CRM data table
- Download CSV option

---

# API

## POST `/api/import`

Supports both:

### JSON Request

```json
{
  "csv": "name,email,phone\nJohn,john@example.com,9876543210"
}
```

### Multipart Request

```
multipart/form-data

file=<csv file>
```

---

## Response

```json
{
  "success": true,
  "fileName": "sample.csv",
  "totalRows": 120,
  "stats": {
    "total": 120,
    "imported": 114,
    "skipped": 6
  },
  "records": [],
  "skipped": []
}
```

---

# Project Structure

```
src
│
├── app
│   ├── api
│   │   └── import
│   │       └── route.js
│   ├── globals.css
│   ├── layout.jsx
│   └── page.jsx
│
├── components
│   ├── ui
│   ├── upload-zone.jsx
│   ├── preview-table.jsx
│   ├── results-table.jsx
│   └── theme-toggle.jsx
│
├── hooks
│   └── use-toast.jsx
│
└── lib
    ├── ai-extractor.js
    ├── crm-fields.js
    └── utils.js
```

---

# Error Handling

The application handles:

- Invalid CSV files
- Empty CSV files
- CSV parsing errors
- AI response parsing failures
- API failures
- Invalid CRM values
- Missing contact information
- Retry on AI failures

---

# Bonus Features Implemented

- Drag & Drop Upload
- Dark Mode
- Batch Processing
- Retry Mechanism
- Sticky Table Headers
- Responsive Tables
- CSV Export
- Heuristic Fallback
- Loading States
- Status Dashboard

---

# Future Improvements

- Streaming AI responses
- Virtualized tables for very large CSV files
- Real-time progress indicator
- Unit tests
- Docker support
- Deployment on Vercel

---

# Author

**Irbaz Ahmed P.M**

Built as part of the GrowEasy AI CSV Importer Assignment.