"""
Deterministic compliance rule engine for India's Legal Metrology
(Packaged Commodities) Rules, 2011.

Every check is a pure function: (ExtractedFields, optional listing_text) -> RuleResult.
No AI/ML is used here. Rules are applied sequentially and aggregated.
"""
from __future__ import annotations

import re
from typing import List, Optional

from models import ComplianceResult, ExtractedFields, RuleResult

# Helper

_TAX_INCLUSIVE_PATTERN = re.compile(
    # Standard full phrase (with optional spacing/OCR merges)
    r"inclu?s?i?ve?\s*of\s*all\s*tax|"
    r"inclu?s?i?ve?\s*ofall\s*tax|"
    r"inclusive\s*of\s*tax|"
    # Abbreviated forms
    r"incl\.?\s*(?:of\s+)?(?:all\s+)?tax|"
    r"incl\.?\s*gst|"
    r"inc\.?\s*(?:of\s+)?(?:all\s+)?tax|"
    # Reversed / alternative phrasings
    r"all\s+taxes?\s+incl|"
    r"tax\s+incl|"
    r"including\s+(?:all\s+)?tax|"
    r"includes?\s+(?:all\s+)?tax|"
    # Common OCR noise variants (missing spaces)
    r"inclusiveofall|"
    r"inclofalltax|"
    # GST specific
    r"(?:\+\s*gst|incl\.?\s*gst|with\s+gst|gst\s+incl)",
    re.IGNORECASE,
)

_VALID_UNITS = {"g", "kg", "ml", "l", "n", "nos", "pcs"}


def _rule(rule_id: str, rule_name: str, passed: bool, reason: str) -> RuleResult:
    return RuleResult(rule_id=rule_id, rule_name=rule_name, passed=passed, reason=reason)


# Individual rule checks

def check_mrp_present(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-01: MRP must be declared on the label."""
    passed = fields.mrp is not None
    return _rule(
        "LM-01",
        "MRP Declared",
        passed,
        "MRP is declared." if passed else "MRP not declared on label.",
    )


def check_mrp_tax_language(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-02: MRP must state it is inclusive of all taxes."""
    if fields.mrp is None:
        return _rule(
            "LM-02",
            "MRP Tax Inclusivity",
            False,
            "Cannot verify tax inclusivity: MRP not found.",
        )

    # Search across ALL available text — OCR raw, Gemini's extracted snippet,
    # and the original listing text. This handles OCR spacing errors and
    # variations like 'Incl. GST', 'ofall taxes', etc.
    # Also strip spaces from text to catch merged-word OCR errors.
    texts_to_check = [
        fields.mrp_text_raw or "",
        listing_text or "",
    ]
    combined = " ".join(texts_to_check)
    # Also check a space-stripped version to catch OCR merges like "ofalltaxes"
    combined_nospace = combined.replace(" ", "")

    passed = bool(
        _TAX_INCLUSIVE_PATTERN.search(combined) or
        _TAX_INCLUSIVE_PATTERN.search(combined_nospace)
    )
    return _rule(
        "LM-02",
        "MRP Tax Inclusivity",
        passed,
        "MRP states it is inclusive of all taxes." if passed
        else "MRP tax inclusivity not stated ('inclusive of all taxes' or 'Incl. GST' language missing).",
    )


def check_net_quantity_present(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-03: Net quantity must be declared."""
    passed = fields.net_quantity is not None
    return _rule(
        "LM-03",
        "Net Quantity Declared",
        passed,
        "Net quantity is declared." if passed else "Net quantity not declared on label.",
    )


def check_net_quantity_unit(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-04: Net quantity unit must be a standard Legal Metrology unit."""
    if fields.net_quantity is None:
        return _rule(
            "LM-04",
            "Net Quantity Unit Valid",
            False,
            "Cannot verify unit: net quantity not found.",
        )

    unit = (fields.net_quantity_unit or "").lower().strip()
    passed = unit in _VALID_UNITS
    return _rule(
        "LM-04",
        "Net Quantity Unit Valid",
        passed,
        f"Net quantity unit '{unit}' is a valid Legal Metrology unit." if passed
        else f"Net quantity unit '{unit or '(missing)'}' is not a valid standard unit "
             f"(expected one of: g, kg, ml, l, N/nos/pcs).",
    )


def check_manufacturer_name(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-05: Manufacturer/packer/importer name must be present."""
    passed = bool(fields.manufacturer_name and fields.manufacturer_name.strip())
    return _rule(
        "LM-05",
        "Manufacturer Name Present",
        passed,
        "Manufacturer/packer name is declared." if passed
        else "Manufacturer/packer/importer name not declared.",
    )


def check_manufacturer_address(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """Rule LM-06: Manufacturer/packer/importer address must be present."""
    passed = bool(fields.manufacturer_address and fields.manufacturer_address.strip())
    return _rule(
        "LM-06",
        "Manufacturer Address Present",
        passed,
        "Manufacturer/packer address is declared." if passed
        else "Manufacturer/packer/importer address not declared.",
    )


def check_unit_price(fields: ExtractedFields, listing_text: str = "") -> RuleResult:
    """
    Rule LM-07: Unit price must be declared when net quantity is present
    (mandatory for pre-packaged commodities sold by weight/volume/count).
    """
    if fields.net_quantity is None:
        return _rule(
            "LM-07",
            "Unit Price Declared",
            True,
            "Unit price check not applicable: net quantity not declared.",
        )

    passed = fields.unit_price is not None
    return _rule(
        "LM-07",
        "Unit Price Declared",
        passed,
        "Unit price is declared." if passed
        else "Unit price not declared (required when net quantity is stated).",
    )


# Rule registry — add new rules here in order of application

_RULES = [
    check_mrp_present,
    check_mrp_tax_language,
    check_net_quantity_present,
    check_net_quantity_unit,
    check_manufacturer_name,
    check_manufacturer_address,
    check_unit_price,
]


# Aggregator

def run_compliance_check(
    fields: ExtractedFields,
    listing_text: str = "",
) -> ComplianceResult:
    """
    Run all Legal Metrology compliance rules against extracted fields.

    Args:
        fields: Structured fields extracted from the product listing.
        listing_text: Optional original listing text for additional context.

    Returns:
        ComplianceResult with per-rule results and overall status.
    """
    results: List[RuleResult] = []
    for rule_fn in _RULES:
        result = rule_fn(fields, listing_text)
        results.append(result)

    # LM-06 (address) and LM-07 (unit price) are informational — they show
    # the real check result but do NOT affect the overall compliance verdict.
    _OPTIONAL_RULES = {"LM-06", "LM-07"}
    mandatory_failed = [r for r in results if not r.passed and r.rule_id not in _OPTIONAL_RULES]
    failed = [r for r in results if not r.passed]
    passed = [r for r in results if r.passed]
    overall = "COMPLIANT" if not mandatory_failed else "NON_COMPLIANT"

    return ComplianceResult(
        overall_status=overall,
        rule_results=results,
        failed_count=len(failed),
        passed_count=len(passed),
    )
