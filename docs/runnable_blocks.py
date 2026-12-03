"""Marks the code blocks a reader can run on their board.

The `jython` tag is on every block that wants Jumperless syntax colors, and a lot
of those are menu text, terminal output, config lines and REPL transcripts. A
block gets `data-jl-runnable` (and with it the "Run this on your Jumperless"
button, see jumperless-run.js) only if it parses as Python and does something.

To keep a button off a block that would pass, give the fence a class:

    ```{.jython .no-run}
    machine.reset()
    ```
"""

import ast
import hashlib
import html
import json
import os
import re

BLOCK = re.compile(
    r'<div class="([^"]*\blanguage-jython\b[^"]*)"><pre><span></span><code>(.*?)</code></pre></div>',
    re.S,
)
TAG = re.compile(r"<[^>]+>")


def runnable(source):
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError):
        return False
    # A bare value parses too ("440", a printed list, "OLED > Show in Term > On").
    # A script calls, assigns, loops, imports or defines something.
    return any(
        not isinstance(node, ast.Expr) or any(isinstance(n, ast.Call) for n in ast.walk(node))
        for node in tree.body
    )


def mark(page_html):
    def one(m):
        classes, code = m.group(1).split(), html.unescape(TAG.sub("", m.group(2)))
        if "no-run" in classes or not runnable(code):
            return m.group(0)
        return m.group(0).replace("<div ", "<div data-jl-runnable ", 1)

    return BLOCK.sub(one, page_html)


def on_page_content(page_html, page, **kwargs):
    if page.file.src_uri.startswith("badge-"):  # another board's docs
        return page_html
    return mark(page_html)


# The names the docs' own lexer colours (lexers/jumperless_lexer.py, rebuilt from the API reference
# on every build), as {Pygments css class: [names]}, for jumperless-run.js to colour a block with
# once it has been edited. A name is listed once, under the class the lexer would give it.
LEXER_SETS = (
    ("JUMPERLESS_FUNCTIONS", "nf nf-Jumperless"),
    ("BADGE_FUNCTIONS", "nf nf-Jumperless"),
    ("JUMPERLESS_CONSTANTS", "no no-Jumperless"),
    ("BADGE_CONSTANTS", "no no-Jumperless"),
    ("JFS_FUNCTIONS", "nf nf-JFS"),
    ("JFS_CONSTANTS", "no no-JFS"),
    ("HARDWARE_CONSTANTS", "no no-Hardware"),
)


def words():
    with open(os.path.join(HERE, "lexers", "jumperless_lexer.py")) as f:
        tree = ast.parse(f.read())
    sets = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Set) and isinstance(node.targets[0], ast.Name):
            sets[node.targets[0].id] = [e.value for e in node.value.elts if isinstance(e, ast.Constant)]
    seen, out = set(), {}
    for name, css in LEXER_SETS:
        for word in sorted(sets.get(name, [])):
            if word not in seen:
                seen.add(word)
                out.setdefault(css, []).append(word)
    return out


# The site's CDN and every browser keep jumperless-run.js and .css for half an hour, so after a
# push a page could get the new one of the two with the old one of the other. Their URLs carry a
# stamp made from both files: it changes when either does, and they always change together.
HERE = os.path.dirname(os.path.abspath(__file__))
STAMPED = re.compile(r'(jumperless-run\.(?:js|css))(?=")')


def stamp():
    digest = hashlib.sha1()
    for name in ("jumperless-run.js", "jumperless-run.css"):
        with open(os.path.join(HERE, name), "rb") as f:
            digest.update(f.read())
    return digest.hexdigest()[:10]


def on_post_page(output, page, **kwargs):
    output = STAMPED.sub(lambda m: m.group(1) + "?v=" + stamp(), output)
    if "data-jl-runnable" in output:
        # Blocks that can be edited: the page colours what is typed in them and needs the names.
        # At the end of the body and not in the page's content, which is what search indexes.
        names = '<script type="application/json" id="jl-words">%s</script>\n' % json.dumps(words(), separators=(",", ":"))
        output = output.replace("</body>", names + "</body>", 1)
    return output


if __name__ == "__main__":
    assert runnable("gpio_set_dir(1, OUTPUT)\nwhile True:\n    gpio_set(1, HIGH)\n")
    assert runnable("total, used, free = jfs.info()")
    assert runnable('"""docstring"""\nimport jumperless as j\nj.oled_print("hi")')
    assert not runnable("440")
    assert not runnable("['config.txt', 'slots/', 'python_scripts/']")
    assert not runnable("OLED > Show in Term > On")
    assert not runnable("`[top_oled] connect_on_boot = 0;")
    assert not runnable(">>> mem_report()")
    assert not runnable("Rails             Top / Bottom / Both, then a voltage")
    block = '<div class="language-jython highlight"><pre><span></span><code>%s\n</code></pre></div>'
    assert "data-jl-runnable" in mark(block % '<span class="nf">connect</span><span class="p">(</span>1, 5<span class="p">)</span>')
    assert "data-jl-runnable" not in mark(block % "&gt; connect(1, 5)")
    assert "data-jl-runnable" not in mark(block.replace("language-jython", "no-run language-jython") % "connect(1, 5)")
    page = '<link href="../jumperless-run.css" rel="stylesheet" /><script src="../jumperless-run.js"></script>'
    names = words()
    assert "gpio_set" in names["nf nf-Jumperless"] and "OUTPUT" in names["no no-Jumperless"] and "exists" in names["nf nf-JFS"]
    assert sum(len(v) for v in names.values()) == len({w for v in names.values() for w in v}), "a name is listed once"
    stamped = on_post_page(page, None)
    assert stamped == page.replace('.css"', '.css?v=%s"' % stamp()).replace('.js"', '.js?v=%s"' % stamp()) and len(stamp()) == 10
    with_blocks = on_post_page("<body><div data-jl-runnable></div></body>", None)
    assert with_blocks.count('id="jl-words"') == 1 and with_blocks.endswith("</script>\n</body>") and "jl-words" not in stamped
    print("ok")
