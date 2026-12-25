from pathlib import Path
from html.parser import HTMLParser
import json,re,urllib.parse,collections,sys
root=(Path(__file__).resolve().parent.parent/'dist').resolve()
stats=collections.Counter()
missing=[]
remote=[]
refs=[]
class Page(HTMLParser):
 def __init__(self,p):
  super().__init__(convert_charrefs=True);self.p=p
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  for key in ['href','src','poster','action','data','xlink:href']:
   if key not in a or not a[key] or key=='data' and tag!='object':continue
   v=a[key]
   typ='reference' if tag=='a' else 'runtime'
   check(self.p,v,typ,tag+':'+key)
  if a.get('srcset'):
   for u in a['srcset'].split(','):check(self.p,u.strip().split()[0],'runtime',tag+':srcset')
  if a.get('style'):
   for u in css_urls(a['style']):check(self.p,u,'runtime',tag+':style')
 def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs)
def check(p,u,typ,source):
 if not u or u.startswith(('#','data:','blob:','javascript:','mailto:','tel:')):return
 u=u.strip()
 q=urllib.parse.urlsplit(u)
 path=urllib.parse.unquote(q.path)
 if q.scheme or q.netloc or u.startswith('//'):
  if q.scheme in ('http','https') or u.startswith('//'):
   stats['external_'+typ]+=1;remote.append([str(p.relative_to(root)),source,u,typ])
  return
 if not path:return
 target=(root/path.lstrip('/') if path.startswith('/') else p.parent/path).resolve()
 try:relative=str(target.relative_to(root))
 except ValueError:relative='../outside-root';target=None
 if target and target.is_dir():target=target/'index.html'
 stats['local_'+typ]+=1
 refs.append([p.relative_to(root).as_posix(),source,u,relative,typ])
 if not target or not target.is_file():missing.append([p.relative_to(root).as_posix(),source,u,relative,typ])
def css_urls(s):
 for m in re.finditer(r'url\(\s*([\'"]?)(.*?)\1\s*\)',s,re.I):
  if m[2]:yield m[2]
for f in sorted(root.rglob('*')):
 if not f.is_file():continue
 stats['files']+=1
 ext=f.suffix.lower()
 if ext=='.html':
  stats['html']+=1;s=f.read_text();Page(f).feed(s)
  for m in re.finditer(r'<style\b[^>]*>(.*?)</style\s*>',s,re.S|re.I):
   for u in css_urls(m[1]):check(f,u,'runtime','inline_css')
 elif ext=='.css':
  stats['css']+=1
  for u in css_urls(f.read_text()):check(f,u,'runtime','css')
 elif ext=='.md':
  stats['markdown']+=1
  for m in re.finditer(r'(?<!!)\[[^\]\n]*\]\(\s*([^\s)]+)',f.read_text()):
   check(f,m[1],'reference','markdown')
 elif ext=='.svg':
  stats['svg']+=1
  # only actual refs; SVG namespace is not remote resource.
  Page(f).feed(f.read_text())
 elif ext in ('.js','.cjs'):
  stats['javascript']+=1
# Every catalog entry, route/guided/handoff link, including nested data.
def catalogwalk(f,obj,field=''):
 if isinstance(obj,list):
  for v in obj:catalogwalk(f,v,field)
 elif isinstance(obj,dict):
  for k,v in obj.items():catalogwalk(f,v,k)
 elif isinstance(obj,str) and field in ('href','url','appUrl','targetHref'):
  check(f,obj,'reference','catalog:'+field)
f=root/'plaza/catalog/catalog.json'
if f.exists():catalogwalk(f,json.loads(f.read_text()))
q={'stats':dict(stats),'missing':missing,'externalRuntime':[r for r in remote if r[-1]=='runtime'],'refs':refs,'externalRefs':remote}
print(json.dumps({'stats':q['stats'],'missing':q['missing'],'externalRuntime':q['externalRuntime']},ensure_ascii=False,indent=2))
if missing or q['externalRuntime']:sys.exit(1)
