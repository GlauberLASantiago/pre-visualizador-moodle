"""Prepara o mostruário no runner do Pages. Só retira MBZ antes publicados pelo catálogo."""
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import zipfile


def catalog(text):
    match = re.fullmatch(r'\s*const\s+edutecCatalog\s*=\s*(\{.*\})\s*;?\s*', text, re.S)
    if not match:
        raise ValueError('Formato inesperado de cursos.js')
    entries = json.loads(match[1])
    result = {}
    for slug, entry in entries.items():
        name = entry['file']
        key = str(entry.get('numero', slug))
        if (not re.fullmatch(r'[\w .()-]+\.mbz', name, re.I) or key in result
                or name in result.values()):
            raise ValueError('Arquivo ou componente inválido ou repetido: ' + name)
        result[key] = name
    if not result:
        raise ValueError('Catálogo vazio')
    return result


def validate(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError('Backup ausente ou inválido: ' + str(path))
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as z:
            if z.testzip() is not None:
                raise ValueError('ZIP corrompido: ' + path.name)
            names = z.namelist()
    else:
        with tarfile.open(path, 'r:*') as t:
            names = t.getnames()
    if not {'moodle_backup.xml', 'course/course.xml'}.issubset(names):
        raise ValueError('Estrutura Moodle ausente: ' + path.name)


def prepare(folder, previous, current):
    for name in current.values():
        validate(folder / name)
    keep = set(current.values())
    remove = []
    for key, old in previous.items():
        new = current.get(key)
        if not new or old in keep or not (folder / old).is_file():
            continue
        versions = [re.search(r'_V(\d+)\.mbz$', name, re.I) for name in (old, new)]
        if all(versions) and int(versions[1][1]) <= int(versions[0][1]):
            raise ValueError('Confira a sequência de versões: ' + old + ' → ' + new)
        if (folder / old).is_symlink():
            raise ValueError('O arquivo anterior é um link simbólico')
        print(old, '→', new)
        remove.append(old)
    return remove


def main():
    if os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ['GITHUB_REF'] != 'refs/heads/main':
        raise SystemExit('Execute apenas na publicação da main')
    folder = Path('mostruario')
    current = catalog((folder / 'cursos.js').read_text('utf-8-sig'))
    previous = {}
    if any(p.name not in current.values() for p in folder.glob('*.mbz')):
        repo = 'repos/' + os.environ['GITHUB_REPOSITORY']
        sha = os.environ['GITHUB_SHA']
        history = json.loads(subprocess.check_output([
            'gh', 'api', repo + '/commits?sha=' + sha + '&path=mostruario/cursos.js&per_page=2']))
        if len(history) == 2:
            previous = catalog(subprocess.check_output([
                'gh', 'api', '-H', 'Accept: application/vnd.github.raw+json',
                repo + '/contents/mostruario/cursos.js?ref=' + history[1]['sha']
            ]).decode('utf-8-sig'))
    remove = prepare(folder, previous, current)
    for name in remove:
        (folder / name).unlink()
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf8') as output:
        print('remove=' + json.dumps(remove, ensure_ascii=True), file=output)


if __name__ == '__main__':
    main()
