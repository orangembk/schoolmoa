"""Rebuild the two self-contained Apps Script releases from the shared request engine."""
from pathlib import Path
root=Path(__file__).resolve().parent.parent
marker='// Shared request engine v2'
for name in ['staff/Code.gs.txt','staff/Owner.gs.txt']:
 p=root/name
 s=p.read_text().split(marker)[0].rstrip()+'\n'
 assert 'flowView_(s,me,admin)' in s and 'flowAction_(s,me,admin,a,p)' in s
 s+=marker+'\n'+'\n'.join((root/'flow'/f).read_text() for f in ['rules.js','server.js','maintenance.js'])
 p.write_text(s)
