#!/usr/bin/env python3
"""Build a static, indexable page for every approved livery.

Usage: build_liveries.py [liveries.json]
Without a file it reads the approved liveries from Supabase with the public key in docs/js/config.js.
Writes docs/liveries/<slug>.html, docs/liveries/index.json (id -> url) and docs/sitemap-liveries.xml.
"""
import datetime, html, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
OUT = os.path.join(DOCS, "liveries")
SITE = "https://elgstudios.com"
SIM = {"msfs": "MSFS", "fs2024": "FS2024", "xplane11": "XPLANE 11", "xplane12": "XPLANE 12", "fsx": "FSX", "p3d": "P3D"}
SIM_LONG = {"msfs": "Microsoft Flight Simulator 2020", "fs2024": "Microsoft Flight Simulator 2024", "xplane11": "X-Plane 11",
            "xplane12": "X-Plane 12", "fsx": "FSX", "p3d": "Prepar3D"}
MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
e = lambda s: html.escape(str(s or ""), quote=True)


def config():
    src = open(os.path.join(DOCS, "js", "config.js"), encoding="utf-8").read()
    url = re.search(r"supabaseUrl\s*:\s*'([^']+)'", src).group(1)
    key = re.search(r"supabaseAnonKey\s*:\s*'([^']+)'", src).group(1)
    return url, key


def fetch(url, key):
    q = url + "/rest/v1/liveries?status=eq.approved&select=id,author,title,sim,aircraft,description,download_url,images,created_at&order=created_at.desc&limit=5000"
    req = urllib.request.Request(q, headers={"apikey": key, "Authorization": "Bearer " + key})
    return json.load(urllib.request.urlopen(req, timeout=30))


def slug(r):
    s = unicodedata.normalize("NFKD", r["title"]).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80].strip("-") or "livery"
    return f"{s}-{r['id'][:8]}"


