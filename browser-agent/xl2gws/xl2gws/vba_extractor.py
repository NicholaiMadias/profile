"""Extract VBA modules and UserForms from .xlsm/.xlsb/.xls or exported .bas/.cls/.frm files."""

from __future__ import annotations

import io
import re
import struct
import zipfile
from pathlib import Path
from typing import Iterable

import olefile

from .models import UserFormSpec, VbaModule


def decompress_vba_stream(compressed: bytes, offset: int = 0) -> bytes:
    """Decompress MS-OVBA RLE-compressed VBA module stream (MS-OVBA 2.4.1)."""
    if not compressed or offset >= len(compressed):
        return b""
    if compressed[offset] != 0x01:
        raise ValueError("Invalid MS-OVBA compressed container signature")

    pos = offset + 1
    out = bytearray()

    while pos + 2 <= len(compressed):
        header = struct.unpack_from("<H", compressed, pos)[0]
        pos += 2
        chunk_size = (header & 0x0FFF) + 3
        is_compressed = (header & 0x8000) != 0
        chunk_end = min(pos + chunk_size - 2, len(compressed))

        if not is_compressed:
            out.extend(compressed[pos:chunk_end])
            pos = chunk_end
            continue

        chunk_start_out = len(out)
        while pos < chunk_end:
            flag_byte = compressed[pos]
            pos += 1
            for bit_index in range(8):
                if pos >= chunk_end:
                    break
                if (flag_byte >> bit_index) & 1 == 0:
                    out.append(compressed[pos])
                    pos += 1
                else:
                    if pos + 2 > chunk_end:
                        break
                    token = struct.unpack_from("<H", compressed, pos)[0]
                    pos += 2
                    decompressed_len = len(out) - chunk_start_out
                    bit_count = 4
                    while (1 << bit_count) < decompressed_len and bit_count < 12:
                        bit_count += 1
                    length_mask = (1 << (16 - bit_count)) - 1
                    offset_mask = ~length_mask & 0xFFFF
                    copy_length = (token & length_mask) + 3
                    copy_offset = ((token & offset_mask) >> (16 - bit_count)) + 1
                    for _ in range(copy_length):
                        if copy_offset > len(out):
                            break
                        out.append(out[-copy_offset])
        pos = chunk_end

    return bytes(out)


def _find_vba_text_offset(stream_bytes: bytes) -> int | None:
    """Locate the start of the MS-OVBA compressed source container in a module stream."""
    # Module streams contain performance cache followed by 0x01 + chunk header.
    # Heuristic: scan for 0x01 followed by a valid compressed chunk header (0xB0xx).
    for idx in range(len(stream_bytes) - 3):
        if stream_bytes[idx] == 0x01:
            header = struct.unpack_from("<H", stream_bytes, idx + 1)[0]
            if (header & 0x7000) == 0x3000:
                return idx
    return None


def _parse_dir_stream(dir_bytes: bytes) -> dict[str, str]:
    """Parse decompressed VBA 'dir' stream to map module names to types."""
    # Lightweight regex/byte scan on Attribute/Module records
    module_types: dict[str, str] = {}
    try:
        text = dir_bytes.decode("latin-1", errors="ignore")
        # In dir stream, module names appear near type records; fallback to Attribute VB_Name
        for m in re.finditer(r"([A-Za-z_][A-Za-z0-9_]{1,31})", text):
            _ = m.group(1)
    except Exception:
        pass
    return module_types


def _classify_module(name: str, code: str) -> str:
    lower = name.lower()
    if lower.startswith("sheet") or lower == "thisworkbook":
        return "document"
    if "attribute vb_base" in code.lower() and "0{" in code.lower():
        return "userform"
    if "attribute vb_creatable" in code.lower() or "class_initialize" in code.lower():
        return "class"
    if "attribute vb_name" in code.lower() or "sub " in code.lower() or "function " in code.lower():
        return "standard"
    return "unknown"


def _strip_vba_attributes(code: str) -> str:
    lines = []
    for line in code.splitlines():
        if line.strip().startswith("Attribute VB_"):
            continue
        lines.append(line)
    return "\n".join(lines).strip()


def extract_from_vba_bin(vba_bin_bytes: bytes) -> tuple[list[VbaModule], list[UserFormSpec]]:
    """Extract VBA modules and UserForms from an OLE2 vbaProject.bin payload."""
    modules: list[VbaModule] = []
    user_forms: list[UserFormSpec] = []

    if not olefile.isOleFile(io.BytesIO(vba_bin_bytes)):
        return modules, user_forms

    with olefile.OleFileIO(io.BytesIO(vba_bin_bytes)) as ole:
        # Collect UserForm designer streams (e.g., <FormName>/f or <FormName>/o)
        form_dirs: dict[str, dict[str, bytes]] = {}
        for entry in ole.listdir():
            if len(entry) == 2 and entry[1] in ("f", "o", "\x03VBFrame"):
                form_dirs.setdefault(entry[0], {})[entry[1]] = ole.openstream(entry).read()

        for entry in ole.listdir():
            if len(entry) == 2 and entry[0] == "VBA" and entry[1] not in ("dir", "_VBA_PROJECT", "__SRP_0", "__SRP_1", "__SRP_2", "__SRP_3"):
                stream_name = entry[1]
                raw = ole.openstream(entry).read()
                offset = _find_vba_text_offset(raw)
                if offset is None:
                    continue
                try:
                    decompressed = decompress_vba_stream(raw, offset)
                    text = decompressed.decode("utf-8", errors="replace")
                except Exception:
                    continue

                if "Sub " not in text and "Function " not in text and "Attribute VB_" not in text:
                    continue

                mod_type = _classify_module(stream_name, text)
                clean_code = _strip_vba_attributes(text)
                if stream_name in form_dirs:
                    mod_type = "userform"
                    controls = _extract_controls_from_binary(form_dirs[stream_name].get("o", b""))
                    user_forms.append(
                        UserFormSpec(
                            name=stream_name,
                            caption=stream_name,
                            controls=controls,
                            code_behind=clean_code,
                            recommended_target=_recommend_form_target(controls, clean_code),
                        )
                    )

                modules.append(
                    VbaModule(
                        name=stream_name,
                        module_type=mod_type,  # type: ignore[arg-type]
                        source_code=clean_code,
                    )
                )

    return modules, user_forms


