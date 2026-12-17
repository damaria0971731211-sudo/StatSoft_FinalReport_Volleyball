import zipfile,shutil,re,sys
src=sys.argv[1]; tmp=src+'.tmp'
zin=zipfile.ZipFile(src); zout=zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED)
for it in zin.infolist():
    if it.filename.endswith('/'): continue
    d=zin.read(it.filename)
    if re.match(r'ppt/theme/theme\d+\.xml',it.filename):
        t=d.decode()
        t=t.replace('<a:ea typeface=""/>','<a:ea typeface="Microsoft JhengHei"/>')
        t=re.sub(r'<a:font script="Hant" typeface="[^"]*"/>','<a:font script="Hant" typeface="Microsoft JhengHei"/>',t)
        d=t.encode()
    zout.writestr(it.filename,d)
zout.close(); shutil.move(tmp,src)
