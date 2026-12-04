import json, re, difflib
from objects import parse_objects, TV
import os
S=os.environ.get('SPRITES','build/sprites/').rstrip('/')+'/'
def labels(n):
    m=json.load(open(S+n+'/manifest.json'))
    return [ (e or {}).get('label') or '' for e in m]
def clean(t):
    t=re.sub(r"[^A-Za-z0-9'/\- ()*]"," ",t)
    words=[w for w in t.split() if (len(w)>1 or w in ('I','II','A')) and not re.fullmatch(r'[A-Z][a-z]?',w) or w.lower() in ('of','to')]
    return ' '.join(words).lower()
manual={
 'melee1':['Broken Sword','Broken Dagger','Dagger (Misericorde)','Dagger (Stiletto)','Hands','Wooden Club','Dagger (Bodkin)','Dagger (Main Gauche)',"Cat-o'-Nine-Tails",'Javelin','Rapier','Thrusting Sword (Bilbo)','Sabre','Small Sword','Spear','Thrusting Sword (Baselard)','War Hammer','Mace','Backsword'],
 'melee2':['Cutlass','Awl-Pike','Broadsword','Lance','Morningstar','Lucerne Hammer','Flail','Longsword','Battle Axe (European)','Bastard Sword','Beaked Axe','Lead-Filled Mace','Pike','Broad Axe','Fauchard','Katana','Ball and Chain','Glaive','Halberd','Battle Axe (Balestarius)','Two-Handed Sword (Claymore)','Foil','Two-Handed Sword (Espadon)',"Executioner's Sword",'Two-Handed Great Flail','Two-Handed Sword (Flamberge)','Two-Handed Sword (No-Dachi)','Two-Handed Sword (Zweihander)'],
 'wand':['Confuse Monster','Haste Monster','Heal Monster','Light','Magic Missile','Slow Monster','Wonder','Stinking Cloud','Sleep Monster','Stone-to-Mud','Trap/Door Destruction','Lightning Bolts','Clone Monster','Disarming','Frost Bolts','Polymorph','Teleport Away','Wall Building','Fire Bolts','Lightning Balls','Cold Balls','Acid Balls','Drain Life','Fire Balls'],
 'staff':['Cure Light Wounds','Darkness','Detect Invisible','Light','Object Location','Treasure Location','Door/Stair Location','Haste Monsters','Sleep Monsters','Slow Monsters','Summoning','Trap Location','Detect Evil','Starlight','Teleportation','Curing','Earthquakes','Slowness','Speed','Mass Polymorph','Remove Curse','Dispel Evil','*Destruction*'],
 'scarpe':['Soft Leather Shoes','Soft Leather Boots','Hard Leather Shoes','Hard Leather Boots'],
 'scudi':['Small Leather Shield','Medium Leather Shield','Large Leather Shield','Small Metal Shield','Medium Metal Shield','Large Metal Shield'],
 'picconi':['Shovel','Pick','Gnomish Shovel','Orcish Pick','Dwarven Shovel','Dwarven Pick'],
 'missile':['Rounded Pebble','Sling','Arrow','Bolt','Iron Shot','Short Bow','Long Bow','Light Crossbow','Heavy Crossbow','Composite Bow'],
 'gemme':['copper','silver','garnets','gold','opals','sapphires','rubies','diamonds','emeralds','mithril'],
 'books':['Beginners-Magick','Beginners Handbook','Magick I','Words of Wisdom','Magick II','Chants and Blessings',"The Mages' Guide to Power",'Exorcisms and Dispellings'],
 'cappelli':['Soft Leather Cap','Hard Leather Cap','Metal Cap','Iron Helm','Steel Helm','Silver Crown','Golden Crown','Jewel-Encrusted Crown','Set of Leather Gloves','Set of Gauntlets'],
}
def sheetnames(n):
    if n in manual: return [x.lower() for x in manual[n]]
    out=[]
    for l in labels(n):
        c=clean(l)
        c=re.sub(r'\b(potion|scroll of|ring of|amulet of|amutet of)\b',' ',c)
        c=re.sub(r'\bagegravate\b','aggravate',c)
        c=re.sub(r'\bseeinvisible\b','see invisible',c)
        c=' '.join(c.split()); out.append(c)
    return out