def _extract_controls_from_binary(o_stream: bytes) -> list[dict[str, str]]:
    """Heuristic extraction of readable control names/captions from UserForm 'o' stream."""
    controls: list[dict[str, str]] = []
    if not o_stream:
        return controls
    # Extract ASCII/UTF-16LE identifiers that look like VBA control names
    ascii_tokens = re.findall(rb"[A-Za-z][A-Za-z0-9_]{2,32}", o_stream)
    seen: set[str] = set()
    prefixes = ("txt", "cmb", "cbo", "lst", "btn", "cmd", "chk", "opt", "lbl", "frm", "CommandButton", "TextBox", "ComboBox", "ListBox", "CheckBox", "Label")
    for tok in ascii_tokens:
        s = tok.decode("ascii", errors="ignore")
        if s not in seen and s.startswith(prefixes):
            seen.add(s)
            controls.append({"name": s, "type": _infer_control_type(s)})
    return controls


def _infer_control_type(name: str) -> str:
    low = name.lower()
    if low.startswith(("txt", "textbox")):
        return "TextBox"
    if low.startswith(("cmb", "cbo", "combobox")):
        return "ComboBox"
    if low.startswith(("lst", "listbox")):
        return "ListBox"
    if low.startswith(("btn", "cmd", "commandbutton")):
        return "CommandButton"
    if low.startswith(("chk", "checkbox")):
        return "CheckBox"
    if low.startswith(("opt", "optionbutton")):
        return "OptionButton"
    if low.startswith(("lbl", "label")):
        return "Label"
    return "Control"


def _recommend_form_target(controls: list[dict[str, str]], code_behind: str) -> str:
    """Recommend HTML Service sidebar/dialog vs Google Forms based on interactivity."""
    interactive_markers = ("listbox", "combobox", "change()", "initialize()", "show", "hide", "setfocus")
    low = code_behind.lower()
    if any(m in low for m in interactive_markers) or len(controls) > 8:
        return "html_service"
    return "html_service" if "userform_" in low else "google_forms"


def parse_frm_file(path: Path) -> UserFormSpec:
    """Parse an exported VBA .frm file (header + controls + code-behind)."""
    raw = path.read_text(encoding="utf-8", errors="replace")
    caption_match = re.search(r'Caption\s*=\s*"([^"]*)"', raw)
    caption = caption_match.group(1) if caption_match else path.stem

    controls: list[dict[str, str]] = []
    for m in re.finditer(r"Begin\s+MSForms\.(\w+)\s+(\w+)", raw):
        controls.append({"type": m.group(1), "name": m.group(2)})

    # Split designer block from VBA code-behind
    code_start = raw.find("Attribute VB_Name")
    code_behind = raw[code_start:] if code_start != -1 else ""
    code_behind = _strip_vba_attributes(code_behind)

    return UserFormSpec(
        name=path.stem,
        caption=caption,
        controls=controls,
        raw_definition=raw[:code_start] if code_start != -1 else raw,
        code_behind=code_behind,
        recommended_target=_recommend_form_target(controls, code_behind),  # type: ignore[arg-type]
    )


def extract_vba_from_path(source_path: Path) -> tuple[list[VbaModule], list[UserFormSpec]]:
    """Extract VBA modules and UserForms from .xlsm, .xls, or a folder of .bas/.cls/.frm files."""
    if source_path.is_dir():
        return _extract_from_directory(source_path.rglob("*"))

    suffix = source_path.suffix.lower()
    if suffix in (".xlsm", ".xltm", ".xlam"):
        with zipfile.ZipFile(source_path, "r") as zf:
            if "xl/vbaProject.bin" in zf.namelist():
                return extract_from_vba_bin(zf.read("xl/vbaProject.bin"))
        return [], []

    if suffix == ".xls":
        return extract_from_vba_bin(source_path.read_bytes())

    if suffix in (".bas", ".cls", ".frm"):
        return _extract_from_directory([source_path])

    return [], []


def _extract_from_directory(paths: Iterable[Path]) -> tuple[list[VbaModule], list[UserFormSpec]]:
    modules: list[VbaModule] = []
    user_forms: list[UserFormSpec] = []
    for p in sorted(paths):
        if not p.is_file():
            continue
        suf = p.suffix.lower()
        if suf == ".frm":
            uf = parse_frm_file(p)
            user_forms.append(uf)
            if uf.code_behind.strip():
                modules.append(VbaModule(name=p.stem, module_type="userform", source_code=uf.code_behind))
        elif suf in (".bas", ".cls"):
            code = _strip_vba_attributes(p.read_text(encoding="utf-8", errors="replace"))
            mod_type = "class" if suf == ".cls" else "standard"
            modules.append(VbaModule(name=p.stem, module_type=mod_type, source_code=code))
    return modules, user_forms
