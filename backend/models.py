"""
Pydantic schemas for the Legal Metrology Compliance Checker.
"""
from __future__ import annotations
from typing import Optional, List
from pydantic import BaseModel, Field


class ExtractedFields(BaseModel):
    """Fields extracted from a product listing via OCR + LLM or regex."""
    mrp: Optional[float] = Field(None, description="Maximum Retail Price in INR")
    mrp_text_raw: Optional[str] = Field(None, description="Raw MRP string as found in text")
    net_quantity: Optional[float] = Field(None, description="Numeric net quantity value")
    net_quantity_unit: Optional[str] = Field(None, description="Unit of net quantity: g/kg/ml/l/N")
    manufacturer_name: Optional[str] = Field(None, description="Manufacturer/packer/importer name")
    manufacturer_address: Optional[str] = Field(None, description="Manufacturer/packer/importer address")
    unit_price: Optional[float] = Field(None, description="Price per standard unit, e.g. price per 100g")
    unit_price_basis: Optional[str] = Field(None, description="Basis for unit price, e.g. '100g'")


class RuleResult(BaseModel):
    """Result of a single compliance rule check."""
    rule_id: str
    rule_name: str
    passed: bool
    reason: str


class ComplianceResult(BaseModel):
    """Aggregated compliance result for a product listing."""
    overall_status: str  # "COMPLIANT" | "NON_COMPLIANT"
    rule_results: List[RuleResult]
    failed_count: int
    passed_count: int


class ListingRecord(BaseModel):
    """Full record for a product listing as stored in the DB."""
    id: int
    product_name: str
    image_path: Optional[str]
    listing_text: Optional[str]
    raw_ocr_text: Optional[str]
    extracted_fields: Optional[ExtractedFields]
    compliance_result: Optional[ComplianceResult]
    overall_status: str
    created_at: str

    class Config:
        from_attributes = True


class UploadRequest(BaseModel):
    listing_text: Optional[str] = None


class ListingCreateResponse(BaseModel):
    success: bool
    listing: ListingRecord
    message: str
