# KBM_Sanitary (KanakBuildMart Sanitary)

Billing and inventory application for the Sanitary section of KanakTraders, built with **Python + SQLite + Vanilla HTML/CSS/ES5 JS** for broad compatibility across **Windows XP, Windows 7, Windows 10, and Windows 11**.

---

## Features

### Masters (`Master ▾`)
- **Category Master**: Create, update, delete, and search/filter categories (`Category Name`, `Remark`).
- **Item Master**: Manage items (`Category`, `ItemName`, `MRP`, `Discount (%)`, auto-calculated `BaseRate = MRP * (1 - Discount / 100)`, `OpeningStock`, `Remark`).
- **Party Master**: Manage parties (`PartyName`, `Address1`, `Address2`, `City`, `Mobile No.`, `Remark`).

### Entries (`Entry`)
- **Estimate Entry**:
  - Sequential direct numbering (`1`, `2`, `3`, ...) and `Enter` on `ENo.` to load an existing estimate.
  - Real-time `Party Name` autocomplete that auto-populates `Address1`, `Address2`, `City`, and `Mobile No.`.
  - Real-time `ItemName` autocomplete in the line-items grid that auto-fills `MRP`, `Disc %`, and `BaseRate`, with live `Amount`, `Total`, `Adjustment (Adj.)`, and `Net Amount` calculations.
  - **1/4th A4 Estimate PDF Print** (`Print` button -> `Reports/Estimate_<e_no>.pdf` via `fpdf2`).
  - **Keyboard & Confirmation Workflows**: `Enter` key navigation across fields and action buttons, `+ Add Item` prompt on the last row, and `Yes/No` confirmation dialogs (with `ArrowLeft`/`ArrowRight` + `Enter`) for Save, Update, and Delete.

---

## Running Locally

```bash
pip install -r requirements.txt
python app.py
```

The server starts on `http://127.0.0.1:8766` and initializes `Database/kbm_sanitary.db` automatically.

---

## Building Windows `.exe`

- **GitHub Actions**: Every push to `main` runs `.github/workflows/build-windows.yml` on `windows-latest` and uploads `KBM_Sanitary-Windows` containing `KBM_Sanitary.exe`, `build_exe.spec`, `Database/`, and `Reports/`.
- **Local Windows (including Windows XP with Python 3.4 + PyInstaller 3.x)**: Run `build_exe.bat`.
