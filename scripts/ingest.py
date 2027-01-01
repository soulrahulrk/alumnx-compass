import pymupdf as pdf, json,re
from pathlib import Path
doc=pdf.open(Path.home()/'Downloads'/'Alumnx-AI-Labs-Overview.pdf')
result=[]
for p in list(doc)[1:]:
 s=p.get_text().replace('\u200b','').split('Company and Program Overview')[-1].split('alumnx.com ·')[0]
 lines=[l.strip() for l in s.splitlines() if l.strip()]
 result.append('\n'.join(lines))
Path('lib/overview.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
print([len(s) for s in result])
