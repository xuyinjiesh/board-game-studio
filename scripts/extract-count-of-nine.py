"""Extract card images from the supplied two-page Chinese Count of Nine PDF.

Usage: python scripts/extract-count-of-nine.py <source-pdf>
Requires Pillow with WebP support. The source PDF is read only.
"""

import argparse
from io import BytesIO
from pathlib import Path
import re
import zlib

from PIL import Image


# Page 1's /Im0 is object 14; page 2's /Im0 is object 16. Extract at the
# JPEGs' native resolution instead of applying the PDF's scale and offset.
SHEETS = {"front": 14, "back": 16}
SHEET_SIZE = (2479, 3300)
TRIM_X = (120, 870, 1619, 2369)
TRIM_Y = (75, 1125, 2175, 3225)
CARD_WIDTH, CARD_HEIGHT = 735, 1036  # 7–8 px inside trim, at a uniform size


def load_sheet(pdf, object_number):
    header = re.search(
        rb"(?:^|[\r\n])%d\s+0\s+obj\s*<<([^>]*)>>\s*stream(?:\r\n|\n|\r)"
        % object_number,
        pdf,
    )
    if not header:
        raise ValueError(f"Missing sheet image object {object_number}")
    dictionary = header[1]
    length = re.search(rb"/Length\s+(\d+)(?=\s*(?:/|$))", dictionary)
    if not (
        length
        and re.search(rb"/Subtype\s*/Image\b", dictionary)
        and re.search(rb"/Filter\s*\[\s*/FlateDecode\s*/DCTDecode\s*\]", dictionary)
    ):
        raise ValueError(f"Unexpected sheet image dictionary in object {object_number}")
    start = header.end()
    end = start + int(length[1])
    if not pdf.startswith((b"\rendstream", b"\nendstream", b"\r\nendstream"), end):
        raise ValueError(f"Invalid sheet image stream length in object {object_number}")
    jpeg = zlib.decompress(pdf[start:end])
    with Image.open(BytesIO(jpeg)) as image:
        if image.format != "JPEG" or image.size != SHEET_SIZE:
            raise ValueError(f"Unexpected sheet image format or size in object {object_number}")
        return image.convert("RGB")


def crop_box(row, col):
    x = (TRIM_X[col] + TRIM_X[col + 1] - CARD_WIDTH) // 2
    y = (TRIM_Y[row] + TRIM_Y[row + 1] - CARD_HEIGHT) // 2
    return x, y, x + CARD_WIDTH, y + CARD_HEIGHT


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source_pdf", type=Path)
    source = parser.parse_args().source_pdf
    pdf = source.read_bytes()
    sheets = {side: load_sheet(pdf, number) for side, number in SHEETS.items()}

    out = Path(__file__).resolve().parents[1] / "public/assets/count-of-nine"
    out.mkdir(parents=True, exist_ok=True)
    for index in range(9):
        row, col = divmod(index, 3)
        for side, sheet in sheets.items():
            # Duplex printing swaps card positions in each row, not the artwork.
            sheet_col = col if side == "front" else 2 - col
            with sheet.crop(crop_box(row, sheet_col)) as card, BytesIO() as encoded:
                card.save(encoded, format="WEBP", quality=94, method=6)
                (out / f"{index + 1:02d}-{side}.webp").write_bytes(encoded.getvalue())

    print(f"Extracted 18 WebP images ({CARD_WIDTH} x {CARD_HEIGHT} px).")


if __name__ == "__main__":
    main()
