"""Replace the canonical upload ZIP with the current production build."""

import json
from pathlib import Path
import tempfile
import zipfile


output = Path(__file__).resolve().parents[1] / ".output"
build = output / "chrome-mv3"
archive = output / "internetreceipt.zip"
manifest = json.loads((build / "manifest.json").read_text())
assert manifest["manifest_version"] == 3
files = sorted(path for path in build.rglob("*") if path.is_file())

# Verify the complete archive before replacing the previous upload artifact.
with tempfile.NamedTemporaryFile(dir=output, suffix=".zip", delete=False) as handle:
    temporary = Path(handle.name)
try:
    with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as package:
        for path in files:
            package.write(path, path.relative_to(build).as_posix())
    with zipfile.ZipFile(temporary) as package:
        assert package.testzip() is None
        assert set(package.namelist()) == {
            path.relative_to(build).as_posix() for path in files
        }
        for path in files:
            assert package.read(path.relative_to(build).as_posix()) == path.read_bytes()
    temporary.replace(archive)
finally:
    temporary.unlink(missing_ok=True)
print(f"Upload ZIP: {archive} ({len(files)} files, version {manifest['version']})")