def build(rows):
    url, _ = config()
    pub = lambda p: url + "/storage/v1/object/public/livery-images/" + "/".join(urllib.request.quote(x) for x in str(p).split("/"))
    tpl = open(os.path.join(DOCS, "livery.html"), encoding="utf-8").read()
    os.makedirs(OUT, exist_ok=True)
    index, keep = {}, set()
    for r in rows:
        if r.get("sim") not in SIM or not r.get("images"):
            continue
        s = slug(r); page = f"{SITE}/liveries/{s}.html"; index[r["id"]] = f"/liveries/{s}.html"; keep.add(s + ".html")
        sim, siml = SIM[r["sim"]], SIM_LONG[r["sim"]]
        d = datetime.datetime.fromisoformat(r["created_at"].replace(" ", "T").split(".")[0].split("+")[0])
        d_en, d_pt = d.strftime("%B ") + str(d.day) + d.strftime(", %Y"), f"{d.day} de {MONTHS_PT[d.month-1]} de {d.year}"
        title = f"{r['title']} · {sim} livery · ELG Studios"
        desc = (r.get("description") or "").strip().replace("\n", " ")
        meta = f"{r['title']}: free {r['aircraft']} livery for {siml} by {r['author']}. " + desc
        meta = meta[:157] + "…" if len(meta) > 160 else meta
        imgs = [pub(p) for p in r["images"]]
        ours = r["download_url"].lower().startswith("https://github.com/ericklimagalli/liveries/")
        host_en = "The file is hosted by ELG Studios on GitHub." if ours else "The file is hosted on the author’s link."
        host_pt = "O arquivo fica no GitHub da ELG Studios." if ours else "O arquivo fica no link do autor."
        ld = {"@context": "https://schema.org", "@type": "CreativeWork", "name": r["title"], "description": meta,
              "image": imgs, "author": {"@type": "Person", "name": r["author"]}, "datePublished": d.date().isoformat(),
              "url": page, "isAccessibleForFree": True, "about": f"{r['aircraft']} livery for {siml}",
              "publisher": {"@type": "Organization", "name": "ELG Studios", "url": SITE + "/"}}
        crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Liveries", "item": SITE + "/liveries.html"},
            {"@type": "ListItem", "position": 2, "name": sim, "item": SITE + "/liveries.html#" + r["sim"]},
            {"@type": "ListItem", "position": 3, "name": r["title"], "item": page}]}
        ldj = lambda o: json.dumps(o, ensure_ascii=False).replace("<", "\\u003c")
        head = (f'<base href="/">\n<title>{e(title)}</title>\n<meta name="description" content="{e(meta)}">\n'
                f'<link rel="canonical" href="{e(page)}">\n'
                f'<meta property="og:type" content="article"><meta property="og:site_name" content="ELG Studios"><meta property="og:title" content="{e(title)}">'
                f'<meta property="og:description" content="{e(meta)}"><meta property="og:url" content="{e(page)}"><meta property="og:image" content="{e(imgs[0])}">\n'
                f'<meta name="twitter:card" content="summary_large_image">\n'
                f'<script type="application/ld+json">{ldj(ld)}</script>\n<script type="application/ld+json">{ldj(crumbs)}</script>\n')
        thumbs = "".join(f'<button class="{"on" if i == 0 else ""}" data-src="{e(u)}" aria-label="{i+1}"><img src="{e(u)}" alt="" loading="lazy"></button>' for i, u in enumerate(imgs))
        body = (f'<div id="lvs"><p class="crumbs"><a href="liveries.html">Liveries</a> › <a href="liveries.html#{e(r["sim"])}">{e(sim)}</a></p>'
                f'<div class="lvd-grid"><div class="gal"><a class="gal-main" href="{e(imgs[0])}" target="_blank" rel="noopener"><img src="{e(imgs[0])}" alt="{e(r["title"])}"></a>'
                + (f'<div class="gal-th">{thumbs}</div>' if len(imgs) > 1 else "") + '</div>'
                f'<aside class="lvd-side"><h1>{e(r["title"])}</h1><dl>'
                f'<dt data-en="Simulator" data-pt="Simulador">Simulator</dt><dd>{e(siml)}</dd>'
                f'<dt data-en="Aircraft" data-pt="Aeronave">Aircraft</dt><dd>{e(r["aircraft"])}</dd>'
                f'<dt data-en="Author" data-pt="Autor">Author</dt><dd>{e(r["author"])}</dd>'
                f'<dt data-en="Published" data-pt="Publicada em">Published</dt><dd data-en="{e(d_en)}" data-pt="{e(d_pt)}">{e(d_en)}</dd>'
                f'<dt data-dl-row="{e(r["id"])}" hidden>Downloads</dt><dd data-dl-count="{e(r["id"])}" data-dl-num hidden></dd></dl>'
                f'<a class="btn primary big" data-dl="{e(r["id"])}" href="{e(r["download_url"])}" target="_blank" rel="nofollow noopener noreferrer" data-en="Download ↗" data-pt="Baixar ↗">Download ↗</a>'
                f'<p class="ext" data-en="{host_en}" data-pt="{host_pt}">{host_en}</p>'
                f'<a class="report" href="mailto:elg.studios222@gmail.com?subject={urllib.request.quote("Report livery " + r["id"])}" data-en="Report a problem" data-pt="Reportar um problema">Report a problem</a></aside></div>'
                + (f'<section class="lvd-desc"><h2 data-en="Description" data-pt="Descrição">Description</h2><p>{e(r["description"]).replace(chr(10), "<br>")}</p></section>' if r.get("description") else "")
                + '</div>')
        gal = ("<script>document.querySelectorAll('.gal-th button').forEach(function(b){b.onclick=function(){"
               "document.querySelectorAll('.gal-th button').forEach(function(x){x.classList.toggle('on',x===b)});"
               "var m=document.querySelector('.gal-main');m.href=b.dataset.src;m.querySelector('img').src=b.dataset.src}})</script>")
        out = re.sub(r"<title>.*?</title>\s*<meta name=\"description\"[^>]*>\s*<meta property=\"og:type\".*?\n<meta name=\"twitter:card\"[^>]*>\n", lambda m: head, tpl, count=1, flags=re.S)
        out = re.sub(r'<div id="lvd"[^>]*>.*?</div>', lambda m: body, out, count=1, flags=re.S)
        out = re.sub(r'<script src="js/livery.js[^"]*"></script>', lambda m: f"<script>window.ELG_DL&&ELG_DL.load('&id=eq.{r['id']}')</script>\n" + gal, out)
        out = out.replace('<a href="liveries.html" class="on" aria-current="page"', '<a href="liveries.html" class="on"')
        assert "<base href" in out and 'id="lvs"' in out, "livery.html template changed"
        with open(os.path.join(OUT, s + ".html"), "w", encoding="utf-8") as f:
            f.write(out)
    for name in os.listdir(OUT):
        if name.endswith(".html") and name not in keep:
            os.remove(os.path.join(OUT, name))
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, separators=(",", ":"), sort_keys=True)
    urls = [f"  <url><loc>{SITE}{u}</loc></url>" for u in sorted(index.values())]
    with open(os.path.join(DOCS, "sitemap-liveries.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n")
    print(f"{len(index)} livery pages, sitemap-liveries.xml updated")


if __name__ == "__main__":
    rows = json.load(open(sys.argv[1], encoding="utf-8")) if len(sys.argv) > 1 else fetch(*config())
    build(rows)
