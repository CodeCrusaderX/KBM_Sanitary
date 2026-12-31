# -*- mode: python -*-
# PyInstaller spec file for KBM_Sanitary (Windows XP / 7 / 10 / 11)
from PyInstaller.utils.hooks import collect_all

block_cipher = None

datas = [('templates', 'templates'), ('static', 'static')]
binaries = []
hiddenimports = ['sqlite3', 'db', 'pdf_service']

for pkg in ('flask', 'werkzeug', 'jinja2', 'itsdangerous', 'markupsafe', 'click', 'fpdf'):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

a = Analysis(
    ['app.py'],
    pathex=['.'],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    name='KBM_Sanitary',
    debug=False,
    strip=False,
    upx=False,
    console=False
)
