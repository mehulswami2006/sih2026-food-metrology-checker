# Food Legal Metrology Compliance Checker (SIH 2026 - College Round)

Built for **Smart India Hackathon (SIH) 2026 — College Round**.

A web dashboard that audits food and packaged commodity e-commerce product listing images and text for compliance with India's **Legal Metrology (Packaged Commodities) Rules, 2011**.

---

## Features

- **OCR pipeline**: Extract text from product label images using Tesseract OCR (swappable)
- **LLM extraction**: Use Google Gemini API (gemini-2.5-flash) to extract structured fields from text
- **Regex fallback**: Independent regex-based extractor that cross-checks LLM results and logs disagreements
- **Rule engine**: 7 deterministic compliance rules per the LM PC Rules, 2011
- **Dashboard**: Filter, sort, and inspect all listings with expandable detail rows
- **Upload flow**: Upload new product images through the UI for real-time pipeline processing
- **Export**: Download compliance data as CSV or a formatted PDF report suitable for regulators
- **Sample data**: 15 synthetic product listings (mix of compliant and non-compliant)

---

## Setup

### Prerequisites

| Requirement | Notes |
|---|---|
| Python 3.10+ | [Download from python.org](https://www.python.org/downloads/) — check "Add to PATH" during install |
| Node.js 18+ | Frontend |
| Tesseract OCR | [Windows installer](https://github.com/UB-Mannheim/tesseract/wiki) |
| Google Gemini API key | [Get key](https://aistudio.google.com/app/apikey) |

### 1. Install Tesseract OCR (Windows)

Download and run the installer from:  
https://github.com/UB-Mannheim/tesseract/wiki

Default install path: `C:\Program Files\Tesseract-OCR\tesseract.exe`

### 2. Backend Setup

```bash
cd backend

# Copy and fill in your API key
copy .env.example .env
# Edit .env: set GEMINI_API_KEY=your_key_here
# Edit .env: uncomment and set TESSERACT_PATH if Tesseract is not on your PATH
# e.g. TESSERACT_PATH=C:\Program Files\Tesseract-OCR\tesseract.exe

# Install dependencies
# Use your Python interpreter — if Miniconda is installed:
C:\Users\suraj\miniconda3\python.exe -m pip install -r requirements.txt
# Or if Python is on PATH:
# python -m pip install -r requirements.txt

# Generate sample data (one-time)
C:\Users\suraj\miniconda3\python.exe sample_data/generate_samples.py
```

### 3. Run the App

**Terminal 1 — Backend:**
```bash
cd backend
C:\Users\suraj\miniconda3\python.exe -m uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install   # if not done yet
npm run dev
```

Open **http://localhost:5173** in your browser.

### 4. Load Sample Data

Click the **"Load Sample Data"** button in the top-right of the dashboard.  
This processes all 15 synthetic product listings through the full pipeline.

---

## Compliance Rules Checked

| Rule ID | Description |
|---------|-------------|
| LM-01 | MRP must be declared on the label |
| LM-02 | MRP must state "inclusive of all taxes" |
| LM-03 | Net quantity (numeric) must be declared |
| LM-04 | Net quantity unit must be standard (g/kg/ml/l/N) |
| LM-05 | Manufacturer/packer/importer name must be present |
| LM-06 | Manufacturer/packer/importer address must be present |
| LM-07 | Unit price must be declared when net quantity is present |

---

## Architecture

```
legal-metrology-checker/
├── backend/
│   ├── main.py              # FastAPI app & routes
│   ├── ocr.py               # Tesseract OCR (swappable module)
│   ├── extractor.py         # Gemini LLM + regex field extractor
│   ├── rules.py             # Deterministic compliance rule engine
│   ├── models.py            # Pydantic schemas
│   ├── database.py          # SQLite via SQLAlchemy
│   ├── pdf_report.py        # ReportLab PDF generator
│   ├── sample_data/
│   │   ├── generate_samples.py  # Creates synthetic images + listings.json
│   │   └── images/              # Generated label images (after running generator)
│   ├── uploads/                 # User-uploaded images
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   │   ├── Dashboard.jsx
    │   │   ├── ListingTable.jsx
    │   │   ├── UploadForm.jsx
    │   │   ├── ComplianceBadge.jsx
    │   │   └── ExportButtons.jsx
    │   └── index.css
    └── package.json
```

---

## Accuracy Limitations (MVP)

1. **OCR quality**: Tesseract performs well on clean, printed text but struggles with:
   - Low-resolution or blurry images
   - Curved/warped labels (e.g., bottles)
   - Decorative fonts
   - Hindi/regional language text on labels
   
   *Mitigation: Swap `ocr.py` for Google Cloud Vision API for significantly better accuracy.*

2. **LLM extraction**: Gemini is prompted to extract fields as JSON with null for missing data. It may:
   - Hallucinate values for similar-sounding fields
   - Fail to parse unconventional formatting
   
   *Mitigation: The regex fallback runs in parallel and disagreements are logged to console.*

3. **Tax language detection**: The "inclusive of all taxes" check uses regex pattern matching.  
   Abbreviations like "Incl. GST" or "Tax incl." may not match all patterns.

4. **Unit price**: Many real listings omit unit price despite it being mandatory.  
   The MVP flags this as a failure, which is correct per the Rules.

---

## Future Scope

| Area | Description |
|------|-------------|
| **Multi-language OCR** | Hindi/regional language support via Google Cloud Vision or EasyOCR with multilingual models |
| **Live scraping** | Plug in a scraping module (with platform permission/API) to feed real listing data |
| **Scale** | Replace SQLite with PostgreSQL; run extraction as async Celery tasks |
| **ML classification** | Train a fine-tuned BERT/LayoutLM model on annotated label images for higher accuracy |
| **Regulatory API** | Expose findings as a REST API for integration with state regulatory portals |
| **Batch import** | CSV/JSON bulk import of listing text without images |
| **Appeals tracking** | Allow sellers to submit corrected information and track re-compliance |

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/listings?status=COMPLIANT` | List all listings (filterable) |
| POST | `/api/upload` | Upload image + listing text, run pipeline |
| POST | `/api/process-samples` | Process all sample data |
| GET | `/api/export/csv` | Download CSV report |
| GET | `/api/export/pdf` | Download PDF report |
| DELETE | `/api/listings/{id}` | Delete a listing |
| GET | `/api/stats` | Summary statistics |
| GET | `/docs` | Interactive API documentation (Swagger UI) |

---

## Legal Notice

This tool is for **informational and audit assistance purposes only**. Compliance determinations by this system are machine-generated and must be verified by a qualified Legal Metrology officer before any enforcement action is taken. The Legal Metrology (Packaged Commodities) Rules, 2011 should be consulted directly for authoritative rule text.
