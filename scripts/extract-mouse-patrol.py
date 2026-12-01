#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pymupdf==1.26.7", "pillow==12.1.1"]
# ///
"""Crop the original four-page Mouse Patrol retheme PDF into WebP cards."""

from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path

import pymupdf
from PIL import Image


OUTPUT = Path(__file__).resolve().parents[1] / "public/assets/mouse-patrol"
SHEET_SIZE = (2480, 3507)
# Measured from the printer's marks in the embedded 300 dpi rasters (pixels).
X = (115, 865, 1615, 2365)
Y = (195, 1234, 2273, 3312)
# The marks straddle the trim lines. Inset 4 px to exclude their ink/fringe.
INSET = 4
FRONTS = {
    1: (
        "bakery-burrow", "forest-market", "knotted-post",
        "lantern-hollow", "library-log", "meadow-plains",
        "nursery-nook", "river-crossing", "stone-ridge",
    ),
    3: ("store-room", "storytellers-stump", "tailors-den"),
}


def read_sheet(doc, number):
    page = doc[number - 1]
    images = page.get_image_info(xrefs=True)
    if page.rotation or len(images) != 1 or page.get_text().strip() or page.get_drawings():
        raise ValueError(f"Page {number}: expected only one upright sheet image")
    info = images[0]
    expected_transform = (page.rect.width, 0, 0, page.rect.height, 0, 0)
    if (not info["xref"] or (info["width"], info["height"]) != SHEET_SIZE
            or any(abs(a - b) > 0.01 for a, b in zip(info["transform"], expected_transform))):
        raise ValueError(f"Page {number}: unexpected sheet size or placement")
    # Extract the embedded JPEG directly, without re-rendering or resampling.
    embedded = doc.extract_image(info["xref"])
    if embedded["ext"] != "jpeg":
        raise ValueError(f"Page {number}: expected a JPEG sheet")
    if embedded["smask"]:
        # PDF transparency is on the margins, not the pixels being extracted.
        mask = doc.extract_image(embedded["smask"])
        bottom = Y[3] if number <= 2 else Y[1]
        with Image.open(BytesIO(mask["image"])) as alpha:
            area = (X[0] + INSET, Y[0] + INSET, X[-1] - INSET, bottom - INSET)
            if (alpha.size != SHEET_SIZE or alpha.mode != "L"
                    or alpha.crop(area).getextrema() != (255, 255)):
                raise ValueError(f"Page {number}: transparency overlaps the cut area")
    with Image.open(BytesIO(embedded["image"])) as image:
        if image.size != SHEET_SIZE or image.mode != "RGB":
            raise ValueError(f"Page {number}: expected a {SHEET_SIZE} RGB image")
        return image.copy()


def crop(sheet, index):
    row, col = divmod(index, 3)
    return sheet.crop((X[col] + INSET, Y[row] + INSET,
                       X[col + 1] - INSET, Y[row + 1] - INSET))


def encode(image):
    buffer = BytesIO()
    image.save(buffer, "WEBP", quality=94, method=6)
    with Image.open(buffer) as decoded:
        decoded.load()
        lo, hi = decoded.convert("L").getextrema()
        if decoded.format != "WEBP" or decoded.size != image.size or lo == hi:
            raise ValueError("Invalid or blank WebP")
    return buffer.getvalue()


def extract(source):
    files = {}
    seen_fronts = set()
    with pymupdf.open(source) as doc:
        if not doc.is_pdf or len(doc) != 4:
            raise ValueError("Expected the original four-page Mouse Patrol PDF")
        for number, names in FRONTS.items():
            with read_sheet(doc, number) as sheet:
                for index, name in enumerate(names):
                    with crop(sheet, index) as image:
                        fingerprint = sha256(image.tobytes()).digest()
                        if fingerprint in seen_fronts:
                            raise ValueError(f"Duplicate front art: {name}")
                        seen_fronts.add(fingerprint)
                        files[f"{name}.webp"] = encode(image)
        with read_sheet(doc, 2) as full_backs, read_sheet(doc, 4) as extra_backs:
            for index in range(3):
                with crop(full_backs, index) as full, crop(extra_backs, index) as extra:
                    if full.tobytes() != extra.tobytes():
                        raise ValueError(f"Backs disagree between pages 2 and 4 in column {index + 1}")
                    if index == 0:
                        files["back.webp"] = encode(full)
    return files


def publish(files, source, *, check, force):
    updates = []
    for name, data in files.items():
        target = OUTPUT / name
        exists = target.exists()
        if target.resolve() == source or (exists and target.samefile(source)):
            raise ValueError(f"Output would overwrite the source PDF: {target}")
        if exists and target.read_bytes() == data:
            continue
        if check:
            raise ValueError(f"Missing or different: {target}")
        if exists and not force:
            raise ValueError(f"Output differs: {target} (use --force to replace it)")
        updates.append((target, data, exists))
    for target, data, exists in updates:
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("wb" if exists else "xb") as output:
            output.write(data)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="Path to the local 12 Patrols Retheme PDF")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Verify existing output without writing")
    mode.add_argument("--force", action="store_true", help="Replace generated files that differ")
    args = parser.parse_args()
    try:
        source = args.pdf.resolve(strict=True)
        files = extract(source)
        publish(files, source, check=args.check, force=args.force)
    except (OSError, ValueError, RuntimeError) as exc:
        parser.exit(1, f"Extraction failed: {exc}\n")
    action = "Verified" if args.check else "Extracted"
    width, height = X[1] - X[0] - 2 * INSET, Y[1] - Y[0] - 2 * INSET
    print(f"{action} {len(files)} WebP images ({width}x{height}; "
          f"{sum(map(len, files.values())):,} bytes) in {OUTPUT}")


if __name__ == "__main__":
    main()
