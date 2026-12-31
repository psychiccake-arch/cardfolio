import json,os,sys,time,urllib.request,concurrent.futures as cf
S=sys.argv[1]; os.makedirs(S+'/img',exist_ok=True); api='https://api.tcgdex.net/v2/en/'
def get(u,n=4):
    for i in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'card-index/1'}),timeout=30).read()
        except Exception as e:
            if getattr(e,'code',0)==404: return None
            time.sleep(1.5*(i+1))
    return None
ser=[json.loads(get(api+'series/'+s['id'])) for s in json.loads(get(api+'series'))]
json.dump(ser,open(S+'/series.json','w',encoding='utf8'))
open(S+'/all.json','wb').write(get(api+'cards'))
cards=[c for c in json.load(open(S+'/all.json',encoding='utf8')) if c.get('image') and '/tcgp/' not in c['image']]
def one(c):
    p=S+'/img/'+c['id'].replace('%','_').replace('?','_').replace('!','_x')+'.webp'
    if os.path.exists(p): return 1
    b=get(c['image']+'/low.webp')
    if not b: return 0
    open(p+'.t','wb').write(b); os.replace(p+'.t',p); return 1
t=time.time(); ok=0
with cf.ThreadPoolExecutor(12) as x:
    for i,r in enumerate(x.map(one,cards)):
        ok+=r
        if i%2000==0: print(i,len(cards),ok,round(time.time()-t),flush=True)
print('done',ok,'of',len(cards),round(time.time()-t))
