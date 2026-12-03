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
import html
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
    print("ok")
