import re
def parse_objects(path='umoria/src/data_treasure.cpp'):
    s=open(path).read()
    s=s[s.index('game_objects[MAX_OBJECTS_IN_GAME] = {'):s.index('special_item_names')]
    out=[]
    for m in re.finditer(r'^\s*\{"((?:[^"\\]|\\.)*)",\s*(0x[0-9A-Fa-f]+L?|\d+),\s*(\w+),\s*\'((?:[^\'\\]|\\.)+)\',\s*(-?\d+),\s*(-?\d+),\s*(\d+)',s,re.M):
        out.append(dict(name=m.group(1),tval=m.group(3),sub=int(m.group(7))))
    return out
TV={}
for l in open('umoria/src/treasure.h'):
    m=re.match(r'constexpr uint8_t (TV_\w+) = (\d+);',l)
    if m: TV[m.group(1)]=int(m.group(2))
