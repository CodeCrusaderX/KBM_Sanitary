import os
import sys
from datetime import datetime
from fpdf import FPDF

if getattr(sys, 'frozen', False):
    BASE_DIR = os.path.dirname(sys.executable)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPORTS_DIR = os.path.join(BASE_DIR, 'Reports')

A4_WIDTH = 210.0
A4_HEIGHT = 297.0
QUAD_WIDTH = 105.0
QUAD_HEIGHT = 147.0
MARGIN = 8.0
LEFT_MARGIN = (A4_WIDTH - QUAD_WIDTH) / 2.0 + MARGIN   # 60.5 mm (centered 105mm sheet)
RIGHT_MARGIN = (A4_WIDTH - QUAD_WIDTH) / 2.0 + MARGIN  # 60.5 mm
BOTTOM_MARGIN = A4_HEIGHT - QUAD_HEIGHT + MARGIN       # 158.0 mm
USABLE_W = QUAD_WIDTH - 2 * MARGIN                     # 89.0 mm


def _safe_filename(text):
    return ''.join(c if c.isalnum() or c in ('-', '_') else '_' for c in str(text))


def _fmt_date(val):
    if not val:
        return ''
    s = str(val).strip()
    try:
        return datetime.strptime(s[:10], '%Y-%m-%d').strftime('%d-%m-%Y')
    except ValueError:
        return s


def generate_estimate_pdf(est, items):
    """Generate 1/4th A4 Estimate PDF (105mm x 147mm centered on A4)."""
    if not os.path.exists(REPORTS_DIR):
        os.makedirs(REPORTS_DIR)

    filename = 'Estimate_%s.pdf' % _safe_filename(est['e_no'])
    output_path = os.path.join(REPORTS_DIR, filename)

    pdf = FPDF(orientation='P', unit='mm', format='A4')
    pdf.set_margins(LEFT_MARGIN, MARGIN, RIGHT_MARGIN)
    pdf.set_auto_page_break(auto=True, margin=BOTTOM_MARGIN)
    pdf.add_page()

    pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(USABLE_W, 5.5, 'ESTIMATE', ln=1, align='C')
    pdf.ln(1)

    pdf.set_font('Helvetica', '', 7.5)
    half_w = USABLE_W / 2.0
    pdf.cell(half_w, 4.5, 'ENo: %s' % est['e_no'], border=1)
    pdf.cell(half_w, 4.5, 'Date: %s' % _fmt_date(est['e_date']), border=1, ln=1)

    pdf.cell(USABLE_W, 4.5, 'Party: %s' % (est.get('party_name') or '')[:48], border=1, ln=1)
    addr_parts = [p for p in (est.get('address1'), est.get('address2'), est.get('city')) if p]
    if addr_parts:
        pdf.cell(USABLE_W, 4.5, 'Addr: %s' % (', '.join(addr_parts))[:52], border=1, ln=1)
    if est.get('mobile_no'):
        pdf.cell(USABLE_W, 4.5, 'Mob: %s' % est['mobile_no'], border=1, ln=1)
    pdf.ln(2)

    col_widths = [8.0, 29.0, 11.0, 13.0, 13.0, 15.0]  # 89.0 mm
    headers = ['S.No', 'Item', 'Qty', 'MRP', 'Rate', 'Amount']
    pdf.set_font('Helvetica', 'B', 7.0)
    for w, h in zip(col_widths, headers):
        align = 'C' if h == 'S.No' else ('R' if h in ('Qty', 'MRP', 'Rate', 'Amount') else 'L')
        pdf.cell(w, 5.0, h, border=1, align=align)
    pdf.ln()

    pdf.set_font('Helvetica', '', 7.0)
    for it in items:
        pdf.cell(col_widths[0], 4.5, str(it['s_no']), border=1, align='C')
        pdf.cell(col_widths[1], 4.5, (it['item_name'] or '')[:18], border=1, align='L')
        pdf.cell(col_widths[2], 4.5, '%.2f' % float(it['qty'] or 0), border=1, align='R')
        pdf.cell(col_widths[3], 4.5, '%.2f' % float(it['mrp'] or 0), border=1, align='R')
        pdf.cell(col_widths[4], 4.5, '%.2f' % float(it['base_rate'] or 0), border=1, align='R')
        pdf.cell(col_widths[5], 4.5, '%.2f' % float(it['amount'] or 0), border=1, align='R')
        pdf.ln()

    pdf.ln(1.5)
    pdf.set_font('Helvetica', 'B', 7.5)
    label_w = 57.0
    val_w = 32.0
    pdf.cell(label_w, 4.5, 'Total:', border=1, align='R')
    pdf.cell(val_w, 4.5, '%.2f' % float(est.get('total_amount') or 0), border=1, align='R', ln=1)
    pdf.cell(label_w, 4.5, 'Adj.:', border=1, align='R')
    pdf.cell(val_w, 4.5, '%.2f' % float(est.get('adj_amount') or 0), border=1, align='R', ln=1)
    pdf.cell(label_w, 5.0, 'Net Amount:', border=1, align='R')
    pdf.cell(val_w, 5.0, '%.2f' % float(est.get('net_amount') or 0), border=1, align='R', ln=1)

    if est.get('remark'):
        pdf.ln(1.5)
        pdf.set_font('Helvetica', '', 7.0)
        pdf.cell(USABLE_W, 4.5, 'Remark: %s' % est['remark'][:52], border=1, ln=1)

    pdf.ln(6)
    pdf.set_font('Helvetica', '', 7.0)
    pdf.cell(half_w, 4.0, "Receiver's Signature", align='L')
    pdf.cell(half_w, 4.0, 'Authorised Signatory', align='R', ln=1)

    pdf.output(output_path)
    return output_path
