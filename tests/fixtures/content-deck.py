"""Write a small, original, four-by-three PowerPoint to a caller-supplied path."""
import io
import sys
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Inches, Pt

deck=Presentation()
deck.slide_width,deck.slide_height=Inches(10),Inches(7.5)
deck.core_properties.title=sys.argv[2] if len(sys.argv)>2 else "Quỹ đạo và chuyển động"
image=Image.new("RGB",(360,200),"#263466")
draw=ImageDraw.Draw(image)
draw.ellipse((100,35,245,180),fill="#eeb76b");draw.arc((56,66,292,152),12,172,fill="#ffffff",width=6)
asset=io.BytesIO();image.save(asset,"PNG");asset.seek(0)
for i,title in enumerate(("Quỹ đạo và chuyển động","Các bước quan sát","So sánh kết quả")):
    s=deck.slides.add_slide(deck.slide_layouts[5])
    s.shapes.title.text=title
    s.background.fill.solid();s.background.fill.fore_color.rgb=RGBColor.from_string("F5F1E8")
    box=s.shapes.add_textbox(Inches(.6), Inches(1.5), Inches(5.1), Inches(3.4))
    for j,label in enumerate(("Quan sát bầu trời","Ghi lại vị trí và thời điểm")):
        p=box.text_frame.paragraphs[0] if j==0 else box.text_frame.add_paragraph()
        p.alignment=PP_ALIGN.LEFT
        bu=OxmlElement("a:buChar");bu.set("char","•");p._p.get_or_add_pPr().append(bu)
        run=p.add_run();run.text=label;run.font.size=Pt(20);run.font.name="Georgia";run.font.color.rgb=RGBColor.from_string("253544")
    if i==0:
        s.shapes.add_picture(asset, Inches(5.7), Inches(2), Inches(3.6), Inches(2))
        shape=s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(1.2), Inches(5.8), Inches(.8), Inches(.8))
        shape.fill.solid();shape.fill.fore_color.rgb=RGBColor.from_string("128074")
    if i==2:
        chart=CategoryChartData();chart.categories=["Sáng","Chiều"];chart.add_series("Quan sát",[2,4])
        s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(5.4), Inches(2), Inches(4), Inches(3),chart)
    s.notes_slide.notes_text_frame.text="Ghi chú riêng Orbit cho slide "+str(i+1)
deck.save(sys.argv[1])
