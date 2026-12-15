"""Convert a bounded in-memory PresentationML package to Orbit Canvas objects."""
import base64
import hashlib
import io
import json
import math
import re
import sys
import unicodedata
import uuid
import zipfile
import warnings
from pathlib import PurePosixPath

from defusedxml import ElementTree as SafeXML
from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE, MSO_AUTO_SHAPE_TYPE
from pptx.opc.constants import RELATIONSHIP_TYPE as RT

MIB = 1024 * 1024
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
Image.MAX_IMAGE_PIXELS = 16_000_000
warnings.simplefilter("error", Image.DecompressionBombWarning)


class Issue(Exception):
    pass


def guard_network(event, args):
    if event.startswith("socket.") or event in ("subprocess.Popen", "os.system"):
        raise Issue("PPTX_UNSAFE")


def checked_package(data):
    if len(data) > 20 * MIB:
        raise Issue("PPTX_LIMIT")
    if not data.startswith(b"PK\x03\x04"):
        raise Issue("PPTX_INVALID")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        items = archive.infolist()
        if len(items) > 2000 or sum(x.file_size for x in items) > 100 * MIB:
            raise Issue("PPTX_LIMIT")
        names, total, external = set(), 0, set()
        for item in items:
            name = item.filename
            if (item.flag_bits & 1 or name.startswith(("/", "\\")) or "\\" in name or ":" in name
                    or ".." in PurePosixPath(name).parts or name in names
                    or (item.external_attr >> 16) & 0o170000 == 0o120000):
                raise Issue("PPTX_UNSAFE")
            names.add(name)
            lower = name.lower()
            if any(x in lower for x in ("vbaproject", "/activex/", "oleobject")) or lower.endswith((".exe", ".dll", ".vbs", ".js")):
                raise Issue("PPTX_UNSAFE")
            is_xml = lower.endswith((".xml", ".rels"))
            limit = 5 * MIB if is_xml else 32 * MIB
            if item.file_size > limit:
                raise Issue("PPTX_LIMIT")
            with archive.open(item) as source:
                raw = source.read(limit + 1)
            total += len(raw)
            if len(raw) != item.file_size or total > 100 * MIB:
                raise Issue("PPTX_LIMIT")
            if not is_xml:
                continue
            root = SafeXML.fromstring(raw, forbid_dtd=True)
            if sum(1 for _ in root.iter()) > 100_000:
                raise Issue("PPTX_LIMIT")
            if name == "[Content_Types].xml":
                types = [x.get("ContentType", "").lower() for x in root]
                if any(any(t in x for t in ("macroenabled", "vbaproject", "activex", "oleobject")) for x in types):
                    raise Issue("PPTX_UNSAFE")
                if "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml" not in types:
                    raise Issue("PPTX_INVALID")
            if lower.endswith(".rels"):
                for rel in root.findall(REL + "Relationship"):
                    if rel.get("TargetMode", "").lower() == "external":
                        if not rel.get("Type", "").endswith("/hyperlink"):
                            raise Issue("PPTX_EXTERNAL")
                        external.add(name)
        if not {"[Content_Types].xml", "_rels/.rels"}.issubset(names):
            raise Issue("PPTX_INVALID")
    return external


def text(value):
    value = re.sub(r"\r\n?|\v", "\n", value or "")
    value = re.sub(r"[\x00-\x08\x0c\x0e-\x1f]", "", value)
    return unicodedata.normalize("NFC", value).strip()


def rgb(parent, palette, fallback):
    if parent is not None:
        for el in parent:
            key = el.get("val", "")
            if el.tag == A + "srgbClr" and re.fullmatch("[0-9a-fA-F]{6}", key):
                return "#" + key
            if el.tag == A + "schemeClr":
                return palette.get(key, fallback)
    return fallback


def theme_colors(slide):
    root = SafeXML.fromstring(slide.slide_layout.slide_master.part.part_related_by(RT.THEME).blob)
    colors = {}
    for entry in root.find(".//" + A + "clrScheme"):
        child = next(iter(entry), None)
        if child is not None:
            value = child.get("lastClr") or child.get("val", "")
            if re.fullmatch("[0-9a-fA-F]{6}", value):
                colors[entry.tag.split("}")[-1]] = "#" + value
    colors.update({a: colors[b] for a, b in (("tx1", "dk1"), ("bg1", "lt1"), ("tx2", "dk2"), ("bg2", "lt2")) if b in colors})
    return colors


