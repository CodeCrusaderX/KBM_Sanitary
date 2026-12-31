# -*- mode: python -*-
# PyInstaller 3.x spec file for KBM_Sanitary (Windows XP / 7 / 10 / 11)

block_cipher = None

a = Analysis(
    ['app.py'],
    pathex=['.'],
    binaries=[],
    datas=[
        ('templates', 'templates'),
        ('static', 'static'),
    ],
    hiddenimports=[
        'sqlite3', 'flask', 'werkzeug', 'jinja2', 'itsdangerous',
        'markupsafe', 'click', 'fpdf', 'db', 'pdf_service'
    ],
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
    console=True
)
