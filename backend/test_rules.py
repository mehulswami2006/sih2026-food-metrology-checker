import sys; sys.path.insert(0, '.')
from dotenv import load_dotenv; load_dotenv()
from models import ExtractedFields
from rules import run_compliance_check

fields = ExtractedFields(
    mrp=260.0,
    mrp_text_raw='MRP: Rs. 260.00 (Inclusive ofall taxes)',
    net_quantity=5.0, net_quantity_unit='kg',
    manufacturer_name='Agri Foods Pvt. Ltd.',
    manufacturer_address='Plot 14, Industrial Area, Ludhiana',
    unit_price=5.2, unit_price_basis='100g'
)

raw_ocr = 'MRP: Rs. 260.00 (Inclusive ofall taxes) Net Qty: 5 kg'
combined = 'Title: Sample\n' + raw_ocr

result = run_compliance_check(fields, combined)
print('Result:', result.overall_status)
for r in result.rule_results:
    status = 'PASS' if r.passed else 'FAIL'
    print('  [' + r.rule_id + '] ' + status + ': ' + r.reason)
