# Re-encode the creator's uploaded art for the offline bundle, keeping every file's original name in the manifest.
# PNG/JPG -> WebP (lossy q88, or lossless when that is smaller; alpha kept), longest side capped at MAX px.
# WebP and MP3 are copied as they are. Usage: python -I pack-art.py <src_dir> <out_dir>
import os, sys, json
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

MAX = 2048

def one(args):
    src, out, name = args
    p = os.path.join(src, name)
    ext = name.rsplit('.', 1)[-1].lower()
    if ext in ('png', 'jpg', 'jpeg'):
        dst = os.path.join(out, name + '.webp')
        if os.path.exists(dst): return name, os.path.basename(dst), os.path.getsize(dst), None
        im = Image.open(p); im.load()
        w, h = im.size
        if max(w, h) > MAX:
            s = MAX / max(w, h); im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
        if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
        lossy = dst + '.l'; lossless = dst + '.n'
        im.save(lossy, 'WEBP', quality=88, method=5)
        small = max(im.size) <= 512
        if small:
            im.save(lossless, 'WEBP', lossless=True, method=5)
            if os.path.getsize(lossless) <= os.path.getsize(lossy) * 1.15: os.replace(lossless, dst); os.remove(lossy)
            else: os.replace(lossy, dst); os.remove(lossless)
        else: os.replace(lossy, dst)
        return name, os.path.basename(dst), os.path.getsize(dst), [w, h]
    dst = os.path.join(out, name)
    if not os.path.exists(dst):
        with open(p, 'rb') as a, open(dst, 'wb') as b: b.write(a.read())
    return name, name, os.path.getsize(dst), None

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    names = sorted(n for n in os.listdir(src) if n.startswith('value.') and not n.endswith('.pdf'))
    manifest = {}
    with ProcessPoolExecutor() as ex:
        for i, (name, file, size, dims) in enumerate(ex.map(one, [(src, out, n) for n in names], chunksize=4)):
            manifest[name] = {'file': file, 'bytes': size, **({'w': dims[0], 'h': dims[1]} if dims else {})}
            if i % 100 == 0: print(i, 'of', len(names), flush=True)
    with open(os.path.join(out, 'manifest.json'), 'w') as f: json.dump(manifest, f, indent=0, sort_keys=True)
    print('done', len(manifest), 'MB', round(sum(m['bytes'] for m in manifest.values()) / 1e6, 1))
