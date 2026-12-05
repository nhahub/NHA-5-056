from pathlib import Path
from PIL import Image
from io import BytesIO
import zipfile, sys, hashlib, re, base64
root=Path(__file__).resolve().parent.parent
web=root/'web/public'; admin=root/'adminweb/public'
assets=['images/brand/wordmark.png','images/brand/icon.png','favicon.ico','favicon.svg','favicon-16x16.png','favicon-32x32.png','favicon-48x48.png','apple-touch-icon.png']
for p in assets:
    assert (web/p).read_bytes()==(admin/p).read_bytes(),p
    print('Shared asset SHA256',p,hashlib.sha256((web/p).read_bytes()).hexdigest())
mark=Image.open(web/assets[0]).convert('RGBA'); icon=Image.open(web/assets[1]).convert('RGBA')
assert mark.size==(228,56) and icon.size==(805,688)
for im in [mark,icon]:
    assert im.getchannel('A').getextrema()==(0,255)
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1]) as old:
        original=Image.open(BytesIO(old.read('web/public/images/brand/tabibigo-wordmark-teal.png'))).convert('RGBA')
        assert original.crop(original.getbbox()).tobytes()==mark.tobytes()
        print('Original full-wordmark pixels match exactly after transparent-padding trim')
for n in [16,32,48,180]:
    f=web/(f'favicon-{n}x{n}.png' if n!=180 else 'apple-touch-icon.png');im=Image.open(f).convert('RGBA');assert im.size==(n,n);assert im.getpixel((0,0))[3]==0
    expected=Image.new('RGBA',(n,n));item=icon.copy();item.thumbnail((round(n*.9),round(n*.9)),Image.Resampling.LANCZOS);expected.alpha_composite(item,((n-item.width)//2,(n-item.height)//2));assert expected.tobytes()==im.tobytes()
    print('Exact icon-derived transparent PNG',n,im.getbbox())
ico=Image.open(web/'favicon.ico');assert ico.ico.sizes()=={(16,16),(32,32),(48,48)}
print('ICO sizes verified',sorted(ico.ico.sizes()))
svg=(web/'favicon.svg').read_text(); encoded=re.search(r'data:image/png;base64,([^\"]+)',svg).group(1);assert Image.open(BytesIO(base64.b64decode(encoded))).convert('RGBA').tobytes()==Image.open(web/'apple-touch-icon.png').convert('RGBA').tobytes();assert 'prefers-color-scheme:dark' in svg
print('SVG embeds same icon alpha and dark-mode color rule')
for app in ['web','adminweb']:
    for p in (root/app/'src').rglob('*'):
        if p.is_file() and p.suffix in ['.js','.jsx','.ts','.tsx','.css']:
            assert not re.search(r'tabibigo-(?:t|wordmark)(?:-teal)?\.png|\bLogomark\b',p.read_text()),p
assert not (root/'web/src/app/favicon.ico').exists()
print('No retired logo references in Client/Admin source; no competing Next favicon')
print('PASS: asset checks only, no browser rendering claimed')
