"""Small, generated documents exercise the supported OOXML subset and its resource bounds."""
import importlib.util
import io
import pathlib
import subprocess
import sys
import tempfile
import unittest
import zipfile
from unittest.mock import patch

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Inches

spec = importlib.util.spec_from_file_location("converter", pathlib.Path(__file__).resolve().parents[1]/"scripts/pptx/worker.py")
converter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(converter)


def package(presentation):
    out=io.BytesIO()
    presentation.save(out)
    return out.getvalue()


def rewrite_package(raw, rels_change=None, add_unsafe=False):
    source = zipfile.ZipFile(io.BytesIO(raw))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as target:
        for item in source.infolist():
            data = source.read(item.filename)
            if item.filename.endswith(".rels") and rels_change:
                data = rels_change(data)
            target.writestr(item, data)
        if add_unsafe:
            target.writestr("../outside.xml", "unsafe")
    return out.getvalue()


class Conversion(unittest.TestCase):
    def test_text_sanitizes_control_characters_and_line_breaks(self):
        self.assertEqual(converter.text("  A\x00\r\nB\rC\vD\x1f  "), "A\nB\nC\nD")

    def test_master_bullet_and_explicit_paragraph(self):
        deck=Presentation()
        slide=deck.slides.add_slide(deck.slide_layouts[1])
        slide.shapes.title.text="Điện và từ"
        frame=slide.placeholders[1].text_frame
        frame.paragraphs[0].text="Ý thứ nhất"
        second=frame.add_paragraph()
        second.text="Dòng riêng"
        second._p.get_or_add_pPr().append(OxmlElement("a:buNone"))
        result=converter.read_deck(package(deck))
        body=next(o for o in result["slides"][0]["objects"] if "Ý thứ nhất" in o.get("text",""))
        self.assertIn("• Ý thứ nhất\nDòng riêng",body["text"])

    def test_numbered_list_start_at_and_group_shapes(self):
        deck=Presentation()
        slide=deck.slides.add_slide(deck.slide_layouts[5])
        slide.shapes.title.text="Danh sách đánh số và nhóm"
        box=slide.shapes.add_textbox(Inches(0.8),Inches(1.6),Inches(4.5),Inches(3.2))
        tf=box.text_frame
        for idx,label in enumerate(("Bước một","Bước hai","Bước con","Bước ba")):
            p=tf.paragraphs[0] if idx==0 else tf.add_paragraph()
            p.text=label
            p.level=1 if idx==2 else 0
            auto=OxmlElement("a:buAutoNum")
            auto.set("type","arabicPeriod")
            auto.set("startAt","1")
            p._p.get_or_add_pPr().append(auto)
        group=slide.shapes.add_group_shape()
        g_box=group.shapes.add_textbox(Inches(5.6),Inches(1.8),Inches(3.2),Inches(1.2))
        g_box.text_frame.text="Chữ trong nhóm"
        g_shape=group.shapes.add_shape(MSO_SHAPE.OVAL,Inches(5.8),Inches(3.4),Inches(1.0),Inches(1.0))
        g_shape.fill.solid()
        result=converter.read_deck(package(deck))
        texts=[o["text"] for o in result["slides"][0]["objects"] if o["type"]=="text"]
        self.assertIn("1. Bước một\n2. Bước hai\n  1. Bước con\n3. Bước ba",texts)
        self.assertIn("Chữ trong nhóm",texts)
        self.assertTrue(any(o["type"]=="shape" and o["shape"]=="circle" for o in result["slides"][0]["objects"]))

    def test_empty_and_bounded_document(self):
        empty=Presentation()
        empty.slides.add_slide(empty.slide_layouts[6])
        raw=package(empty)
        with self.assertRaisesRegex(converter.Issue,"PPTX_NO_TEXT"):
            converter.read_deck(raw)
        with patch.object(converter,"MIB",256):
            with self.assertRaisesRegex(converter.Issue,"PPTX_LIMIT"):
                converter.checked_package(raw)
        with self.assertRaises((zipfile.BadZipFile,converter.Issue)):
            converter.checked_package(raw[:100])

    def test_rounded_rectangle_and_uniform_text_style(self):
        deck=Presentation()
        slide=deck.slides.add_slide(deck.slide_layouts[5])
        slide.shapes.title.text="Định dạng"
        shape=slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1), Inches(2), Inches(5), Inches(2))
        shape.fill.solid()
        shape.text_frame.text="Chữ đậm nghiêng"
        for run in shape.text_frame.paragraphs[0].runs:
            run.font.bold=True
            run.font.italic=True
        result=converter.read_deck(package(deck))
        self.assertTrue(any(o["type"]=="shape" and o["shape"]=="round" for o in result["slides"][0]["objects"]))
        styled=next(o for o in result["slides"][0]["objects"] if o["type"]=="text" and o["text"]=="Chữ đậm nghiêng")
        self.assertTrue(styled["bold"])
        self.assertTrue(styled["italic"])

    def test_external_relationship_and_unsafe_path_are_rejected(self):
        deck=Presentation()
        slide=deck.slides.add_slide(deck.slide_layouts[5])
        slide.shapes.title.text="An toàn"
        raw=package(deck)
        def external(data):
            relation=(b'<Relationship Id="rIdExternal" '
                b'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" '
                b'Target="https://example.test/image.png" TargetMode="External"/>')
            return data.replace(b"</Relationships>", relation+b"</Relationships>")
        with self.assertRaisesRegex(converter.Issue, "PPTX_EXTERNAL"):
            converter.checked_package(rewrite_package(raw, rels_change=external))
        with self.assertRaisesRegex(converter.Issue, "PPTX_UNSAFE"):
            converter.checked_package(rewrite_package(raw, add_unsafe=True))

    def test_original_real_file(self):
        result=converter.read_deck(pathlib.Path(sys.argv_fixture).read_bytes())
        self.assertEqual(len(result["slides"]),3)
        self.assertEqual(len(result["media"]),1)
        first=result["slides"][0]
        self.assertEqual(first["background"].upper(),"#F5F1E8")
        self.assertIn("Ghi chú riêng",first["notes"])
        image=next(o for o in first["objects"] if o["type"]=="image")
        self.assertAlmostEqual(image["frame"]["w"]*16/(image["frame"]["h"]*9),1.8,places=3)
        self.assertTrue(any(o["type"]=="text" and o["font"]=="serif" and o["color"].upper()=="#253544" for o in first["objects"]))
        self.assertTrue(any(o["type"]=="shape" and o["shape"]=="circle" for o in first["objects"]))
        self.assertTrue(any(w["slide"]==3 and "phức tạp" in w["message"] for w in result["warnings"]))


if __name__=="__main__":
    if len(sys.argv)>1:
        sys.argv_fixture=pathlib.Path(sys.argv.pop(1)).resolve()
    else:
        with tempfile.TemporaryDirectory() as directory:
            fixture=pathlib.Path(directory)/"content-deck.pptx"
            subprocess.run([
                sys.executable,
                str(pathlib.Path(__file__).resolve().parent/"fixtures"/"content-deck.py"),
                str(fixture),
            ],check=True)
            sys.argv_fixture=fixture
            unittest.main(verbosity=2)
        raise SystemExit(0)
    unittest.main(verbosity=2)
