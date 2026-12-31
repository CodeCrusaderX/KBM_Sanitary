# -*- coding: utf-8 -*-
import os
import sys
import sqlite3
import threading
import webbrowser
from flask import Flask, render_template, request, jsonify

from db import get_db, init_db, get_now_str, row_to_dict


def get_resource_path(relative_path):
    """Resolve resource path for both normal execution and PyInstaller bundle."""
    if hasattr(sys, '_MEIPASS'):
        return os.path.join(sys._MEIPASS, relative_path)
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), relative_path)


app = Flask(
    __name__,
    template_folder=get_resource_path('templates'),
    static_folder=get_resource_path('static')
)

# Ensure DB tables exist even when imported by tests or WSGI
init_db()


def parse_float(val, default=0.0):
    """Safely parse float from request payload."""
    if val is None or val == '':
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def parse_int(val, default=0):
    """Safely parse int from request payload."""
    if val is None or val == '':
        return default
    try:
        return int(val)
    except (ValueError, TypeError):
        return default


@app.route('/')
def index():
    """Serve the main SPA."""
    return render_template('index.html')


# ---------------------------------------------------------------------------
# Item Master API (/api/items)
# ---------------------------------------------------------------------------

@app.route('/api/categories', methods=['GET'])
def get_categories():
    q = (request.args.get('q') or '').strip()
    conn = get_db()
    try:
        if q:
            like_q = '%' + q + '%'
            rows = conn.execute(
                'SELECT * FROM categories WHERE category_name LIKE ? OR remark LIKE ? ORDER BY category_name COLLATE NOCASE ASC',
                (like_q, like_q)
            ).fetchall()
        else:
            rows = conn.execute(
                'SELECT * FROM categories ORDER BY category_name COLLATE NOCASE ASC'
            ).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()


@app.route('/api/categories', methods=['POST'])
def create_category():
    data = request.get_json(force=True) or {}
    name = (data.get('category_name') or '').strip()
    if not name:
        return jsonify({'error': 'Category Name is required.'}), 400
    remark = (data.get('remark') or '').strip()
    now = get_now_str()
    conn = get_db()
    try:
        existing = conn.execute(
            'SELECT id FROM categories WHERE LOWER(category_name) = LOWER(?)', (name,)
        ).fetchone()
        if existing:
            return jsonify({'error': 'Category Name already exists.'}), 409
        cur = conn.cursor()
        cur.execute(
            'INSERT INTO categories (category_name, remark, created_at, updated_at) VALUES (?, ?, ?, ?)',
            (name, remark, now, now)
        )
        conn.commit()
        row = conn.execute('SELECT * FROM categories WHERE id = ?', (cur.lastrowid,)).fetchone()
        return jsonify(dict(row)), 201
    finally:
        conn.close()


@app.route('/api/categories/<int:cat_id>', methods=['PUT'])
def update_category(cat_id):
    data = request.get_json(force=True) or {}
    name = (data.get('category_name') or '').strip()
    if not name:
        return jsonify({'error': 'Category Name is required.'}), 400
    remark = (data.get('remark') or '').strip()
    now = get_now_str()
    conn = get_db()
    try:
        existing = conn.execute(
            'SELECT id FROM categories WHERE LOWER(category_name) = LOWER(?) AND id != ?', (name, cat_id)
        ).fetchone()
        if existing:
            return jsonify({'error': 'Another category with this name already exists.'}), 409
        cur = conn.cursor()
        cur.execute(
            'UPDATE categories SET category_name=?, remark=?, updated_at=? WHERE id=?',
            (name, remark, now, cat_id)
        )
        if cur.rowcount == 0:
            return jsonify({'error': 'Category not found.'}), 404
        conn.commit()
        row = conn.execute('SELECT * FROM categories WHERE id = ?', (cat_id,)).fetchone()
        return jsonify(dict(row))
    finally:
        conn.close()


