#!/usr/bin/env python3
"""Thêm bookmark và metadata sau khi Chrome xuất PDF. Dùng nội bộ bởi tools/pdf.cjs."""
import json
import os
import sys

from pypdf import PdfReader, PdfWriter


def main():
    path = sys.argv[1]
    payload = json.loads(sys.argv[2])
    reader = PdfReader(path)
    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    writer.add_metadata({
        "/Title": "Catalog nghiệp vụ NexoraWMS",
        "/Author": "NexoraWMS",
        "/Subject": "Bản khách hàng" if payload["mode"] == "customer" else "Bản kỹ thuật đầy đủ",
    })
    for item in payload["items"]:
        writer.add_outline_item(item["title"], item["page"] - 1)
    tmp = path + ".outline.tmp"
    with open(tmp, "wb") as output:
        writer.write(output)
    os.replace(tmp, path)
    print(f"Bookmark: {len(payload['items'])} mục")


if __name__ == "__main__":
    main()
