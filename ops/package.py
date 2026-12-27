"""Create a source-only rehearsal ZIP from a clean development checkpoint."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from subprocess import check_output
import sys
sys.dont_write_bytecode = True
from upgrade import bundle
import tarfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]


def git(*args):
    return check_output(["git", *args], cwd=root)


def package(destination):
    if git("branch", "--show-current").strip() != b"dev/reconciliation":
        raise SystemExit("Package the shared development branch only")
    if git("status", "--porcelain"):
        raise SystemExit("Commit and verify the checkpoint before packaging")
    revision = git("rev-parse", "HEAD").decode().strip()
    prefix = f"JAwL-RC-{revision[:7]}"
    files = {}
    with tarfile.open(fileobj=BytesIO(git("archive", "--format=tar", revision))) as archive:
        for entry in archive:
            if entry.isdir():
                continue
            path = Path(entry.name)
            if not entry.isfile() or path.is_absolute() or ".." in path.parts:
                raise SystemExit(f"Unexpected entry {entry.name}")
            if ((path.name.startswith(".env") and path.name != ".env.example")
                or path.suffix in {".pem", ".key", ".dump", ".log", ".zip"}
                or path.parts[0] in {"backups", "dist", "node_modules"}):
                raise SystemExit(f"Review excluded file {entry.name}")
            files[entry.name] = archive.extractfile(entry).read()
    migrations = sorted(f for f in files if f.startswith("supabase/migrations/") and f.endswith(".sql"))
    if [Path(f).name[:5] for f in migrations] != [f"{i:04d}_" for i in range(1,len(migrations)+1)]:
        raise SystemExit("Check migration sequence and update candidate runbook")
    files["UPGRADE_FROM_0006.sql"] = bundle(files).encode()
    files["FRESH_INSTALL.sql"] = bundle(files, fresh=True).encode()
    files["REVISION"] = (revision+"\n").encode()
    files["UPGRADE_FROM_0006.txt"] = "".join(f+"\n" for f in migrations[6:]).encode()
    files["SHA256SUMS"] = "".join(
        f"{sha256(files[name]).hexdigest()}  {name}\n" for name in sorted(files)
    ).encode()
    target = destination / (prefix+".zip")
    with ZipFile(target,"x") as out:
        for name,data in sorted(files.items()):
            out.writestr(ZipInfo(f"{prefix}/{name}"), data, compress_type=ZIP_DEFLATED)
    with ZipFile(target) as result:
        if result.testzip() is not None:
            raise SystemExit("ZIP verification failed")
    digest = sha256(target.read_bytes()).hexdigest()
    with Path(str(target)+".sha256").open("x") as record:
        record.write(f"{digest}  {target.name}\n")
    print(target, digest)


if __name__ == "__main__":
    if len(sys.argv) != 2 or not Path(sys.argv[1]).is_dir():
        raise SystemExit("Usage: python3 ops/package.py EXISTING_OUTPUT_DIRECTORY")
    package(Path(sys.argv[1]))
