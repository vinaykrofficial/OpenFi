"""Build a pure-Python OpenWrt .ipk (opkg) package for OpenFi."""
import gzip
import os
import re
import tarfile
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
NAME = "openfi"
RAW_VERSION = os.environ.get("VERSION", "0.2.0-r1").lstrip("v").replace("-alpha", "-r1").replace("-beta", "-r1")
VERSION = re.sub(r"[^0-9A-Za-z.+~-]", "", RAW_VERSION) or "0.1.1-r1"


def build_tar_gz(entries):
    out = BytesIO()
    with tarfile.open(fileobj=out, mode="w", format=tarfile.GNU_FORMAT) as tar:
        parents = {str(p).replace("\\", "/") for name, _, _ in entries for p in Path(name).parents if str(p) != "."}
        for path in sorted(parents):
            d = tarfile.TarInfo("./" + path + "/")
            d.type = tarfile.DIRTYPE
            d.mode = 0o755
            tar.addfile(d)
        for name, mode, data in entries:
            m = tarfile.TarInfo("./" + name.replace("\\", "/"))
            m.mode = mode
            m.size = len(data)
            tar.addfile(m, BytesIO(data))
    return gzip.compress(out.getvalue(), mtime=0)


def main():
    DIST.mkdir(parents=True, exist_ok=True)
    src = DIST / "openfi-lua-ucode-all.tar.gz"
    if not src.exists():
        raise FileNotFoundError(f"Missing {src}")

    with tarfile.open(src, "r:gz") as overlay:
        files = []
        for member in overlay:
            if member.isfile():
                rel = member.name.lstrip("./")
                data = overlay.extractfile(member).read()
                mode = 0o755 if (
                    rel.startswith("etc/init.d/")
                    or rel.startswith("usr/libexec/rpcd/")
                    or rel.endswith(".lua")
                    or rel.endswith(".uc")
                ) else 0o644
                files.append((rel, mode, data))

    conffiles = "".join("/" + p + "\n" for p, _, _ in files if p.startswith("etc/config/"))
    control = f"""Package: {NAME}
Version: {VERSION}
Architecture: all
Depends: ucode, lua, luci-lib-jsonc, luci-lib-nixio, rpcd, uhttpd, iw
Section: luci
Maintainer: vinaykrofficial <https://github.com/vinaykrofficial/OpenFi>
Installed-Size: {sum(len(d) for _, _, d in files)}
Description: OpenFi — modern, lightweight web console and LuCI replacement for OpenWrt
"""
    postinst = (ROOT / "packaging/scripts/postinst.sh").read_bytes().replace(b"\r\n", b"\n")
    prerm = (ROOT / "packaging/scripts/prerm.sh").read_bytes().replace(b"\r\n", b"\n")

    meta_tgz = build_tar_gz([
        ("control", 0o644, control.encode()),
        ("conffiles", 0o644, conffiles.encode()),
        ("postinst", 0o755, postinst),
        ("prerm", 0o755, prerm),
    ])
    out_ipk = DIST / f"{NAME}_{VERSION}_all.ipk"
    out_ipk.write_bytes(build_tar_gz([
        ("debian-binary", 0o644, b"2.0\n"),
        ("control.tar.gz", 0o644, meta_tgz),
        ("data.tar.gz", 0o644, build_tar_gz(files)),
    ]))
    print(f"Built {out_ipk}")


if __name__ == "__main__":
    main()
