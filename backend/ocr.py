
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

_OCR = None


def extract_text_from_image(image_path: str) -> str:
    """Extract text from a product-label image using PaddleOCR."""
    global _OCR

    if not image_path or not Path(image_path).exists():
        logger.warning("Image path does not exist: %s", image_path)
        return ""

    try:
        from paddleocr import PaddleOCR

        if _OCR is None:
            _OCR = PaddleOCR(
                use_angle_cls=False,
                lang="en",
                show_log=False,
            )

        result = _OCR.ocr(image_path, cls=False)

        text_lines = []
        for page in result:
            if page:
                for line in page:
                    text_lines.append(line[1][0])

        text = "\n".join(text_lines)
        logger.info("OCR extracted %d characters from %s", len(text), image_path)
        return text.strip()

    except Exception as exc:
        logger.error("OCR failed for %s: %s", image_path, exc)
        return ""