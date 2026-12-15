"""Merge the four local, fictional RSS 2.0 files and emit JSON on stdout."""
from datetime import timedelta, timezone
from email.utils import parsedate_to_datetime
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

KST = timezone(timedelta(hours=9))


def merge(paths):
    stories = []
    for path in paths:
        channel = ET.parse(path).find("channel")
        for item in channel.findall("item"):
            published = parsedate_to_datetime(item.findtext("pubDate"))
            if published.tzinfo is None:
                raise ValueError("Missing time zone")
            stories.append((published, {
                "id": item.findtext("guid"),
                "source": channel.findtext("title"),
                "time": published.astimezone(KST).strftime("%H:%M"),
                "title": item.findtext("title"),
                "ko": item.findtext("description"),
            }))
    return [article for _, article in sorted(stories, key=lambda pair: pair[0])]


if __name__ == "__main__":
    paths = sorted(Path(__file__).with_name("feeds").glob("*.xml"))
    if len(paths) != 4:
        sys.exit("Expected exactly four local feed files.")
    print(json.dumps(merge(paths)))
