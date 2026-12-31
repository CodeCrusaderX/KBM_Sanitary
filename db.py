# -*- coding: utf-8 -*-
import os
import sys
import sqlite3
from datetime import datetime

if getattr(sys, 'frozen', False):
    BASE_DIR = os.path.dirname(sys.executable)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_DIR = os.path.join(BASE_DIR, 'Database')
DB_PATH = os.path.join(DB_DIR, 'kbm_sanitary.db')


def get_now_str():
    """Return current timestamp as ISO-like string."""
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')


def get_db():
    """Open a SQLite connection with foreign keys enabled and Row factory."""
    if not os.path.exists(DB_DIR):
        os.makedirs(DB_DIR)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    return conn


def init_db():
    """Create tables if they do not exist."""
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute('''
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                remark TEXT NOT NULL DEFAULT '',
                created_at TEXT,
                updated_at TEXT
            )
        ''')
        cur.execute('''
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                category_id INTEGER,
                mrp REAL NOT NULL DEFAULT 0.00,
                discount REAL NOT NULL DEFAULT 0.00,
                base_rate REAL NOT NULL DEFAULT 0.00,
                remark TEXT NOT NULL DEFAULT '',
                opening_stock REAL NOT NULL DEFAULT 0.000,
                created_at TEXT,
                updated_at TEXT,
                FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
            )
        ''')
        cols = [r[1] for r in cur.execute('PRAGMA table_info(items)').fetchall()]
        if 'category_id' not in cols:
            cur.execute('ALTER TABLE items ADD COLUMN category_id INTEGER')
        cur.execute('''
            CREATE TABLE IF NOT EXISTS parties (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                party_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                address1 TEXT NOT NULL DEFAULT '',
                address2 TEXT NOT NULL DEFAULT '',
                city TEXT NOT NULL DEFAULT '',
                mobile_no TEXT NOT NULL DEFAULT '',
                remark TEXT NOT NULL DEFAULT '',
                created_at TEXT,
                updated_at TEXT
            )
        ''')
        cur.execute('''
            CREATE TABLE IF NOT EXISTS estimates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                e_no TEXT NOT NULL UNIQUE,
                e_date TEXT NOT NULL,
                party_id INTEGER NOT NULL,
                party_name TEXT NOT NULL,
                address1 TEXT NOT NULL DEFAULT '',
                address2 TEXT NOT NULL DEFAULT '',
                city TEXT NOT NULL DEFAULT '',
                mobile_no TEXT NOT NULL DEFAULT '',
                total_amount REAL NOT NULL DEFAULT 0.00,
                adj_amount REAL NOT NULL DEFAULT 0.00,
                net_amount REAL NOT NULL DEFAULT 0.00,
                remark TEXT NOT NULL DEFAULT '',
                created_at TEXT,
                updated_at TEXT,
                FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE RESTRICT
            )
        ''')
        cur.execute('''
            CREATE TABLE IF NOT EXISTS estimate_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                estimate_id INTEGER NOT NULL,
                s_no INTEGER NOT NULL,
                item_id INTEGER NOT NULL,
                item_name TEXT NOT NULL,
                qty REAL NOT NULL DEFAULT 0.000,
                mrp REAL NOT NULL DEFAULT 0.00,
                disc REAL NOT NULL DEFAULT 0.00,
                base_rate REAL NOT NULL DEFAULT 0.00,
                amount REAL NOT NULL DEFAULT 0.00,
                FOREIGN KEY (estimate_id) REFERENCES estimates(id) ON DELETE CASCADE,
                FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE RESTRICT
            )
        ''')
        conn.commit()
    finally:
        conn.close()


def row_to_dict(row):
    """Convert sqlite3.Row to a plain dict."""
    if row is None:
        return None
    d = {}
    for key in row.keys():
        d[key] = row[key]
    return d