def list_mark(shape, slide, paragraph, counters):
    """Resolve the nearest DrawingML paragraph/list definition, including the slide master."""
    level = paragraph.level
    for deeper in [k for k in counters if k > level]:
        counters.pop(deeper, None)
    tag = A + "lvl" + str(level + 1) + "pPr"
    p_pr = paragraph._p.find(A+"pPr")
    layers = [p_pr, shape.text_frame._txBody.find(A+"lstStyle/"+tag)]
    if shape.is_placeholder:
        placeholder = shape.placeholder_format
        layout_shape = slide.slide_layout.placeholders.get(idx=placeholder.idx)
        if layout_shape is not None and layout_shape.has_text_frame:
            layers.append(layout_shape.text_frame._txBody.find(A+"lstStyle/"+tag))
        kind = str(placeholder.type).split(" ")[0]
        master_style = ("titleStyle" if kind in ("TITLE","CENTER_TITLE") else
                        "bodyStyle" if kind in ("OBJECT","BODY","VERTICAL_BODY","VERTICAL_OBJECT") else "otherStyle")
        layers.append(slide.slide_layout.slide_master._element.find(".//"+P+"txStyles/"+P+master_style+"/"+tag))
    for properties in layers:
        if properties is None:
            continue
        if properties.find(A+"buNone") is not None:
            counters.pop(level,None)
            return ""
        auto = properties.find(A+"buAutoNum")
        if auto is not None:
            raw_start = auto.get("startAt")
            explicit_restart = properties is p_pr and raw_start is not None and raw_start != "1"
            if level in counters and not explicit_restart:
                n = counters[level] + 1
            else:
                try:
                    n = max(1, int(raw_start)) if raw_start is not None else 1
                except ValueError:
                    n = 1
            counters[level] = n
            return "  "*min(3,level)+str(n)+". "
        mark = properties.find(A+"buChar")
        if mark is not None or properties.find(A+"buBlip") is not None:
            counters.pop(level, None)
            char = mark.get("char","•") if mark is not None else "•"
            return "  "*min(3,level)+(char if char and not any(unicodedata.category(c)=="Co" for c in char) else "•")+" "
    counters.pop(level, None)
    return ""


def frame(shape, width, height, transform=(0.0, 0.0, 1.0, 1.0)):
    ox, oy, sx, sy = transform
    left = ox + (shape.left or 0) * sx
    top = oy + (shape.top or 0) * sy
    shape_w = (shape.width or 0) * sx
    shape_h = (shape.height or 0) * sy
    scale = min(1600 / width, 900 / height)
    x = (1600 - width * scale) / 32 + left * scale / 16
    y = (900 - height * scale) / 18 + top * scale / 9
    w, h = shape_w * scale / 16, shape_h * scale / 9
    if x + w <= 0 or y + h <= 0 or x >= 100 or y >= 100 or w <= 0 or h <= 0:
        return None, True
    l, t = max(0, min(99.9, x)), max(0, min(99.9, y))
    right, bottom = min(100, x + w), min(100, y + h)
    return dict(x=l, y=t, w=max(.1, right-l), h=max(.1, bottom-t)), (l != x or t != y or right < x+w or bottom < y+h)


def group_transform(group, parent_transform):
    ox, oy, sx, sy = parent_transform
    gx = ox + (group.left or 0) * sx
    gy = oy + (group.top or 0) * sy
    gw = (group.width or 0) * sx
    gh = (group.height or 0) * sy
    xfrm = group._element.find(P+"grpSpPr/"+A+"xfrm")
    ch_off = xfrm.find(A+"chOff") if xfrm is not None else None
    ch_ext = xfrm.find(A+"chExt") if xfrm is not None else None
    cx = int(ch_off.get("x", 0)) if ch_off is not None else (group.left or 0)
    cy = int(ch_off.get("y", 0)) if ch_off is not None else (group.top or 0)
    cw = int(ch_ext.get("cx", 0)) if ch_ext is not None else (group.width or 0)
    ch = int(ch_ext.get("cy", 0)) if ch_ext is not None else (group.height or 0)
    child_sx = gw / cw if cw > 0 else sx
    child_sy = gh / ch if ch > 0 else sy
    return (gx - cx * child_sx, gy - cy * child_sy, child_sx, child_sy)


def picture(shape):
    blob = shape.image.blob
    with Image.open(io.BytesIO(blob)) as image:
        if image.width * image.height > Image.MAX_IMAGE_PIXELS:
            raise Issue("PPTX_LIMIT")
        # Apply picture crops before storing so the Editor needs only the existing image contract.
        box = (round(shape.crop_left*image.width), round(shape.crop_top*image.height),
               round((1-shape.crop_right)*image.width), round((1-shape.crop_bottom)*image.height))
        if not (0 <= box[0] < box[2] <= image.width and 0 <= box[1] < box[3] <= image.height):
            raise ValueError("unsupported picture crop")
        keep_png=image.format=="PNG"
        image = image.crop(box)
        image.thumbnail((2560, 2560))
        stream = io.BytesIO()
        alpha = "A" in image.getbands() or "transparency" in image.info
        png=alpha or keep_png
        image.convert("RGBA" if alpha else "RGB").save(stream, "PNG" if png else "JPEG", **({} if png else {"quality":88}))
        result = stream.getvalue()
        if len(result) > 4*MIB:
            raise Issue("PPTX_LIMIT")
        return "image/png" if png else "image/jpeg", result