groups={
 'TV_SWORD':['melee1','melee2'],'TV_HAFTED':['melee1','melee2'],'TV_POLEARM':['melee1','melee2'],
 'TV_BOW':['missile'],'TV_ARROW':['missile'],'TV_BOLT':['missile'],'TV_SLING_AMMO':['missile'],
 'TV_DIGGING':['picconi'],'TV_BOOTS':['scarpe'],'TV_HELM':['cappelli'],'TV_GLOVES':['cappelli'],
 'TV_SOFT_ARMOR':['armature'],'TV_HARD_ARMOR':['armature'],'TV_SHIELD':['scudi'],
 'TV_RING':['anelli'],'TV_AMULET':['amuleti'],'TV_SCROLL1':['scroll'],'TV_SCROLL2':['scroll'],
 'TV_POTION1':['pozioni1','pozioni2'],'TV_POTION2':['pozioni1','pozioni2'],'TV_WAND':['wand'],'TV_STAFF':['staff'],
 'TV_FOOD':['cibo'],'TV_MAGIC_BOOK':['books'],'TV_PRAYER_BOOK':['books'],'TV_GOLD':['gemme'],
}
def objname(o,i):
    n=o['name'].replace('&','').replace('~','').replace('[','').replace(']','').strip()
    n=re.sub(r'^(Pair of|some) ','',n)
    if o['tval']=='TV_FOOD' and i<=15: n='mushroom of '+n
    if o['tval']=='TV_FOOD' and 16<=i<=20: n='mold of '+n
    n=n.replace('Word-of-Recall','Word of Recall').replace('*Destruction*','destruction' if o['tval']=='TV_SCROLL2' else '*Destruction*')
    n=n.replace('Restore Constitution','Restore Const') if o['tval']=='TV_FOOD' else n
    n=n.replace('(FIRE)','(Fire)').replace('(ACID)','(Acid)').replace('(COLD)','(Cold)')
    return n.lower()
objs=parse_objects()
res={}; miss=[]
cache={n:sheetnames(n) for g in groups.values() for n in g}
fix={('cibo',0):'pint of fine wine',('cibo',10):'mushroom of poison',('cibo',22):'mold of poison',('cibo',25):'mold of cure poison',('anelli',29):'speed',('anelli',0):'aggravate monster',('amuleti',3):'adornment',('cibo',24):'mold of hallucination',('pozioni1',15):'poison',('pozioni1',1):'confusion',('pozioni1',3):'sleep',('pozioni1',4):'water',('pozioni1',5):'apple juice',('pozioni1',11):'resist heat',('pozioni1',2):'salt water',('pozioni1',7):'cure light wounds',('scroll',36):'*enchant armor*',('scroll',37):'*enchant weapon*'}
for (n,j),v in fix.items(): cache[n][j]=v
for i,o in enumerate(objs):
    g=groups.get(o['tval'])
    if not g: continue
    key='%d:%d'%(TV[o['tval']],o['sub'])
    name=objname(o,i)
    best=(0,None)
    for n in g:
        for j,l in enumerate(cache[n]):
            r=difflib.SequenceMatcher(None,name,l).ratio()
            if l==name: r=2
            elif l.endswith(' '+name): r=1.5
            if r>best[0]: best=(r,(n,j,l))
    if best[0]<0.72: miss.append((i,key,name,best)); continue
    if key in res and res[key][:2]!=list(best[1][:2]): pass
    res.setdefault(key,[best[1][0],best[1][1]])
    if best[0]<0.9: print('weak',i,name,'->',best[1][2],round(best[0],2))
for m in miss: print('MISS',m)
json.dump(res,open(os.path.join(os.environ.get('SPRITES','build/sprites/'),'itemmap.json'),'w'))
print(len(res))
if __name__=='__main__':
    for i,ob in enumerate(objs):
        k='%d:%d'%(TV[ob['tval']],ob['sub'])
        if k in res and ob['tval'] in ('TV_POTION1','TV_POTION2','TV_SCROLL1','TV_SCROLL2','TV_FOOD','TV_RING'):
            sh,j=res[k]; print(ob['name'],'=>',cache[sh][j], end=' ;; ')
