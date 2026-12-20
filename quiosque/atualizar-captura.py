#!/usr/bin/env python3
"""Atualização delimitada da captura do quiosque para uma instalação existente."""
import argparse
from contextlib import contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import stat
import sys
from tempfile import NamedTemporaryFile, mkdtemp

BASE = Path('/usr/local/lib/firefox')
BACKUPS = Path('/var/backups')
SOURCE = Path(__file__).resolve().parent
APP_ID = 'tribo-os--7a3c9e12b4f05d81a2c6e8f0914b3d22'
STORE_APPS = Path('/usr/tribo/apps')
STORE_REPO = 'tribo-os/tribo-desktop'
START = '  // BEGIN TRIBO CAPTURE\n'
END = '  // END TRIBO CAPTURE\n'
ANCHOR = '  Services.obs.addObserver(function (win) {'
MODULES = ('TriboCaptureChild.sys.mjs', 'TriboCaptureParent.sys.mjs')
PATHS = ('paje.cfg', *('tribo-capture/' + module for module in MODULES))


def digest(value):
    return hashlib.sha256(value).hexdigest() if value is not None else None


def trusted_directory(path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
        raise ValueError(f'Diretório inesperado: {path}')


def read(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return None, 0o644
    if not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
        raise ValueError(f'Arquivo inesperado: {path}')
    return path.read_bytes(), stat.S_IMODE(info.st_mode)


def verify_store_installation():
    """Use only the protected, signed package installed by the Tribo Store."""
    for directory in (STORE_APPS.parent, STORE_APPS):
        trusted_directory(directory)
    root = (STORE_APPS / APP_ID).resolve(strict=True)
    if root.parent != STORE_APPS or (root.name != APP_ID and not root.name.startswith('.versao-')):
        raise ValueError('A atualização precisa vir da instalação oficial do Tribo Desktop.')
    trusted_directory(root)
    if SOURCE != root / 'quiosque':
        raise ValueError('A atualização foi aberta fora da cópia instalada pela Loja.')
    for directory in (SOURCE, SOURCE / 'capture'):
        trusted_directory(directory)
    raw, _ = read(root / '.origem-git.json')
    if not raw:
        raise ValueError('Instale o Tribo Desktop do catálogo assinado da Loja.')
    receipt = json.loads(raw)
    if (receipt.get('id') != APP_ID or receipt.get('publicador') != 'tribo-os'
            or receipt.get('repositorio') != STORE_REPO or receipt.get('tipo') != 'sistema'):
        raise ValueError('A origem da atualização do quiosque não foi confirmada.')
    for asset in (SOURCE / 'paje-capture.cfg', *(SOURCE / 'capture' / name for name in MODULES)):
        data, _ = read(asset)
        if data is None:
            raise ValueError('Os arquivos de captura da revisão instalada estão incompletos.')


def content(current):
    proposed = (SOURCE / 'paje-capture.cfg').read_text()
    if proposed.count(START) != 1 or proposed.count(END) != 1:
        raise ValueError('A versão do Git não contém o módulo completo.')
    block = START + proposed.split(START, 1)[1].split(END, 1)[0] + END
    old = current.decode('utf-8')
    if START in old or END in old:
        if old.count(START) != 1 or old.count(END) != 1 or old.index(START) > old.index(END):
            raise ValueError('Bloco de captura existente inválido. Nenhum arquivo foi alterado.')
        previous, following = old.split(START, 1)
        old = previous + block + following.split(END, 1)[1]
    else:
        if old.count(ANCHOR) != 1:
            raise ValueError('O perfil do Firefox instalado é incompatível com esta atualização.')
        old = old.replace(ANCHOR, block + '\n' + ANCHOR, 1)
    return {PATHS[0]: old.encode(), **{relative: (SOURCE / 'capture' / module).read_bytes()
                                     for relative, module in zip(PATHS[1:], MODULES, strict=True)}}


def atomic(path, data, mode):
    if data is None:
        path.unlink(missing_ok=True)
        return
    stage = None
    try:
        with NamedTemporaryFile(dir=path.parent, prefix='.tribo-capture-', delete=False) as out:
            stage = Path(out.name)
            os.fchmod(out.fileno(), mode)
            out.write(data)
            out.flush()
            os.fsync(out.fileno())
        os.replace(stage, path)
    finally:
        if stage:
            stage.unlink(missing_ok=True)


@contextmanager
def locked():
    fd = os.open('/var/run/tribo-capture-update.lock', os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'wb') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        trusted_directory(BASE)
        folder = BASE / 'tribo-capture'
        if os.path.lexists(folder):
            trusted_directory(folder)
        yield folder


def apply(folder, verify):
    current = {name: read(BASE / name) for name in PATHS}
    if current['paje.cfg'][0] is None:
        raise ValueError('Configuração do Firefox do Tribo não encontrada.')
    new = content(current['paje.cfg'][0])
    if all(current[name][0] == new[name] for name in PATHS):
        print('O módulo de captura já está nesta versão.')
        return
    if verify:
        print('Instalação compatível. A verificação não alterou o Firefox.')
        return
    trusted_directory(BACKUPS)
    backup = Path(mkdtemp(prefix='tribo-capture-', dir=BACKUPS))
    manifest = {}
    for index, name in enumerate(PATHS):
        data, mode = current[name]
        if data is not None:
            atomic(backup / str(index), data, 0o600)
        manifest[name] = {'old': digest(data), 'new': digest(new[name]), 'mode': mode}
    atomic(backup / 'manifest.json', json.dumps(manifest).encode(), 0o600)
    print(f'Backup da atualização em {backup}.', flush=True)
    folder.mkdir(mode=0o755, exist_ok=True)
    try:
        # The profile is updated last, once both modules are available.
        for name in (*PATHS[1:], PATHS[0]):
            atomic(BASE / name, new[name], current[name][1])
    except OSError:
        restore(backup)
        raise
    print('Módulo instalado. Encerre e inicie a sessão gráfica para carregar a configuração.')


def restore(backup):
    if backup.parent != BACKUPS or not backup.name.startswith('tribo-capture-'):
        raise ValueError('Escolha o backup criado por esta atualização em /var/backups.')
    trusted_directory(backup)
    raw, _ = read(backup / 'manifest.json')
    if not raw:
        raise ValueError('O backup não contém o manifesto.')
    manifest = json.loads(raw)
    if set(manifest) != set(PATHS):
        raise ValueError('Manifesto de backup incompatível.')
    previous = {}
    for index, name in enumerate(PATHS):
        entry = manifest[name]
        data, _ = read(backup / str(index))
        current, _ = read(BASE / name)
        if digest(data) != entry['old'] or digest(current) not in (entry['old'], entry['new']):
            raise ValueError(f'{name} mudou depois da atualização. A restauração foi interrompida.')
        mode = entry['mode']
        if not isinstance(mode, int) or not 0 <= mode <= 0o777 or mode & 0o022:
            raise ValueError('Permissões do backup inválidas.')
        previous[name] = (data, mode)
    for name in PATHS:
        data, mode = previous[name]
        atomic(BASE / name, data, mode)
    print('Configuração anterior restaurada.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--aplicar', action='store_true')
    mode.add_argument('--aplicar-pela-loja', action='store_true')
    mode.add_argument('--restaurar', type=Path, metavar='BACKUP')
    args = parser.parse_args()
    if not sys.platform.startswith('freebsd') or os.geteuid() != 0:
        parser.error('Execute na instalação do Tribo OS com uma conta administrativa.')
    try:
        if args.aplicar_pela_loja:
            verify_store_installation()
        with locked() as folder:
            if args.restaurar:
                restore(args.restaurar)
            else:
                apply(folder, verify=not (args.aplicar or args.aplicar_pela_loja))
    except (OSError, ValueError, KeyError, UnicodeError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
