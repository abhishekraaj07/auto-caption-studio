from __future__ import annotations

import uuid
from app.models import CaptionPage, CaptionStyle, WordToken


def hex_to_ass_color(hex_color: str) -> str:
    """Convert #RRGGBB hex string into ASS &H00BBGGRR& format."""
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) != 6:
        return "&H00FFFFFF&"
    r, g, b = cleaned[0:2], cleaned[2:4], cleaned[4:6]
    return f"&H00{b.upper()}{g.upper()}{r.upper()}&"


def format_srt_time(ms: int) -> str:
    """Format milliseconds as HH:MM:SS,mmm."""
    ms = max(0, int(ms))
    hours, rem = divmod(ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    seconds, millis = divmod(rem, 1_000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


def format_vtt_time(ms: int) -> str:
    """Format milliseconds as HH:MM:SS.mmm."""
    return format_srt_time(ms).replace(",", ".")


def format_ass_time(ms: int) -> str:
    """Format milliseconds as H:MM:SS.cc (centiseconds)."""
    ms = max(0, int(ms))
    hours, rem = divmod(ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    seconds, millis = divmod(rem, 1_000)
    centis = millis // 10
    return f"{hours:d}:{minutes:02d}:{seconds:02d}.{centis:02d}"


def _escape_ass(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}").replace("\n", " ")


def group_words_into_pages(
    tokens: list[WordToken],
    max_words: int = 3,
    max_gap_ms: int = 550,
) -> list[CaptionPage]:
    """Group word-level tokens into short 1-4 word CapCut-style pages."""
    if not tokens:
        return []

    pages: list[CaptionPage] = []
    bucket: list[WordToken] = []

    for tok in tokens:
        word_text = tok.text.strip()
        if not word_text:
            continue
        clean_tok = WordToken(text=word_text, startMs=tok.startMs, endMs=max(tok.endMs, tok.startMs + 40))

        if bucket:
            gap = clean_tok.startMs - bucket[-1].endMs
            ends_sentence = bucket[-1].text.endswith((".", "!", "?"))
            if len(bucket) >= max_words or gap > max_gap_ms or ends_sentence:
                pages.append(
                    CaptionPage(
                        id=f"page-{len(pages) + 1}-{uuid.uuid4().hex[:6]}",
                        startMs=bucket[0].startMs,
                        endMs=bucket[-1].endMs,
                        words=bucket,
                    )
                )
                bucket = []

        bucket.append(clean_tok)

    if bucket:
        pages.append(
            CaptionPage(
                id=f"page-{len(pages) + 1}-{uuid.uuid4().hex[:6]}",
                startMs=bucket[0].startMs,
                endMs=bucket[-1].endMs,
                words=bucket,
            )
        )

    return pages


def generate_srt(pages: list[CaptionPage], uppercase: bool = False) -> str:
    """Emit standard SRT subtitle file from caption pages."""
    blocks: list[str] = []
    for idx, page in enumerate(pages, start=1):
        line = " ".join(w.text for w in page.words).strip()
        if uppercase:
            line = line.upper()
        blocks.append(f"{idx}\n{format_srt_time(page.startMs)} --> {format_srt_time(page.endMs)}\n{line}")
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def generate_vtt(pages: list[CaptionPage], uppercase: bool = False) -> str:
    """Emit WebVTT subtitle file from caption pages."""
    blocks: list[str] = ["WEBVTT"]
    for page in pages:
        line = " ".join(w.text for w in page.words).strip()
        if uppercase:
            line = line.upper()
        blocks.append(f"{format_vtt_time(page.startMs)} --> {format_vtt_time(page.endMs)}\n{line}")
    return "\n\n".join(blocks) + "\n"


def generate_ass(
    pages: list[CaptionPage],
    style: CaptionStyle,
    width: int = 1080,
    height: int = 1920,
) -> str:
    """Generate CapCut-style animated ASS subtitle script with per-word pop & active highlight."""
    scale_factor = height / 1920.0 if height > 0 else 1.0
    scaled_font = max(24, int(round(style.fontSize * max(scale_factor, 0.55))))
    scaled_outline = max(0, int(round(style.strokeWidth * max(scale_factor, 0.55))))
    scaled_shadow = max(0, int(round(style.shadowDepth * max(scale_factor, 0.55))))

    base_ass = hex_to_ass_color(style.baseColor)
    active_ass = hex_to_ass_color(style.activeColor)
    stroke_ass = hex_to_ass_color(style.strokeColor)
    pill_ass = hex_to_ass_color(style.pillColor)

    # BorderStyle=1 is normal outline+shadow; BorderStyle=3 is opaque box
    border_style = 1
    back_color = "&H80000000&"
    if style.preset == "karaoke-pill":
        back_color = pill_ass

    pos_x = width // 2
    pos_y = int(round(height * (style.positionY / 100.0)))

    header = f"""[Script Info]
Title: Auto-Caption Studio
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{style.fontFamily},{scaled_font},{base_ass},{active_ass},{stroke_ass},{back_color},-1,0,0,0,100,100,1,0,{border_style},{scaled_outline},{scaled_shadow},5,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

    events: list[str] = []
    for page in pages:
        if not page.words:
            continue

        for active_idx, active_word in enumerate(page.words):
            win_start = active_word.startMs
            # Extend to next word's start or page end to prevent flicker gaps
            if active_idx + 1 < len(page.words):
                win_end = max(active_word.endMs, page.words[active_idx + 1].startMs)
            else:
                win_end = max(active_word.endMs, page.endMs)

            if win_end <= win_start:
                win_end = win_start + 80

            parts: list[str] = []
            for idx, word in enumerate(page.words):
                label = word.text.upper() if style.uppercase else word.text
                escaped = _escape_ass(label)
                if idx == active_idx:
                    if style.preset == "bounce":
                        tag = f"{{\\c{active_ass}\\fscx128\\fscy128\\t(0,110,\\fscx104\\fscy104)}}"
                    elif style.preset == "neon":
                        tag = f"{{\\c{active_ass}\\bord{scaled_outline + 2}\\blur2\\fscx112\\fscy112\\t(0,90,\\fscx102\\fscy102)}}"
                    elif style.preset == "minimal":
                        tag = f"{{\\c{active_ass}\\fscx106\\fscy106\\t(0,80,\\fscx100\\fscy100)}}"
                    elif style.preset == "karaoke-pill":
                        tag = f"{{\\c{active_ass}\\3c{pill_ass}\\bord{scaled_outline + 4}\\fscx114\\fscy114\\t(0,90,\\fscx104\\fscy104)}}"
                    else:  # hormozi
                        tag = f"{{\\c{active_ass}\\fscx120\\fscy120\\t(0,95,\\fscx104\\fscy104)}}"
                    parts.append(f"{tag}{escaped}{{\\r}}")
                else:
                    parts.append(f"{{\\c{base_ass}\\fscx100\\fscy100}}{escaped}")

            line_text = f"{{\\pos({pos_x},{pos_y})}}" + " ".join(parts)
            events.append(
                f"Dialogue: 0,{format_ass_time(win_start)},{format_ass_time(win_end)},Default,,0,0,0,,{line_text}"
            )

    return header + "\n".join(events) + "\n"