@app.route('/api/categories/<int:cat_id>', methods=['DELETE'])
def delete_category(cat_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('DELETE FROM categories WHERE id = ?', (cat_id,))
        if cur.rowcount == 0:
            return jsonify({'error': 'Category not found.'}), 404
        conn.commit()
        return jsonify({'message': 'Category deleted.'})
    finally:
        conn.close()


@app.route('/api/items', methods=['GET'])
def list_items():
    q = (request.args.get('q') or '').strip()
    conn = get_db()
    try:
        cur = conn.cursor()
        if q:
            like = '%' + q + '%'
            cur.execute(
                '''
                SELECT i.*, COALESCE(c.category_name, '') AS category_name
                FROM items i
                LEFT JOIN categories c ON i.category_id = c.id
                WHERE i.item_name LIKE ? OR i.remark LIKE ? OR c.category_name LIKE ?
                ORDER BY i.item_name ASC
                ''',
                (like, like, like)
            )
        else:
            cur.execute(
                '''
                SELECT i.*, COALESCE(c.category_name, '') AS category_name
                FROM items i
                LEFT JOIN categories c ON i.category_id = c.id
                ORDER BY i.item_name ASC
                '''
            )
        rows = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({'items': rows})
    finally:
        conn.close()


@app.route('/api/items', methods=['POST'])
def create_item():
    data = request.get_json(force=True, silent=True) or {}
    item_name = (data.get('item_name') or '').strip()
    if not item_name:
        return jsonify({'error': 'ItemName is required.'}), 400

    cat_val = data.get('category_id')
    category_id = int(cat_val) if cat_val not in (None, '', 0, '0') else None
    mrp = parse_float(data.get('mrp'), 0.0)
    discount = parse_float(data.get('discount'), 0.0)
    base_rate = parse_float(data.get('base_rate'), 0.0)
    remark = (data.get('remark') or '').strip()
    opening_stock = parse_float(data.get('opening_stock'), 0.0)
    now = get_now_str()

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            '''
            INSERT INTO items (item_name, category_id, mrp, discount, base_rate, remark, opening_stock, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (item_name, category_id, mrp, discount, base_rate, remark, opening_stock, now, now)
        )
        conn.commit()
        new_id = cur.lastrowid
        cur.execute('SELECT * FROM items WHERE id = ?', (new_id,))
        return jsonify({'item': row_to_dict(cur.fetchone()), 'message': 'Item saved successfully.'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'An item with this name already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/items/<int:item_id>', methods=['PUT'])
def update_item(item_id):
    data = request.get_json(force=True, silent=True) or {}
    item_name = (data.get('item_name') or '').strip()
    if not item_name:
        return jsonify({'error': 'ItemName is required.'}), 400

    cat_val = data.get('category_id')
    category_id = int(cat_val) if cat_val not in (None, '', 0, '0') else None
    cat_val = data.get('category_id')
    category_id = int(cat_val) if cat_val not in (None, '', 0, '0') else None
    mrp = parse_float(data.get('mrp'), 0.0)
    discount = parse_float(data.get('discount'), 0.0)
    base_rate = parse_float(data.get('base_rate'), 0.0)
    remark = (data.get('remark') or '').strip()
    opening_stock = parse_float(data.get('opening_stock'), 0.0)
    now = get_now_str()

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM items WHERE id = ?', (item_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Item not found.'}), 404

        cur.execute(
            '''
            UPDATE items
            SET item_name = ?, category_id = ?, mrp = ?, discount = ?, base_rate = ?, remark = ?, opening_stock = ?, updated_at = ?
            WHERE id = ?
            ''',
            (item_name, category_id, mrp, discount, base_rate, remark, opening_stock, now, item_id)
        )
        conn.commit()
        cur.execute('SELECT * FROM items WHERE id = ?', (item_id,))
        return jsonify({'item': row_to_dict(cur.fetchone()), 'message': 'Item updated successfully.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'An item with this name already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/items/<int:item_id>', methods=['DELETE'])
def delete_item(item_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM items WHERE id = ?', (item_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Item not found.'}), 404

        cur.execute('DELETE FROM items WHERE id = ?', (item_id,))
        conn.commit()
        return jsonify({'message': 'Item deleted successfully.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Cannot delete item because it is used in one or more estimates.'}), 409
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Party Master API (/api/parties)
# ---------------------------------------------------------------------------

@app.route('/api/parties', methods=['GET'])
def list_parties():
    q = (request.args.get('q') or '').strip()
    conn = get_db()
    try:
        cur = conn.cursor()
        if q:
            like = '%' + q + '%'
            cur.execute(
                '''
                SELECT * FROM parties
                WHERE party_name LIKE ? OR city LIKE ? OR mobile_no LIKE ? OR remark LIKE ?
                ORDER BY party_name ASC
                ''',
                (like, like, like, like)
            )
        else:
            cur.execute('SELECT * FROM parties ORDER BY party_name ASC')
        rows = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({'parties': rows})
    finally:
        conn.close()


@app.route('/api/parties', methods=['POST'])
def create_party():
    data = request.get_json(force=True, silent=True) or {}
    party_name = (data.get('party_name') or '').strip()
    if not party_name:
        return jsonify({'error': 'PartyName is required.'}), 400

    address1 = (data.get('address1') or '').strip()
    address2 = (data.get('address2') or '').strip()
    city = (data.get('city') or '').strip()
    mobile_no = (data.get('mobile_no') or '').strip()
    remark = (data.get('remark') or '').strip()
    now = get_now_str()

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            '''
            INSERT INTO parties (party_name, address1, address2, city, mobile_no, remark, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (party_name, address1, address2, city, mobile_no, remark, now, now)
        )
        conn.commit()
        new_id = cur.lastrowid
        cur.execute('SELECT * FROM parties WHERE id = ?', (new_id,))
        return jsonify({'party': row_to_dict(cur.fetchone()), 'message': 'Party saved successfully.'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'A party with this name already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/parties/<int:party_id>', methods=['PUT'])
def update_party(party_id):
    data = request.get_json(force=True, silent=True) or {}
    party_name = (data.get('party_name') or '').strip()
    if not party_name:
        return jsonify({'error': 'PartyName is required.'}), 400

    address1 = (data.get('address1') or '').strip()
    address2 = (data.get('address2') or '').strip()
    city = (data.get('city') or '').strip()
    mobile_no = (data.get('mobile_no') or '').strip()
    remark = (data.get('remark') or '').strip()
    now = get_now_str()

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM parties WHERE id = ?', (party_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Party not found.'}), 404

        cur.execute(
            '''
            UPDATE parties
            SET party_name = ?, address1 = ?, address2 = ?, city = ?, mobile_no = ?, remark = ?, updated_at = ?
            WHERE id = ?
            ''',
            (party_name, address1, address2, city, mobile_no, remark, now, party_id)
        )
        conn.commit()
        cur.execute('SELECT * FROM parties WHERE id = ?', (party_id,))
        return jsonify({'party': row_to_dict(cur.fetchone()), 'message': 'Party updated successfully.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'A party with this name already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/parties/<int:party_id>', methods=['DELETE'])
def delete_party(party_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM parties WHERE id = ?', (party_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Party not found.'}), 404

        cur.execute('DELETE FROM parties WHERE id = ?', (party_id,))
        conn.commit()
        return jsonify({'message': 'Party deleted successfully.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Cannot delete party because it is used in one or more estimates.'}), 409
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Estimate API (/api/estimates)
# ---------------------------------------------------------------------------

def generate_next_estimate_no(cur):
    """Generate next sequential ENo. like 1, 2, 3."""
    cur.execute('SELECT id FROM estimates ORDER BY id DESC LIMIT 1')
    row = cur.fetchone()
    next_num = (row['id'] + 1) if row else 1
    while True:
        candidate = str(next_num)
        cur.execute('SELECT id FROM estimates WHERE e_no = ?', (candidate,))
        if cur.fetchone() is None:
            return candidate
        next_num += 1


@app.route('/api/estimates/by-no/<path:e_no>', methods=['GET'])
def get_estimate_by_no(e_no):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT * FROM estimates WHERE LOWER(e_no) = LOWER(?)', (e_no.strip(),))
        est = cur.fetchone()
        if est is None:
            return jsonify({'error': 'Estimate not found.'}), 404
        cur.execute('SELECT * FROM estimate_items WHERE estimate_id = ? ORDER BY s_no ASC', (est['id'],))
        items = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({'estimate': row_to_dict(est), 'items': items})
    finally:
        conn.close()


@app.route('/api/estimates/next-no', methods=['GET'])
def get_next_estimate_no():
    conn = get_db()
    try:
        cur = conn.cursor()
        return jsonify({'e_no': generate_next_estimate_no(cur)})
    finally:
        conn.close()


@app.route('/api/estimates', methods=['GET'])
def list_estimates():
    q = (request.args.get('q') or '').strip()
    conn = get_db()
    try:
        cur = conn.cursor()
        if q:
            like = '%' + q + '%'
            cur.execute(
                '''
                SELECT * FROM estimates
                WHERE e_no LIKE ? OR party_name LIKE ? OR e_date LIKE ? OR city LIKE ?
                ORDER BY id DESC
                ''',
                (like, like, like, like)
            )
        else:
            cur.execute('SELECT * FROM estimates ORDER BY id DESC')
        rows = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({'estimates': rows})
    finally:
        conn.close()


@app.route('/api/estimates/<int:est_id>', methods=['GET'])
def get_estimate(est_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT * FROM estimates WHERE id = ?', (est_id,))
        est = cur.fetchone()
        if est is None:
            return jsonify({'error': 'Estimate not found.'}), 404
        cur.execute('SELECT * FROM estimate_items WHERE estimate_id = ? ORDER BY s_no ASC', (est_id,))
        items = [row_to_dict(r) for r in cur.fetchall()]
        result = row_to_dict(est)
        result['items'] = items
        return jsonify({'estimate': result})
    finally:
        conn.close()


def validate_estimate_payload(data, cur):
    """Validate estimate header and line items, returning (cleaned_header, cleaned_items, error_msg)."""
    e_no = (data.get('e_no') or '').strip()
    e_date = (data.get('e_date') or '').strip()
    party_id = parse_int(data.get('party_id'), 0)
    if not e_no:
        return None, None, 'ENo. is required.'
    if not e_date:
        return None, None, 'E Date is required.'
    if party_id <= 0:
        return None, None, 'Please select a valid Party from Party Master.'

    cur.execute('SELECT * FROM parties WHERE id = ?', (party_id,))
    party = cur.fetchone()
    if party is None:
        return None, None, 'Selected Party does not exist.'

    raw_items = data.get('items') or []
    cleaned_items = []
    total_amount = 0.0
    for idx, line in enumerate(raw_items, 1):
        item_id = parse_int(line.get('item_id'), 0)
        if item_id <= 0:
            continue
        cur.execute('SELECT id, item_name FROM items WHERE id = ?', (item_id,))
        db_item = cur.fetchone()
        if db_item is None:
            return None, None, 'Line %d: Selected Item does not exist.' % idx

        qty = parse_float(line.get('qty'), 0.0)
        mrp = parse_float(line.get('mrp'), 0.0)
        disc = parse_float(line.get('disc'), 0.0)
        base_rate = parse_float(line.get('base_rate'), 0.0)
        amount = round(qty * base_rate, 2)
        total_amount += amount
        cleaned_items.append({
            's_no': len(cleaned_items) + 1,
            'item_id': db_item['id'],
            'item_name': db_item['item_name'],
            'qty': qty,
            'mrp': mrp,
            'disc': disc,
            'base_rate': base_rate,
            'amount': amount
        })

    if not cleaned_items:
        return None, None, 'Please add at least one valid item line.'

    total_amount = round(total_amount, 2)
    adj_amount = round(parse_float(data.get('adj_amount'), 0.0), 2)
    net_amount = round(total_amount + adj_amount, 2)
    remark = (data.get('remark') or '').strip()

    header = {
        'e_no': e_no,
        'e_date': e_date,
        'party_id': party['id'],
        'party_name': party['party_name'],
        'address1': (data.get('address1') if data.get('address1') is not None else party['address1']).strip(),
        'address2': (data.get('address2') if data.get('address2') is not None else party['address2']).strip(),
        'city': (data.get('city') if data.get('city') is not None else party['city']).strip(),
        'mobile_no': (data.get('mobile_no') if data.get('mobile_no') is not None else party['mobile_no']).strip(),
        'total_amount': total_amount,
        'adj_amount': adj_amount,
        'net_amount': net_amount,
        'remark': remark
    }
    return header, cleaned_items, None


@app.route('/api/estimates', methods=['POST'])
def create_estimate():
    data = request.get_json(force=True, silent=True) or {}
    conn = get_db()
    try:
        cur = conn.cursor()
        header, items, err = validate_estimate_payload(data, cur)
        if err:
            return jsonify({'error': err}), 400

        now = get_now_str()
        cur.execute(
            '''
            INSERT INTO estimates (
                e_no, e_date, party_id, party_name, address1, address2, city, mobile_no,
                total_amount, adj_amount, net_amount, remark, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (
                header['e_no'], header['e_date'], header['party_id'], header['party_name'],
                header['address1'], header['address2'], header['city'], header['mobile_no'],
                header['total_amount'], header['adj_amount'], header['net_amount'],
                header['remark'], now, now
            )
        )
        est_id = cur.lastrowid
        for it in items:
            cur.execute(
                '''
                INSERT INTO estimate_items (estimate_id, s_no, item_id, item_name, qty, mrp, disc, base_rate, amount)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    est_id, it['s_no'], it['item_id'], it['item_name'],
                    it['qty'], it['mrp'], it['disc'], it['base_rate'], it['amount']
                )
            )
        conn.commit()
        cur.execute('SELECT * FROM estimates WHERE id = ?', (est_id,))
        res = row_to_dict(cur.fetchone())
        res['items'] = items
        return jsonify({'estimate': res, 'message': 'Estimate saved successfully.'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Estimate number (ENo.) already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/estimates/<int:est_id>', methods=['PUT'])
def update_estimate(est_id):
    data = request.get_json(force=True, silent=True) or {}
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM estimates WHERE id = ?', (est_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Estimate not found.'}), 404

        header, items, err = validate_estimate_payload(data, cur)
        if err:
            return jsonify({'error': err}), 400

        now = get_now_str()
        cur.execute(
            '''
            UPDATE estimates
            SET e_no = ?, e_date = ?, party_id = ?, party_name = ?,
                address1 = ?, address2 = ?, city = ?, mobile_no = ?,
                total_amount = ?, adj_amount = ?, net_amount = ?, remark = ?, updated_at = ?
            WHERE id = ?
            ''',
            (
                header['e_no'], header['e_date'], header['party_id'], header['party_name'],
                header['address1'], header['address2'], header['city'], header['mobile_no'],
                header['total_amount'], header['adj_amount'], header['net_amount'],
                header['remark'], now, est_id
            )
        )
        cur.execute('DELETE FROM estimate_items WHERE estimate_id = ?', (est_id,))
        for it in items:
            cur.execute(
                '''
                INSERT INTO estimate_items (estimate_id, s_no, item_id, item_name, qty, mrp, disc, base_rate, amount)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    est_id, it['s_no'], it['item_id'], it['item_name'],
                    it['qty'], it['mrp'], it['disc'], it['base_rate'], it['amount']
                )
            )
        conn.commit()
        cur.execute('SELECT * FROM estimates WHERE id = ?', (est_id,))
        res = row_to_dict(cur.fetchone())
        res['items'] = items
        return jsonify({'estimate': res, 'message': 'Estimate updated successfully.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Estimate number (ENo.) already exists.'}), 409
    finally:
        conn.close()


@app.route('/api/estimates/<int:est_id>', methods=['DELETE'])
def delete_estimate(est_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT id FROM estimates WHERE id = ?', (est_id,))
        if cur.fetchone() is None:
            return jsonify({'error': 'Estimate not found.'}), 404

        cur.execute('DELETE FROM estimates WHERE id = ?', (est_id,))
        conn.commit()
        return jsonify({'message': 'Estimate deleted successfully.'})
    finally:
        conn.close()


def open_browser():
    """Open default web browser to the local server URL."""
    webbrowser.open('http://127.0.0.1:8766')


@app.route('/api/estimates/<int:est_id>/pdf', methods=['GET'])
def print_estimate_pdf(est_id):
    from flask import send_file
    from pdf_service import generate_estimate_pdf
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('SELECT * FROM estimates WHERE id = ?', (est_id,))
        est = cur.fetchone()
        if est is None:
            return jsonify({'error': 'Estimate not found.'}), 404
        cur.execute('SELECT * FROM estimate_items WHERE estimate_id = ? ORDER BY s_no ASC', (est_id,))
        items = [row_to_dict(r) for r in cur.fetchall()]
        pdf_path = generate_estimate_pdf(row_to_dict(est), items)
        return send_file(pdf_path, mimetype='application/pdf')
    finally:
        conn.close()


if __name__ == '__main__':
    from pdf_service import REPORTS_DIR
    if not os.path.exists(REPORTS_DIR):
        os.makedirs(REPORTS_DIR)
    if '--no-browser' not in sys.argv:
        threading.Timer(1.0, open_browser).start()
    app.run(host='127.0.0.1', port=8766, debug=False)

