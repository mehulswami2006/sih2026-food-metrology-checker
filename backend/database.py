"""
SQLite database setup using SQLAlchemy for the Legal Metrology Compliance Checker.
"""
import json
from datetime import datetime, timezone
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = "sqlite:///./legal_metrology.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class ListingORM(Base):
    """ORM model for product listings table."""
    __tablename__ = "listings"

    id = Column(Integer, primary_key=True, index=True)
    product_name = Column(String(500), nullable=False)
    image_path = Column(String(1000), nullable=True)
    listing_text = Column(Text, nullable=True)
    raw_ocr_text = Column(Text, nullable=True)
    extracted_fields_json = Column(Text, nullable=True)  # JSON string
    compliance_results_json = Column(Text, nullable=True)  # JSON string
    overall_status = Column(String(20), nullable=False, default="PENDING")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


def create_tables():
    """Create all tables if they don't exist."""
    Base.metadata.create_all(bind=engine)


def get_db():
    """FastAPI dependency: yields a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def orm_to_dict(listing: ListingORM) -> dict:
    """Convert an ORM listing to a plain dict for Pydantic serialisation."""
    extracted = None
    if listing.extracted_fields_json:
        try:
            extracted = json.loads(listing.extracted_fields_json)
        except Exception:
            extracted = None

    compliance = None
    if listing.compliance_results_json:
        try:
            compliance = json.loads(listing.compliance_results_json)
        except Exception:
            compliance = None

    return {
        "id": listing.id,
        "product_name": listing.product_name,
        "image_path": listing.image_path,
        "listing_text": listing.listing_text,
        "raw_ocr_text": listing.raw_ocr_text,
        "extracted_fields": extracted,
        "compliance_result": compliance,
        "overall_status": listing.overall_status,
        "created_at": listing.created_at.isoformat() if listing.created_at else "",
    }
