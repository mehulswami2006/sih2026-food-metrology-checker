"""
FastAPI backend for the Legal Metrology Compliance Checker.

Routes:
  GET  /api/listings                 - list all listings (with optional status filter)
  POST /api/upload                   - upload new product image + listing text
  POST /api/process-samples          - process all synthetic sample data
  GET  /api/export/csv               - export all listings as CSV
  GET  /api/export/pdf               - export all listings as PDF report
  DELETE /api/listings/{id}          - delete a listing
  GET  /api/images/{filename}        - serve product images
"""
from __future__ import annotations

import csv
import io
import json
import logging
import os
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from database import ListingORM, SessionLocal, create_tables, get_db, orm_to_dict
from extractor import extract_fields
from models import ExtractedFields
from ocr import extract_text_from_image
from pdf_report import generate_pdf
from rules import run_compliance_check

# Setup
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# Load .env if present (for GEMINI_API_KEY, TESSERACT_PATH, etc.)
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = FastAPI(
    title="Legal Metrology Compliance Checker",
    description="Audits e-commerce product listings for India LM PC Rules compliance.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directories
BASE_DIR = Path(__file__).parent
UPLOADS_DIR = BASE_DIR / "uploads"
SAMPLE_DATA_DIR = BASE_DIR / "sample_data"
UPLOADS_DIR.mkdir(exist_ok=True)

# Serve uploaded and sample images
app.mount("/images", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")
if (SAMPLE_DATA_DIR / "images").exists():
    app.mount(
        "/sample-images",
        StaticFiles(directory=str(SAMPLE_DATA_DIR / "images")),
        name="sample_images",
    )

# Create DB tables on startup
create_tables()


# Pipeline helper

def _run_pipeline(
    product_name: str,
    image_path: Optional[str],
    listing_text: Optional[str],
    db: Session,
) -> ListingORM:
    """
    Run the full OCR → extraction → rules pipeline and persist to DB.
    Returns the saved ListingORM object.
    """
    # 1. OCR
    raw_ocr_text = extract_text_from_image(image_path) if image_path else ""
    logger.info("[%s] OCR text: %.80s...", product_name, raw_ocr_text)

    # 2. Field extraction (LLM + regex)
    fields: ExtractedFields = extract_fields(
        ocr_text=raw_ocr_text,
        listing_text=listing_text or "",
        product_name=product_name,
    )

    # 3. Compliance rule check — pass both listing text AND raw OCR so tax
    # language like 'Inclusive ofall taxes' (OCR merge) is still detected.
    combined_text = f"{listing_text or ''}\n{raw_ocr_text or ''}"
    compliance = run_compliance_check(fields, combined_text)

    # 4. Persist to DB
    record = ListingORM(
        product_name=product_name,
        image_path=image_path,
        listing_text=listing_text,
        raw_ocr_text=raw_ocr_text,
        extracted_fields_json=fields.model_dump_json(),
        compliance_results_json=compliance.model_dump_json(),
        overall_status=compliance.overall_status,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info("[%s] Saved listing id=%d status=%s", product_name, record.id, record.overall_status)
    return record


# Routes

@app.get("/api/listings")
def get_listings(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """
    List all product listings.
    Query param: status=COMPLIANT | NON_COMPLIANT (case-insensitive)
    """
    query = db.query(ListingORM).order_by(ListingORM.id.desc())
    if status:
        query = query.filter(
            ListingORM.overall_status == status.upper()
        )
    listings = query.all()
    return [orm_to_dict(l) for l in listings]


@app.post("/api/upload")
async def upload_listing(
    image: UploadFile = File(...),
    product_name: str = Form(...),
    listing_text: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    """
    Upload a product image (and optional listing text) and run the full pipeline.
    """
    # Save uploaded file
    ext = Path(image.filename).suffix or ".jpg"
    filename = f"{uuid.uuid4().hex}{ext}"
    save_path = UPLOADS_DIR / filename
    try:
        with open(save_path, "wb") as f:
            content = await image.read()
            f.write(content)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to save image: {exc}")

    record = _run_pipeline(
        product_name=product_name,
        image_path=str(save_path),
        listing_text=listing_text,
        db=db,
    )
    return {
        "success": True,
        "listing": orm_to_dict(record),
        "message": f"Listing processed. Status: {record.overall_status}",
    }


@app.post("/api/process-samples")
def process_samples(db: Session = Depends(get_db)):
    """
    Process all synthetic sample listings from sample_data/listings.json.
    Skips products already in the DB (by name).
    """
    listings_file = SAMPLE_DATA_DIR / "listings.json"
    if not listings_file.exists():
        raise HTTPException(
            status_code=404,
            detail="Sample data not found. Run: python sample_data/generate_samples.py",
        )

    with open(listings_file, "r", encoding="utf-8") as f:
        samples = json.load(f)

    # Get existing names
    existing = {r.product_name for r in db.query(ListingORM.product_name).all()}
    processed = []
    skipped = []

    for sample in samples:
        name = sample["product_name"]
        if name in existing:
            skipped.append(name)
            continue

        # Build listing text from sample fields
        listing_text_parts = []
        if sample.get("title"):
            listing_text_parts.append(f"Title: {sample['title']}")
        if sample.get("description"):
            listing_text_parts.append(f"Description: {sample['description']}")
        if sample.get("bullet_points"):
            listing_text_parts.append("Bullet points: " + " | ".join(sample["bullet_points"]))
        listing_text = "\n".join(listing_text_parts)

        # Image path
        image_filename = sample.get("image_filename")
        image_path = None
        if image_filename:
            candidate = SAMPLE_DATA_DIR / "images" / image_filename
            if candidate.exists():
                image_path = str(candidate)

        record = _run_pipeline(
            product_name=name,
            image_path=image_path,
            listing_text=listing_text,
            db=db,
        )
        processed.append(name)

    return {
        "processed": len(processed),
        "skipped": len(skipped),
        "total": len(samples),
        "processed_names": processed,
    }


@app.get("/api/export/csv")
def export_csv(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Export all listings (or filtered by status) as a CSV file."""
    query = db.query(ListingORM).order_by(ListingORM.id.asc())
    if status:
        query = query.filter(ListingORM.overall_status == status.upper())
    listings = [orm_to_dict(l) for l in query.all()]

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID", "Product Name", "Status", "MRP", "Net Quantity", "Net Qty Unit",
        "Manufacturer Name", "Manufacturer Address", "Unit Price",
        "Failed Rules", "Failed Reasons", "Processed At",
    ])

    for l in listings:
        ef = l.get("extracted_fields") or {}
        cr = l.get("compliance_result") or {}
        rule_results = cr.get("rule_results", [])
        failed_rules = [r["rule_id"] for r in rule_results if not r["passed"]]
        failed_reasons = [r["reason"] for r in rule_results if not r["passed"]]

        writer.writerow([
            l["id"],
            l["product_name"],
            l["overall_status"],
            ef.get("mrp") or "",
            ef.get("net_quantity") or "",
            ef.get("net_quantity_unit") or "",
            ef.get("manufacturer_name") or "",
            ef.get("manufacturer_address") or "",
            ef.get("unit_price") or "",
            ", ".join(failed_rules),
            " | ".join(failed_reasons),
            l["created_at"],
        ])

    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8-sig")),  # BOM for Excel compatibility
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="compliance_report.csv"'},
    )


@app.get("/api/export/pdf")
def export_pdf(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Export all listings (or filtered by status) as a formatted PDF report."""
    query = db.query(ListingORM).order_by(ListingORM.id.asc())
    if status:
        query = query.filter(ListingORM.overall_status == status.upper())
    listings = [orm_to_dict(l) for l in query.all()]

    if not listings:
        raise HTTPException(status_code=404, detail="No listings found to export.")

    pdf_bytes = generate_pdf(listings)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="compliance_report.pdf"'},
    )


@app.delete("/api/listings/{listing_id}")
def delete_listing(listing_id: int, db: Session = Depends(get_db)):
    """Delete a listing by ID."""
    record = db.query(ListingORM).filter(ListingORM.id == listing_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Listing not found.")
    db.delete(record)
    db.commit()
    return {"success": True, "deleted_id": listing_id}


@app.patch("/api/listings/{listing_id}/review")
def mark_reviewed(listing_id: int, db: Session = Depends(get_db)):
    """Mark a listing as manually reviewed."""
    from datetime import datetime, timezone
    record = db.query(ListingORM).filter(ListingORM.id == listing_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Listing not found.")
    # Store reviewed timestamp in compliance JSON
    import json as _json
    cr = _json.loads(record.compliance_results_json or "{}")
    cr["reviewed_at"] = datetime.now(timezone.utc).isoformat()
    record.compliance_results_json = _json.dumps(cr)
    db.commit()
    db.refresh(record)
    return {"success": True, "reviewed_at": cr["reviewed_at"]}


@app.post("/api/listings/{listing_id}/recheck")
def recheck_listing(listing_id: int, db: Session = Depends(get_db)):
    """Re-run the full OCR → extraction → compliance pipeline on an existing listing."""
    record = db.query(ListingORM).filter(ListingORM.id == listing_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Listing not found.")
    updated = _run_pipeline(
        product_name=record.product_name,
        image_path=record.image_path,
        listing_text=record.listing_text,
        db=db,
    )
    # Delete old record after creating the new one via pipeline
    db.delete(record)
    db.commit()
    return {"success": True, "listing": orm_to_dict(updated)}


@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db)):
    """Get summary statistics."""
    total = db.query(ListingORM).count()
    compliant = db.query(ListingORM).filter(ListingORM.overall_status == "COMPLIANT").count()
    non_compliant = db.query(ListingORM).filter(ListingORM.overall_status == "NON_COMPLIANT").count()
    return {
        "total": total,
        "compliant": compliant,
        "non_compliant": non_compliant,
    }


@app.get("/")
def root():
    return {"message": "Legal Metrology Compliance Checker API", "docs": "/docs"}
