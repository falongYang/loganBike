"""单文件打包：src/shell.html + src/vendor/three.min.js + src/app.js → ../index.html"""
from pathlib import Path
BASE = Path(__file__).resolve().parent
shell = (BASE/'shell.html').read_text()
three = (BASE/'vendor/three.min.js').read_text()
app = (BASE/'app.js').read_text()
for name, src in [('three', three), ('app', app)]:
    assert '</script' not in src.lower(), name
out = (shell
       .replace('<!-- THREE_INLINE -->', '<script>\n'+three+'\n</script>')
       .replace('<!-- APP_INLINE -->', '<script>\n'+app+'\n</script>'))
(BASE.parent/'index.html').write_text(out)
print('built index.html:', len(out)//1024, 'KB')