def read_deck(data):
    external = checked_package(data)
    deck = Presentation(io.BytesIO(data))
    if not 1 <= len(deck.slides) <= 100 or not deck.slide_width or not deck.slide_height:
        raise Issue("PPTX_LIMIT")
    slides, warnings_list, media = [], [], {}
    total_text = total_media = 0
    def warn(index, name, message):
        warning = dict(slide=index, object=text(name)[:100], message=message)
        if warning not in warnings_list:
            if len(warnings_list) >= 1000:
                raise Issue("PPTX_LIMIT")
            warnings_list.append(warning)
    for i, slide in enumerate(deck.slides, 1):
        try:
            palette = theme_colors(slide)
        except (KeyError, IndexError, TypeError, AttributeError):
            palette = {}
            warn(i,"Chủ đề","Không đọc được bảng màu chủ đề. Đã sử dụng màu mặc định.")
        title_shape = slide.shapes.title
        title = text(title_shape.text if title_shape is not None else "")
        objects = []
        title_object = None
        def add(f, **props):
            if len(objects) >= 150:
                raise Issue("PPTX_LIMIT")
            objects.append(dict(id=str(uuid.uuid4()), frame=f, **props))
        def note(name, message):
            warn(i, name, message)
        background = "#FFFFFF"
        for parent in (slide, slide.slide_layout, slide.slide_layout.slide_master):
            bg = parent._element.find(".//"+P+"bg")
            if bg is not None:
                solid = bg.find(".//"+A+"solidFill")
                if solid is not None:
                    background = rgb(solid,palette,background)
                elif bg.find(P+"bgRef") is not None:
                    background = rgb(bg.find(P+"bgRef"),palette,background)
                    if bg.find(P+"bgRef").get("idx") not in ("1001", "0"):
                        note("Nền", "Nền theo chủ đề được quy về màu đơn.")
                else:
                    note("Nền", "Nền ảnh hoặc chuyển sắc được quy về màu đơn.")
                break
        if any(not s.is_placeholder for layer in (slide.slide_layout,slide.slide_layout.slide_master) for s in layer.shapes):
            note("Layout/Master", "Các họa tiết trên trang mẫu không chuyển thành đối tượng.")
        if slide._element.find(P+"timing") is not None or slide._element.find(P+"transition") is not None:
            note("Hiệu ứng", "Animation hoặc chuyển cảnh chỉ giữ nội dung tĩnh.")
        relpath = PurePosixPath(str(slide.part.partname).lstrip("/"))
        if str(relpath.parent/"_rels"/(relpath.name+".rels")) in external:
            note("Liên kết", "Chỉ giữ chữ hiển thị của liên kết ngoài.")
        def read_shapes(shape_list, transform=(0.0, 0.0, 1.0, 1.0), depth=0):
            nonlocal title, title_object, total_text, total_media
            if depth > 8:
                raise Issue("PPTX_LIMIT")
            for shape in shape_list:
                name = shape.name or "Đối tượng"
                if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
                    if shape.rotation:
                        note(name, "Góc xoay của nhóm được chuẩn hóa về ngang.")
                    read_shapes(shape.shapes, group_transform(shape, transform), depth + 1)
                    continue
                f, clipped = frame(shape, deck.slide_width, deck.slide_height, transform)
                if not f:
                    note(name,"Đối tượng nằm ngoài canvas hoặc không có diện tích.")
                    continue
                if clipped:
                    note(name,"Khung đã được giới hạn theo biên slide.")
                if shape.rotation:
                    note(name,"Góc xoay được chuẩn hóa về ngang.")
                if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    try:
                        mime, blob = picture(shape)
                    except (ValueError, OSError, NotImplementedError):
                        note(name,"Kiểu ảnh hoặc vùng cắt chưa hỗ trợ.")
                        continue
                    digest = hashlib.sha256(blob).hexdigest()
                    if digest not in media:
                        total_media += len(blob)
                        if total_media > 16*MIB:
                            raise Issue("PPTX_LIMIT")
                        media[digest] = dict(asset=str(uuid.uuid4()),mime=mime,bytes=base64.b64encode(blob).decode())
                    add(f,type="image",asset=media[digest]["asset"],alt=text(name)[:300])
                    continue
                if not shape.has_text_frame:
                    note(name,"Đối tượng phức tạp (biểu đồ, bảng, nhóm, SmartArt hoặc media) chưa chuyển được.")
                    continue
                solid = shape._element.find(".//"+P+"spPr/"+A+"solidFill")
                geom = shape._element.find(".//"+A+"prstGeom")
                if geom is not None and geom.get("prst") not in ("rect","ellipse","roundRect"):
                    note(name,"Hình phức tạp chỉ giữ phần văn bản.")
                elif solid is not None or (shape.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE and geom is not None):
                    fill = rgb(solid,palette,palette.get("accent1","#8392B5"))
                    if solid is None:
                        note(name,"Màu theo kiểu hình được quy về màu chủ đề.")
                    add(f,type="shape",shape="circle" if geom is not None and geom.get("prst")=="ellipse" else "round" if geom is not None and geom.get("prst")=="roundRect" else "box",color=fill)
                if shape._element.find(".//"+A+"gradFill") is not None or shape._element.find(".//"+A+"ln") is not None:
                    note(name,"Viền hoặc hiệu ứng tô được giản lược.")
                paragraphs = shape.text_frame.paragraphs
                lines, styles, counters = [], [], {}
                for p in paragraphs:
                    value = text(p.text)
                    lines.append((list_mark(shape,slide,p,counters) if value else "")+value)
                    for run in p.runs:
                        if run.text.strip():
                            font=run.font
                            fill_node=run._r.find(".//"+A+"solidFill")
                            styles.append((font.name or "",int(font.size or 0),rgb(fill_node,palette,palette.get("tx1","#202433")),bool(font.bold),bool(font.italic)))
                value=text("\n".join(lines))
                if not value:
                    continue
                if not title:
                    title=value.splitlines()[0]
                total_text+=len(value)
                if len(value)>32000 or total_text>350000:
                    raise Issue("PPTX_LIMIT")
                face, emu, color, bold, italic=styles[0] if styles else ("",0,palette.get("tx1","#202433"),False,False)
                if face or bold or italic or len(set(styles))>1 or any(p.alignment!=paragraphs[0].alignment for p in paragraphs):
                    note(name,"Font và định dạng run/đoạn được ánh xạ sang kiểu chữ của Editor.")
                is_title=depth == 0 and title_shape is not None and shape.shape_id==title_shape.shape_id
                size=(emu or (32 if is_title else 19)*12700)*min(1600/deck.slide_width,900/deck.slide_height)/16
                align = str(paragraphs[0].alignment or "").upper()
                required_lines=sum(max(1, math.ceil(len(line)*size*.6/max(.1,f["w"]))) for line in value.splitlines())
                if required_lines*size*1.25 > f["h"]*.5625:
                    note(name,"Văn bản có thể vượt khung nguồn. Có thể đổi cỡ chữ hoặc kéo rộng khung trong Editor.")
                add(f,type="text",text=value,font="serif" if any(x in face.lower() for x in ("times","georgia","cambria","garamond")) else "sans-serif",
                    size=max(.5,min(15,size)),align="center" if "CENTER" in align else "right" if "RIGHT" in align else "left",color=color,
                    **({"bold":True} if styles and all(s[3] for s in styles) else {}),
                    **({"italic":True} if styles and all(s[4] for s in styles) else {}))
                if is_title or (title_object is None and value.splitlines()[0] == title and len(value.splitlines()) == 1):
                    title_object=objects[-1]["id"]
        read_shapes(slide.shapes)
        if not objects:
            note("Slide","Trang này chưa có đối tượng có thể chuyển đổi.")
        notes=""
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
            notes=text(slide.notes_slide.notes_text_frame.text)
        if len(notes)>32000:
            raise Issue("PPTX_LIMIT")
        slides.append(dict(title=(title or "Slide "+str(i))[:300],titleObject=title_object,notes=notes,background=background,objects=objects))
    if not total_text:
        raise Issue("PPTX_NO_TEXT")
    title=text(deck.core_properties.title) or slides[0]["title"]
    return dict(title=title[:120],slides=slides,warnings=warnings_list,media=list(media.values()))


if __name__ == "__main__":
    sys.addaudithook(guard_network)
    try:
        result = read_deck(sys.stdin.buffer.read(20*MIB+1))
    except Issue as exc:
        result = dict(error=str(exc))
    except Exception:
        result = dict(error="PPTX_INVALID")
    sys.stdout.buffer.write(json.dumps(result,ensure_ascii=False,allow_nan=False).encode("utf-8"))
